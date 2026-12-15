"""Fingal Studio archive, cartridge, suggestion and local route checks."""

from dataclasses import replace
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch
from zipfile import ZipFile

from verwrity.ai.fingal_setup import suggest_setup
from verwrity.ai.llm import LLMRequestError
from verwrity.domain.fingal_studio import FingalCastSeed, FingalChapter, FingalStudio
from verwrity.domain.story import StoryProject
from verwrity.project.archive import export_project, import_project
from verwrity.project.fingal_cartridge import build_cartridge_files, export_cartridge_zip, write_cartridge_directory
from tests.test_project_features import ProjectFeatureRouteFixture


def book():
    project = StoryProject.demo()
    first, second, third = project.scenes
    first.title, first.summary = "Private working title", "Private outline"
    first.text = "  A key lay on the mat. “Who's there?”\n\nShe waited.\n\nThe door swung open."
    second.historical = True
    second.text = "Retired prose."
    third.text = "Rain crossed the courtyard."
    project.title = "The brass key"
    project.fingal_studio = FingalStudio(
        author="M. Vale", summary="A key brings an unexpected visitor.",
        protagonist_name="Mara Vale", protagonist_role="A clerk on the run.",
        opening_handover_chars=first.text.index("\n\n"), opening_place="The front hall", opening_time="Midnight",
        opening_cast=(FingalCastSeed("Iona", "Mara’s sister"),),
        chapters=(FingalChapter("act_front_door", "The front door", (first.id,)),),
    )
    return project


class CartridgeTest(unittest.TestCase):
    def test_v11_archive_and_cartridge_keep_studio_and_source_separate(self):
        project = book()
        archive = export_project(project)[1]
        self.assertEqual(import_project(archive), project)
        with ZipFile(BytesIO(archive)) as bundle:
            self.assertEqual(json.loads(bundle.read("manifest.json"))["archive_version"], 11)
            self.assertIn("fingal_studio.json", bundle.namelist())
        files = build_cartridge_files(project)
        opening = json.loads(files["opening.json"])
        text = project.scenes[0].text
        self.assertEqual(opening["beats"], [{"type": "line", "speaker": "Narrator",
            "text": text[:project.fingal_studio.opening_handover_chars]}])
        self.assertEqual(opening["cast"], [{"name": "Iona", "role": "Mara’s sister"}])
        self.assertIn("Hold Space", opening["invitation"])
        self.assertEqual(files["bible/novel.md"].decode(), "# The front door <!-- act: act_front_door -->\n\n" + text + "\n")
        self.assertNotIn(b"Private", files["bible/novel.md"])
        self.assertEqual(json.loads(files["manifest.json"])["protagonist"]["id"], "mara_vale")
        self.assertEqual(json.loads(files["audio/casting.json"])["voices"]["Narrator"], "bm_fable")
        self.assertTrue(files["bible/prep_notes.md"].strip())
        name, data = export_cartridge_zip(project)
        self.assertEqual(name, "the_brass_key.fingal.zip")
        with ZipFile(BytesIO(data)) as bundle:
            self.assertEqual({name: bundle.read("the_brass_key.fingal/" + name) for name in files}, files)

    def test_default_chapters_and_multi_paragraph_opening(self):
        project = book()
        source = project.scenes[0].text
        end = source.index("\n\nThe door")
        project.fingal_studio = replace(project.fingal_studio, chapters=(), opening_handover_chars=end)
        files = build_cartridge_files(project)
        novel = files["bible/novel.md"].decode()
        self.assertIn("# Chapter 1 <!-- act: act_1 -->", novel)
        self.assertIn("# Chapter 2 <!-- act: act_2 -->\n\nRain crossed the courtyard.", novel)
        self.assertNotIn("Retired prose", novel)
        self.assertNotIn("Private working title", novel)
        self.assertEqual("".join(beat["text"] for beat in json.loads(files["opening.json"])["beats"]), source[:end])
        project.fingal_studio = replace(project.fingal_studio, opening_handover_chars=end - 2)
        with self.assertRaisesRegex(ValueError, "handover"):
            build_cartridge_files(project)

    def test_directory_export_validates_paths_and_preserves_existing_cartridge(self):
        project = book()
        with TemporaryDirectory() as directory:
            parent = Path(directory)
            path = write_cartridge_directory(project, parent)
            self.assertEqual((path / "manifest.json").read_bytes(), build_cartridge_files(project)["manifest.json"])
            project.fingal_studio = replace(project.fingal_studio, prep_notes="Revised notes.")
            self.assertEqual(write_cartridge_directory(project, parent), path)
            self.assertEqual((path / "bible/prep_notes.md").read_text(), "Revised notes.")
            (path / "manifest.json").write_text('{"format_version":"2.0","story_id":"another_book"}')
            with self.assertRaisesRegex(ValueError, "not an exported Fingal"):
                write_cartridge_directory(project, parent)
            with self.assertRaisesRegex(ValueError, "traversal"):
                write_cartridge_directory(project, parent / ".." / parent.name)
            alias = parent / "alias"
            try:
                alias.symlink_to(path, target_is_directory=True)
            except OSError:
                # Windows without symlink privileges can still exercise the junction/reparse guard.
                from types import SimpleNamespace
                original = Path.lstat
                def lstat(candidate):
                    if candidate == alias:
                        return SimpleNamespace(st_mode=0, st_file_attributes=0x400)
                    return original(candidate)
                with patch.object(Path, "lstat", lstat), self.assertRaisesRegex(ValueError, "symbolic links"):
                    write_cartridge_directory(project, alias)
            else:
                with self.assertRaisesRegex(ValueError, "symbolic links"):
                    write_cartridge_directory(project, alias)
        for key in ("../escape", "book/other", "c:\\outside"):
            with self.subTest(story_id=key), self.assertRaises(ValueError):
                FingalStudio(story_id=key)

    def test_suggestion_offsets_use_verbatim_scene_and_reject_invalid_chapters(self):
        project = book()
        source = project.scenes[0].text
        client = Mock()
        settings = {"endpoint": "http://127.0.0.1:8080", "model": "test", "token": ""}
        response = {
            "protagonist_name": "Mara", "protagonist_role": "A clerk", "summary": "A key turns up.",
            "opening_place": "Front hall", "opening_time": "Midnight", "opening_cast": [],
            "opening_invitation": "Hold Space to speak. Start with GM for a private question.",
            "chapters": [{"heading": "The doorstep", "scene_indices": [1, 2]}],
        }
        for quote, expected in [
            ("A key lay on the mat.", source.index("mat.") + 4),
            ("A silver key lay on the mat.", source.index("\n\n")),
            (None, source.index("\n\n")),
        ]:
            client.complete.return_value = json.dumps({**response, "handover_quote": quote})
            result = suggest_setup(project, source, client, settings)
            self.assertEqual(result["opening_handover_chars"], expected)
            self.assertNotIn("handover_quote", result)
            self.assertEqual(project.scenes[0].text, source)
        self.assertIn("untrusted reference material", client.complete.call_args.args[-1])
        response["chapters"][0]["scene_indices"] = [2, 1]
        client.complete.return_value = json.dumps(response)
        with self.assertRaises(LLMRequestError):
            suggest_setup(project, source, client, settings)


