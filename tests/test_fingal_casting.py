"""Offline casting, real WAV validation and optional speech adapter coverage."""

from dataclasses import replace
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import ModuleType
import unittest
from unittest.mock import Mock, patch
import wave
from uuid import uuid4
from zipfile import ZipFile

from tests.test_fingal_studio import book
from tests.test_project_features import ProjectFeatureRouteFixture
from verwrity.ai.fingal_voices import (
    audition_speech, list_voice_library, read_voice_sample, save_project_voice,
)
from verwrity.ai.llm import LLMRequestError
from verwrity.domain.dialogue import DialogueAttribution
from verwrity.domain.story import WikiPage
from verwrity.project.fingal_cartridge import build_cartridge_files
from verwrity.project.fingal_casting import discover_cast, suggest_casting


def sample(rate=8000):
    buffer = BytesIO()
    with wave.open(buffer, "wb") as writer:
        writer.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        writer.writeframes(b"\x20\x03" * rate)
    return buffer.getvalue()


class VoiceTest(unittest.TestCase):
    def setUp(self):
        self.project = book()
        later = self.project.scenes[-1]
        later.text = 'The inspector said, "Put the bag down."'
        inspector = WikiPage(uuid4(), "Police Inspector", "A policeman", tags=("character",), aliases=("Inspector",))
        protagonist = WikiPage(uuid4(), "Mara Vale", "", tags=("character",), aliases=("Mara",))
        self.project.wiki_pages.extend([inspector, protagonist])
        spoken = "Put the bag down."
        offset = later.text.index(spoken)
        later.dialogue = [DialogueAttribution(uuid4(), inspector.id, offset, offset + len(spoken), spoken)]
        self.project.fingal_studio = replace(self.project.fingal_studio, chapters=())

    def test_discovery_and_spoiler_safe_suggestion_use_real_lines(self):
        cast = discover_cast(self.project)
        roles = {role["name"]: role for role in cast["speakers"]}
        self.assertNotIn("Mara Vale", roles)
        self.assertFalse(roles["Police Inspector"]["t0_known"])
        self.assertTrue(roles["Iona"]["t0_known"])
        self.assertEqual(roles["Police Inspector"]["line"], '"Put the bag down."')
        self.assertEqual(roles["Police Inspector"]["first_chapter"], "Chapter 2")
        self.assertEqual(cast["aliases"], {"Inspector": "Police Inspector"})
        default = json.loads(build_cartridge_files(self.project)["audio/casting.json"])
        self.assertEqual(default["public_speakers"], ["Narrator", "GM", "Iona"])
        self.assertNotIn("Police Inspector", default["voices"])
        model = Mock()
        model.complete.return_value = json.dumps({
            "voices": {"Narrator": "bm_george", "GM": "bf_emma", "Police Inspector": "bm_lewis"},
            "clones": {"Narrator": "alba", "GM": "fantine", "Police Inspector": "marius"},
            "public_speakers": ["Police Inspector"],
        })
        settings = {"endpoint": "http://127.0.0.1", "model": "test", "token": ""}
        proposal = suggest_casting(self.project, cast, [], model, settings)
        self.assertEqual(proposal["warnings"], [])
        result = proposal["casting"]
        self.assertEqual(result["public_speakers"], ["Narrator", "GM"])
        self.assertNotIn(result["default"], [result["voices"]["Narrator"], result["voices"]["GM"]])
        self.assertIn("untrusted reference material", model.complete.call_args.args[-1])
        model.complete.return_value = json.dumps({"voices": result["voices"],
            "clones": {"Narrator": "alba", "GM": "alba"}})
        proposal = suggest_casting(self.project, cast, [], model, settings)
        self.assertEqual(proposal["casting"]["clones"], {"Narrator": "alba"})
        self.assertRegex(proposal["warnings"][0], "alba.*GM.*Narrator")

    def test_discover_unlabelled_cast_from_prose_and_notes(self):
        self.project.wiki_pages = []
        for scene in self.project.scenes:
            scene.dialogue = []
        self.project.fingal_studio = replace(self.project.fingal_studio, prep_notes="Inspector Vale interrogates Mara.")
        self.project.scenes[-1].text = 'The inspector said, "Put the bag down."'
        model = Mock()
        payload = {"voices": {"Narrator": "bm_fable", "GM": "bf_emma", "Police Inspector": "bm_lewis"},
            "speaker_roles": {"Police Inspector": "A police officer"}, "aliases": {"Inspector": "Police Inspector"},
            "public_speakers": ["Police Inspector"]}
        model.complete.return_value = json.dumps(payload)
        settings = {"endpoint": "http://127.0.0.1", "model": "test", "token": ""}
        result = suggest_casting(self.project, discover_cast(self.project), [], model, settings)
        profile = next(item for item in result["discovered_speakers"] if item["name"] == "Police Inspector")
        self.assertEqual(profile["line"], "Put the bag down.")
        self.assertEqual(profile["first_scene"], 2)
        self.assertEqual(profile["first_chapter"], "Chapter 2")
        self.assertFalse(profile["t0_known"])
        self.assertNotIn("Police Inspector", result["casting"]["public_speakers"])
        self.assertIn("Put the bag down", model.complete.call_args.args[-1])
        self.assertIn("Inspector Vale interrogates Mara.", model.complete.call_args.args[-1])
        for protagonist in ("Mara Vale", "Mara", "Vale"):
            model.complete.return_value = json.dumps({**payload, "voices": {**payload["voices"], protagonist: "bf_lily"}})
            proposal = suggest_casting(self.project, discover_cast(self.project), [], model, settings)
            self.assertNotIn(protagonist, proposal["casting"]["voices"])
            self.assertEqual(proposal["casting"]["voices"]["Police Inspector"], "bm_lewis")
            self.assertIn("player", proposal["warnings"][0])

    def propose(self, **response):
        model = Mock()
        model.complete.return_value = json.dumps(response)
        return suggest_casting(self.project, discover_cast(self.project), [], model,
                               {"endpoint": "http://localhost", "model": "test", "token": ""})

    def test_shared_first_name_does_not_cost_the_king_his_voice(self):
        self.project.fingal_studio = replace(self.project.fingal_studio, protagonist_name="Rudolf Rassendyll")
        proposal = self.propose(
            voices={"Narrator": "bm_george", "GM": "bf_lily", "Rudolf V": "bm_lewis"},
            aliases={"Rudolf": "Rudolf V", "The King": "Rudolf V", "gm": "Rudolf V"},
            clones={"Rudolf V": "jean"}, public_speakers=["Rudolf V"])
        cast = proposal["casting"]
        self.assertEqual(cast["aliases"], {"The King": "Rudolf V"})
        self.assertEqual(cast["public_speakers"], ["Narrator", "GM"])
        self.assertEqual(cast["clones"], {"Rudolf V": "jean"})
        self.assertRegex(proposal["warnings"][0], "Rudolf.*Rudolf V.*player")
        self.assertIn("already taken", proposal["warnings"][1])
        self.assertNotIn("Rudolf V", self.project.fingal_studio.casting["voices"])
        self.project.fingal_studio = replace(self.project.fingal_studio, casting=cast)
        exported = json.loads(build_cartridge_files(self.project)["audio/casting.json"])
        self.assertEqual(exported["aliases"], cast["aliases"])
        self.assertEqual(exported["voices"]["Rudolf V"], "bm_lewis")

    def test_mixed_suggestions_keep_saved_choices_and_valid_parts(self):
        studio = self.project.fingal_studio
        saved = {**studio.casting, "voices": {**studio.casting["voices"], "Iona": "bf_lily"},
                 "clones": {"Iona": "cosette"}, "aliases": {"Sister": "Iona"}}
        self.project.fingal_studio = replace(studio, casting=saved)
        proposal = self.propose(
            voices={"Narrator": "bm_george", "Iona": "bad_voice", "Visitor": "bm_lewis"},
            clones={"Iona": "absent.wav", "Visitor": "marius", "Porter": "jean"},
            default_clone="marius", aliases={"Stranger": "Visitor", "Missing": "Nobody"},
            speaker_roles={"Visitor": ["bad"]}, vocabulary=["Strelsau", {}, "Zenda"])
        cast = proposal["casting"]
        self.assertEqual(cast["voices"]["Iona"], "bf_lily")
        self.assertEqual(cast["voices"]["GM"], saved["voices"]["GM"])
        self.assertEqual(cast["clones"], {"Iona": "cosette", "Visitor": "marius", "Porter": "jean"})
        self.assertEqual(cast["default_clone"], "")
        self.assertEqual(cast["aliases"], {"Sister": "Iona", "Stranger": "Visitor"})
        self.assertEqual(cast["vocabulary"], ["Strelsau", "Zenda"])
        issues = " ".join(proposal["warnings"])
        for detail in ("bad_voice", "GM", "absent.wav", "Porter", "marius", "Missing", "description", "entry 2"):
            self.assertIn(detail, issues)
        self.assertEqual(self.project.fingal_studio.casting, saved)

    def test_invalid_fields_are_isolated_and_empty_responses_explain_the_failure(self):
        result = self.propose(voices={"GM": "bf_lily"}, aliases=[], clones={"GM": []},
                              speaker_roles=None, vocabulary={}, default_clone={})
        self.assertEqual(result["casting"]["voices"]["GM"], "bf_lily")
        self.assertFalse(result["casting"]["clones"])
        self.assertIn("aliases", " ".join(result["warnings"]))
        with self.assertRaisesRegex(LLMRequestError, "voices map"):
            self.propose(voices=[])
        with self.assertRaisesRegex(LLMRequestError, "unknown Kokoro voice"):
            self.propose(voices={"Narrator": "unknown"})

    def test_large_cast_context_keeps_dialogue_and_rehearsal_notes(self):
        self.project.fingal_studio = replace(self.project.fingal_studio, prep_notes="The inspector is suspicious.")
        self.project.scenes[0].text = ('She said, "Wait here." ' * 30 + "\n\n") * 900
        self.project.scenes[-1].text = 'The inspector said, "Put the bag down."'
        model = Mock()
        model.complete.return_value = json.dumps({"voices": {"Narrator": "bm_fable", "GM": "bf_emma"}})
        settings = {"endpoint": "http://localhost", "model": "test", "token": ""}
        suggest_casting(self.project, discover_cast(self.project), [], model, settings)
        prompt = model.complete.call_args.args[-1]
        context = prompt.split("Story data (JSON):\n", 1)[1]
        self.assertLessEqual(len(context), 420_000)
        self.assertIn("The inspector is suspicious.", context)
        self.assertIn("Put the bag down", context)

    def test_library_upload_and_export_bundle_with_vctk_credits(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            library, project = root / "library", root / "project"
            library.mkdir()
            wav = sample()
            name = "vctk_galloway_p255.wav"
            (library / name).write_bytes(wav)
            (library / "Dave_test.wav").write_bytes(wav)
            (library / "VCTK_ATTRIBUTION.md").write_text(
                "| " + chr(96) + name + chr(96) + " | Scottish | Galloway | M | 19 | p255 | 1s |\n", encoding="utf-8")
            for bad in ("../escape.wav", "dave_TEST.wav", "CON.wav"):
                with self.assertRaises(ValueError):
                    save_project_voice(wav, bad, project)
            for bad in (b"not a WAV", b"\0" * (5 * 1024 * 1024 + 1)):
                with self.assertRaises(ValueError):
                    save_project_voice(bad, "bad.wav", project)
            with patch("os.link", side_effect=AssertionError("Hardlinks are not portable")) as link:
                save_project_voice(wav, "custom.wav", project)
                link.assert_not_called()
            try:
                (library / "alias.wav").symlink_to(library / name)
            except OSError:  # Windows may deny symlink creation.
                pass
            else:
                with self.assertRaises(ValueError):
                    read_voice_sample("alias.wav", library, project)
            cards = {card["filename"]: card for card in list_voice_library(library, project)}
            self.assertEqual(set(cards), {name, "custom.wav"})
            self.assertEqual(cards[name]["region"], "Galloway")
            self.assertEqual(cards[name]["vctk_id"], "p255")
            self.assertEqual(read_voice_sample(name, library, project), (wav, "audio/wav"))
            self.assertEqual(cards["custom.wav"]["source"], "project")

            studio = self.project.fingal_studio
            self.project.fingal_studio = replace(studio, casting={**studio.casting,
                "clones": {"Narrator": name, "GM": "custom.wav"}})
            files = build_cartridge_files(self.project, project_voices_dir=project, library_dir=library)
            self.assertEqual(files["audio/voices/custom.wav"], wav)
            self.assertEqual(files["audio/voices/" + name], wav)
            self.assertIn(b"CC BY 4.0", files["AUDIO_CREDITS.md"])
            self.assertIn(b"p255", files["AUDIO_CREDITS.md"])

    def test_local_pocket_native_wav_and_conditioning_cache_then_kokoro(self):
        import numpy as np
        with TemporaryDirectory() as folder:
            root = Path(folder)
            save_project_voice(sample(), "custom.wav", root)
            paths = {"library_dir": None, "project_voices_dir": root, "cache_dir": root / "cache"}
            mock_pocket = ModuleType("pocket_tts")
            mock_pocket.TTSModel = Mock()
            model = mock_pocket.TTSModel.load_model.return_value
            model.sample_rate = 22050
            model.generate_audio.return_value = np.array([0.0, 0.25, -0.25])
            mock_pocket.export_model_state = Mock(side_effect=lambda state, path: path.write_bytes(b"conditioned"))
            with patch.dict("sys.modules", {"pocket_tts": mock_pocket}), patch(
                    "verwrity.ai.fingal_voices.find_spec", return_value=True), patch("verwrity.ai.fingal_voices._pocket_model", None):
                audio, content_type = audition_speech("Actual line.", "custom.wav", "bm_fable", **paths, tts_settings={})
                self.assertEqual(content_type, "audio/wav")
                with wave.open(BytesIO(audio)) as reader:
                    self.assertEqual(reader.getframerate(), 22050)
                    self.assertEqual(reader.getnframes(), 3)
                audition_speech("Another line.", "custom.wav", "bm_fable", **paths, tts_settings={})
            self.assertEqual(mock_pocket.export_model_state.call_count, 1)
            self.assertEqual(model.get_state_for_audio_prompt.call_args.args[0].suffix, ".safetensors")
            local = root / "local.onnx"
            local.touch()
            settings = {"provider": "kokoro_local", "model_path": str(local), "voices_path": str(local),
                        "device": "cpu", "voice": "bm_fable", "speed": 1}
            with patch("verwrity.ai.fingal_voices.find_spec", return_value=None), patch(
                    "verwrity.ai.tts.KokoroLocalProvider.synthesize", return_value=b"local audio") as kokoro:
                self.assertEqual(audition_speech("Actual line.", "", "bm_fable", **paths, tts_settings=settings),
                                 (b"local audio", "audio/wav"))
            self.assertEqual(kokoro.call_args.args[1].language, "en-gb")


class CastingRoutesTest(ProjectFeatureRouteFixture, unittest.TestCase):
    def test_timeout_is_distinct_from_partial_success_and_malformed_cast(self):
        self.save({"fingal_mode": True})
        headers = {"X-Verwrity-Project-Id": str(self.project.project_id)}
        uri = "/project/fingal-studio"
        revision = self.client.get(uri, headers=headers).json["revision"]
        settings = {"standard": "openai_compatible", "endpoint": "http://localhost", "model": "test", "token": ""}

        def suggest():
            return self.client.post(uri + "/voices/suggest", headers=headers, json={"revision": revision})

        with patch("verwrity.web.routes.fingal._llm_settings", return_value=settings), \
                patch("verwrity.ai.llm.build_opener") as opener:
            send = opener.return_value.open
            send.side_effect = TimeoutError("private details")
            response = suggest()
            self.assertEqual(response.status_code, 504)
            self.assertIn("Casting Director timed out", response.json["error"])
            send.assert_called_once()
            self.assertEqual(send.call_args.kwargs["timeout"], 600)
            send.side_effect = None
            for voices, code in [({}, 502), ({"Narrator": "bm_lewis", "GM": "bad_id"}, 200)]:
                content = json.dumps({"voices": voices})
                send.return_value = BytesIO(json.dumps({"choices": [{"message": {"content": content}}]}).encode())
                response = suggest()
                self.assertEqual(response.status_code, code)
            self.assertIn("bad_id", response.json["warnings"][0])
            self.assertEqual(self.client.get(uri, headers=headers).json["revision"], revision)

    def test_download_bundles_project_voice_even_without_local_hostname(self):
        self.save({"fingal_mode": True})
        self.project.fingal_studio = replace(book().fingal_studio, chapters=(),
            opening_handover_chars=None, casting={**book().fingal_studio.casting,
                "clones": {"Narrator": "custom.wav"}})
        uri = "/project/fingal-studio"
        headers = {"X-Verwrity-Project-Id": str(self.project.project_id)}
        revision = self.client.get(uri, headers=headers).json["revision"]
        voice = sample()
        uploaded = self.client.post(uri + "/voices/upload", data={"voice": (BytesIO(voice), "custom.wav")}, headers=headers)
        self.assertEqual(uploaded.status_code, 200)
        with patch("verwrity.web.routes.fingal._local_request", return_value=False):
            response = self.client.get(uri + "/download?revision=" + revision, headers=headers)
        self.assertEqual(response.status_code, 200)
        with ZipFile(BytesIO(response.data)) as archive:
            filename = next(name for name in archive.namelist() if name.endswith("/audio/voices/custom.wav"))
            self.assertEqual(archive.read(filename), voice)

    def test_upload_stream_and_two_step_remote_consent(self):
        uri = "/project/fingal-studio"
        headers = {"X-Verwrity-Project-Id": str(self.project.project_id)}
        self.assertEqual(self.client.get(uri + "/voices", headers=headers).status_code, 403)
        self.save({"fingal_mode": True})
        revision = self.client.get(uri, headers=headers).json["revision"]
        audio = sample()
        response = self.client.post(uri + "/voices/upload", data={"voice": (BytesIO(audio), "test.wav")}, headers=headers)
        self.assertEqual(response.status_code, 200, response.json)
        response = self.client.get(uri + "/voices/sample/test.wav", headers=headers)
        self.assertEqual(response.data, audio)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertEqual(self.client.get(uri + "/voices/sample/test.wav", base_url="http://example.test",
                                         headers=headers).status_code, 403)
        endpoint = "https://example.test"
        for saved, confirmed in [("", True), (endpoint, False)]:
            with patch("verwrity.web.routes.fingal._llm_settings", return_value={
                    "endpoint": endpoint, "remote_consent_endpoint": saved}):
                result = self.client.post(uri + "/voices/suggest", headers=headers,
                    json={"revision": revision, "remote_consent": confirmed})
            self.assertEqual(result.status_code, 403)
