"""Script cleanup operates only on the captured transcript and the scene cast."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from verwrity.ai.script_dictation import script_text
from verwrity.ai.settings import UserAISettings
from verwrity.domain.story import StoryProject
from verwrity.project.store import ProjectStore
from verwrity.web.app import create_app


class ScriptDictationTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        project = StoryProject.demo()
        project.scenes[0].text = "Private scene text."
        self.app = create_app(ProjectStore(project))
        self.settings = UserAISettings(Path(temp.name))
        self.app.extensions["ai_settings"] = self.settings
        self.registry = self.app.extensions["llm_registry"]
        self.client = self.app.test_client()
        self.configure("localhost:8080")
        self.llm = type(self.registry.get("openai_compatible"))

    def configure(self, endpoint):
        self.settings.update_llm("local-user", dict(standard="openai_compatible", endpoint=endpoint,
            model="test", remote_consent=True), self.registry)
        self.configuration = self.client.get("/ai/models").json["capabilities"]["llm"]["configuration"]

    def post(self, **values):
        return self.client.post("/ai/script-dictation", json={
            "names": ["Máire", "Dr Patel"], "text": "the door opens",
            "configuration": self.configuration, **values})

    def test_multi_turn_cues_and_action_use_only_the_supplied_context(self):
        text = "Maira are you ready Dr Patel nods Dr Patel colon I'm ready"
        lines = [dict(speaker="Máire", cue="Maira", text="Are you ready?"),
                 dict(text="Dr Patel nods."), dict(speaker="Dr Patel", cue="Dr Patel", text="I’m ready.")]
        with patch.object(self.llm, "complete", return_value=json.dumps(dict(lines=lines))) as call:
            response = self.post(text=text)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["text"], "Máire: Are you ready?\nDr Patel nods.\nDr Patel: I’m ready.")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        prompt = call.call_args.args[-1]
        self.assertNotIn("Private scene text", prompt)
        self.assertEqual(json.loads(prompt.splitlines()[-1]), dict(cast=["Máire", "Dr Patel"], transcript=text))

    def test_existing_colon_and_unlabelled_details(self):
        lines = [dict(speaker="jo", text="Wait!"), dict(text="The door closes behind Jo.")]
        self.assertEqual(script_text("Jo: wait the door closes behind Jo", ["Jo"], json.dumps(dict(lines=lines))),
                         "Jo: Wait!\nThe door closes behind Jo.")

    def test_cast_also_corrects_names_inside_lines_without_adding_speakers(self):
        lines = [dict(speaker="Jo", text="Wait for Maeve!"), dict(text="Maire hugs Maeve.")]
        self.assertEqual(script_text("Jo wait for Mave Maire hugs Mave", ["Jo", "Maeve", "Maire"],
                                     json.dumps(dict(lines=lines))), "Jo: Wait for Maeve!\nMaire hugs Maeve.")
        with self.assertRaises(ValueError):
            script_text("Jo come back", ["Jo"], '{"lines":[{"cue":"Jo come","speaker":"Jo","text":"Back."}]}')

    def test_refuses_invented_speakers_rewrites_omissions_and_unclear_replies(self):
        for line in [dict(speaker="Joe", cue="Jo", text="Wait!"), dict(speaker="Jo", text="Jo wait."),
                     dict(text="Jo: Wait!"), dict(text="Jo waits."), dict(text="Jo."), dict(text="Jo\nwait."),
                     dict(text="Jo wait right there!"), dict(speaker="Jon", cue="Jo", text="Wait!")]:
            with self.subTest(line=line), self.assertRaises(ValueError):
                script_text("Jo wait", ["Jo", "Jon"], json.dumps(dict(lines=[line])))
        with patch.object(self.llm, "complete", return_value="not JSON"):
            self.assertEqual(self.post().status_code, 502)
        with patch.object(self.llm, "complete", side_effect=RuntimeError("private provider details")):
            response = self.post()
            self.assertEqual(response.status_code, 502)
            self.assertNotIn("private provider details", response.json["error"])

    def test_invalid_inputs_never_reach_model(self):
        with patch.object(self.llm, "complete") as call:
            for data in [dict(text=""), dict(text="a" * 20001), dict(names=[]), dict(names="Jo"),
                         dict(names=["Jo:"]), dict(names=[None]), dict(names=["a" * 101])]:
                with self.subTest(data=list(data)):
                    self.assertEqual(self.post(**data).status_code, 400)
            call.assert_not_called()

    def test_destination_change_and_remote_consent(self):
        original = self.configuration
        endpoint = "https://review.example/v1"
        self.configure(endpoint)
        with patch.object(self.llm, "complete", return_value='{"lines":[{"text":"The door opens."}]}') as call:
            self.assertEqual(self.post(configuration=original).status_code, 409)
            self.assertEqual(self.post().status_code, 403)
            self.assertEqual(self.post(consent_endpoint=endpoint + "/other").status_code, 403)
            call.assert_not_called()
            self.assertEqual(self.post(consent_endpoint=endpoint).json["text"], "The door opens.")