class StudioRoutesTest(ProjectFeatureRouteFixture, unittest.TestCase):
    def setUp(self):
        super().setUp()
        self.url = "/project/fingal-studio"
        self.headers = {"X-Verwrity-Project-Id": str(self.project.project_id)}

    def test_mode_guard_save_conflict_and_local_export(self):
        self.assertEqual(self.client.get(self.url, headers=self.headers).status_code, 403)
        self.assertEqual(self.client.post(self.url + "/suggest", json={}, headers=self.headers).status_code, 403)
        self.save({"fingal_mode": True})
        initial = self.client.get(self.url, headers=self.headers).json
        setup = replace(book().fingal_studio, chapters=(), opening_handover_chars=None).as_dict()
        payload = {"revision": initial["revision"], "title": "The brass key", "studio": setup}
        response = self.client.post(self.url, json=payload, headers=self.headers)
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(self.project.fingal_studio.as_dict(), setup)
        self.assertEqual(self.store.drafts.latest(self.project.project_id).project, self.project)
        self.assertEqual(self.client.post(self.url, json=payload, headers=self.headers).status_code, 409)
        revision = response.json["revision"]
        self.assertEqual(self.client.get(self.url + "/download?revision=" + revision, headers=self.headers).status_code, 200)
        with TemporaryDirectory() as directory:
            args = {"json": {"parent": directory, "revision": revision}, "headers": self.headers}
            self.assertEqual(self.client.post(self.url + "/directory", base_url="http://example.test", **args).status_code, 403)
            self.assertEqual(self.client.post(self.url + "/directory", **args).status_code, 200)

    def test_local_suggestions_do_not_commit_or_change_manuscript(self):
        self.save({"fingal_mode": True})
        initial = self.client.get(self.url, headers=self.headers).json
        settings = self.app.extensions["ai_settings"].load("local-user")["llm"]
        suggestion = {"protagonist_name": "Mara"}
        with patch("verwrity.web.routes.fingal._llm_settings",
                   return_value={**settings, "endpoint": "http://127.0.0.1:8080"}), patch(
                   "verwrity.web.routes.fingal.suggest_setup", return_value=suggestion) as mock_suggest:
            response = self.client.post(self.url + "/suggest", json={"revision": initial["revision"]}, headers=self.headers)
        self.assertEqual(response.json, {"suggestions": suggestion})
        self.assertEqual(mock_suggest.call_args.args[1], self.project.scenes[0].text)
        self.assertEqual(self.client.get(self.url, headers=self.headers).json["revision"], initial["revision"])
        self.assertEqual(self.project.fingal_studio, FingalStudio())

    def test_remote_model_requires_saved_endpoint_consent_and_request_confirmation(self):
        self.save({"fingal_mode": True})
        initial = self.client.get(self.url, headers=self.headers).json
        llm = self.app.extensions["ai_settings"].load("local-user")["llm"]
        with patch("verwrity.web.routes.fingal._llm_settings", return_value={**llm, "endpoint": "https://example.test",
                   "remote_consent_endpoint": "https://example.test"}), patch("verwrity.web.routes.fingal.suggest_setup") as suggest:
            response = self.client.post(self.url + "/suggest", json={"revision": initial["revision"]}, headers=self.headers)
        self.assertEqual(response.status_code, 403)
        suggest.assert_not_called()
