"""Offline Dramaturg, chapter revision and cartridge replacement coverage."""

from copy import deepcopy
from dataclasses import replace
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

from tests.test_fingal_studio import book
from tests.test_project_features import ProjectFeatureRouteFixture
from verwrity.ai.fingal_dramaturg import compile_prep_notes, suggest_questions
from verwrity.ai.llm import LLMRequestError
from verwrity.domain.fingal_studio import DramaturgAnswer, FingalStudio
from verwrity.project.archive import export_project, import_project
from verwrity.project.fingal_cartridge import chapter_source_hash, handover_options, write_cartridge_directory


class DramaturgTest(unittest.TestCase):
    def setUp(self):
        self.project = book()
        self.client = Mock()
        self.settings = {"endpoint": "http://localhost", "model": "test", "token": ""}
        self.first = self.project.fingal_studio.chapters[0].act_id

    def model(self, **value):
        self.client.complete.return_value = json.dumps(value)

    def test_abbreviations_keep_the_opening_sentence_whole(self):
        sentence = "Mr. F. P. Scudder met Dr. Vale at No. 15 St. John's Rd."
        text = sentence + "\n\nThen the U.S. envoy knocked. The door opened."
        self.assertEqual(handover_options(text), (
            len(sentence), text.index(" The door opened"), len(text),
        ))

    def test_q_and_a_round_trip_and_review_does_not_mutate_source(self):
        self.model(questions=[{"topic": "voice", "question": "What sound gives Mara away?", "placeholder": "A loose key"}])
        before = deepcopy(self.project)
        questions = suggest_questions(self.project, self.client, self.settings, chapter_act_id=self.first)
        self.assertEqual(questions[0]["chapter_act_id"], self.first)
        self.assertIn("untrusted reference material", self.client.complete.call_args.args[-1])
        self.assertEqual(self.project, before)
        answer = DramaturgAnswer(questions[0]["id"], "voice", questions[0]["question"], "A key clicks.", self.first)
        self.project.fingal_studio = replace(self.project.fingal_studio, dramaturg_answers=(answer,))
        self.assertEqual(import_project(export_project(self.project)[1]), self.project)
        settings = self.project.fingal_studio.as_dict()
        settings.pop("dramaturg_answers")
        self.assertEqual(FingalStudio.from_dict(settings).dramaturg_answers, ())
        self.model(questions=[{"question": 12}])
        with self.assertRaises(LLMRequestError):
            suggest_questions(self.project, self.client, self.settings)

    def test_targeted_notes_and_nudges_preserve_unaffected_author_wording(self):
        surrounding = "## Stance\n\nMy own words.\n\n# The front door\n\nOld notes.\n\n# Then the train\n\nExact notes.\n"
        self.project.fingal_studio = replace(self.project.fingal_studio, prep_notes=surrounding)
        self.model(prep_notes="New notes.")
        target = compile_prep_notes(self.project, self.client, self.settings, chapter_act_id=self.first)
        self.assertTrue(target["prep_notes"].startswith("## Stance\n\nMy own words."))
        self.assertTrue(target["prep_notes"].endswith("# Then the train\n\nExact notes.\n"))
        self.assertEqual(target["stamped_hashes"], {self.first: chapter_source_hash(self.project.scenes[:1])})
        self.model(edits=[{"before": "Old notes.", "after": "A softer greeting."}])
        nudge = compile_prep_notes(self.project, self.client, self.settings, direction="Warmer at the door")
        self.assertEqual(nudge["prep_notes"], surrounding.replace("Old notes.", "A softer greeting."))
        self.assertEqual(self.project.fingal_studio.prep_notes, surrounding)
        self.model(edits=[{"before": "Invented passage", "after": "Something else."}])
        with self.assertRaises(LLMRequestError):
            compile_prep_notes(self.project, self.client, self.settings, direction="Warmer at the door")

    def test_full_draft_stamps_markers_and_renamed_chapter_refreshes_in_place(self):
        self.project.fingal_studio = replace(self.project.fingal_studio, chapters=())
        self.model(prep_notes="## Voice and stance\n\nKeep it close.\n\n# Chapter 1\n\nFirst.\n\n# Chapter 2\n\nSecond.")
        draft = compile_prep_notes(self.project, self.client, self.settings)
        self.assertIn("# Chapter 1 <!-- act: act_1 -->", draft["prep_notes"])
        self.assertIn("# Chapter 2 <!-- act: act_2 -->", draft["prep_notes"])
        from verwrity.project.fingal_cartridge import chapter_projection
        chapters = chapter_projection(self.project)
        self.project.fingal_studio = replace(self.project.fingal_studio, prep_notes=draft["prep_notes"],
            chapters=(replace(chapters[0], heading="Renamed Door"), chapters[1]))
        self.model(prep_notes="New first chapter.")
        revised = compile_prep_notes(self.project, self.client, self.settings, chapter_act_id="act_1")
        self.assertIn("# Renamed Door <!-- act: act_1 -->", revised["prep_notes"])
        self.assertEqual(revised["prep_notes"].count("<!-- act: act_1 -->"), 1)
        self.assertIn("# Chapter 2 <!-- act: act_2 -->\n\nSecond.", revised["prep_notes"])

    def test_atomic_replacement_restores_previous_on_publish_failure(self):
        original_rename = Path.rename
        with TemporaryDirectory() as folder:
            parent = Path(folder)
            destination = write_cartridge_directory(self.project, parent)
            manifest = (destination / "manifest.json").read_bytes()

            def rename(source, target):
                if source.name == "cartridge":
                    raise OSError("simulated publish failure")
                return original_rename(source, target)

            with patch.object(Path, "rename", rename), self.assertRaises(OSError):
                write_cartridge_directory(self.project, parent)
            self.assertEqual((destination / "manifest.json").read_bytes(), manifest)
            self.assertEqual(list(parent.iterdir()), [destination])


class DramaturgRouteTest(ProjectFeatureRouteFixture, unittest.TestCase):
    def test_slow_model_gets_longer_wait_and_a_recoverable_timeout(self):
        self.save({"fingal_mode": True})
        headers = {"X-Verwrity-Project-Id": str(self.project.project_id)}
        uri = "/project/fingal-studio"
        revision = self.client.get(uri, headers=headers).json["revision"]
        settings = {"standard": "openai_compatible", "endpoint": "http://localhost", "model": "test", "token": ""}
        with patch("verwrity.web.routes.fingal._llm_settings", return_value=settings), \
                patch("verwrity.ai.llm.build_opener") as opener:
            send = opener.return_value.open
            send.side_effect = TimeoutError("private provider details")
            for operation in ("questions", "compile"):
                send.reset_mock()
                response = self.client.post(f"{uri}/dramaturg/{operation}", headers=headers,
                    json={"revision": revision, "current_prep_notes": "Keep my notes."})
                self.assertEqual(response.status_code, 504)
                self.assertIn("Dramaturg timed out", response.json["error"])
                self.assertNotIn("private", response.json["error"])
                send.assert_called_once()
                self.assertEqual(send.call_args.kwargs["timeout"], 600)
                self.assertEqual(self.client.get(uri, headers=headers).json["revision"], revision)

    def test_only_changed_prose_invalidates_its_chapter(self):
        self.save({"fingal_mode": True})
        from verwrity.project.fingal_cartridge import chapter_projection
        chapters = chapter_projection(self.project)
        self.project.fingal_studio = replace(self.project.fingal_studio, chapters=tuple(
            replace(chapter, prep_source_hash=chapter_source_hash([scene]))
            for chapter, scene in zip(chapters, self.project.current_scenes())))
        self.project.scenes[1].text += " A whispered warning."
        header = {"X-Verwrity-Project-Id": str(self.project.project_id)}
        data = self.client.get("/project/fingal-studio", headers=header).json
        self.assertEqual([key for key, value in data["chapter_status"].items() if value["manuscript_revised"]],
                         [chapters[1].act_id])

    def test_both_model_routes_require_two_step_consent(self):
        self.save({"fingal_mode": True})
        headers = {"X-Verwrity-Project-Id": str(self.project.project_id)}
        uri = "/project/fingal-studio"
        revision = self.client.get(uri, headers=headers).json["revision"]
        endpoint = "https://example.test"
        for saved, confirmed in [("", True), (endpoint, False)]:
            with patch("verwrity.web.routes.fingal._llm_settings", return_value={
                    "endpoint": endpoint, "remote_consent_endpoint": saved}):
                for operation in ("questions", "compile"):
                    response = self.client.post(f"{uri}/dramaturg/{operation}", headers=headers,
                        json={"revision": revision, "remote_consent": confirmed})
                    self.assertEqual(response.status_code, 403)
