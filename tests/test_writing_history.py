"""Writing history stays with the library unless the writer explicitly backs it up."""

from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from uuid import uuid4
from zipfile import ZipFile

from verwrity.domain.project_features import ProjectFeatures
from verwrity.domain.story import StoryProject
from verwrity.project.library import ProjectLibrary
from verwrity.project.store import ProjectStore
from verwrity.project.writing_history import WritingHistory
from verwrity.web.app import create_app


class HistoryTests(TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.project = p = StoryProject.demo()
        p.features = ProjectFeatures(True, True)
        self.essay = str(uuid4())
        p.study = {"essays": [{"id": self.essay, "title": "Essay", "text": "Final text"}]}
        self.library = ProjectLibrary(self.root)
        self.app = create_app(ProjectStore(p))
        self.app.config.update(TESTING=True, PROJECT_DRAFT_ROOT=self.root / "drafts",
                               PROJECT_LIBRARY=self.library)
        self.client = self.app.test_client()
        self.headers = {"X-Verwrity-Project-Id": str(p.project_id)}
        self.doc = "scene/" + str(p.scenes[0].id)
        self.path = "/writing-history/" + self.doc
        self.repository = WritingHistory(self.root / "local-user", p.project_id)
        self.events = [{"time": 1, "kind": "Recording started", "base": "😀 deleted secret"},
                       {"time": 2, "kind": "Edit", "start": 3, "removed": "deleted secret", "added": "draft"}]

    def write(self, events, expected=None, token=None, path=None):
        return self.client.post(path or self.path, headers=self.headers,
            json={"expected": expected, "token": token or str(uuid4()), "events": events})

    def test_disk_lifecycle(self):
        self.assertIsNone(self.client.get(self.path, headers=self.headers).json["head"])
        self.assertFalse(self.repository.path.exists())
        self.assertEqual(self.client.get(self.path).status_code, 409)
        self.assertEqual(self.write(self.events, path="/writing-history/scene/"+str(uuid4())).status_code, 409)
        revision = str(uuid4())
        for _ in range(2):
            self.assertEqual(self.write(self.events, token=revision).status_code, 200)
        self.assertTrue(self.repository.path.is_file())
        fresh = self.app.test_client().get(self.path, headers=self.headers)
        self.assertEqual(fresh.json["events"], self.events)
        self.assertEqual(fresh.headers["Cache-Control"], "no-store")
        self.assertEqual(self.write(None).status_code, 409)
        self.assertEqual(self.write([{"kind": "Recording paused", "time": 3}], revision).status_code, 200)
        self.assertEqual(self.write(None, revision).status_code, 409)
        latest = self.repository.read(self.doc)["head"]
        self.assertFalse(latest["active"])
        self.assertEqual(self.write(None, latest["token"]).status_code, 200)
        self.assertEqual(self.repository.read(self.doc)["events"], [])
        self.assertEqual(self.write(self.events, token=revision).status_code, 409)
        self.assertNotIn(b"deleted secret", self.repository.path.read_bytes())

    def test_private_backup_round_trip(self):
        self.assertEqual(self.write(self.events).status_code, 200)
        self.assertEqual(self.write(self.events, path="/writing-history/essay/"+self.essay).status_code, 200)
        self.library.save("local-user", self.project)
        self.project.title = "Renamed"
        named = self.library.save("local-user", self.project)
        self.assertNotIn("writing-history.json", ZipFile(named).namelist())
        self.assertFalse(WritingHistory(self.root / "another-user", self.project.project_id).path.exists())
        duplicate = self.library.duplicate("local-user", self.project, "Other")
        other = self.library.load("local-user", duplicate.name)
        self.assertFalse(WritingHistory(self.root / "local-user", other.project_id).path.exists())

        for private in [True, False]:
            response = self.client.post("/project/save", headers=self.headers,
                                        data={"private_history": "1" if private else "0", "project_title": "New"})
            self.assertEqual(response.status_code, 200)
            with ZipFile(BytesIO(response.data)) as archive:
                self.assertEqual("writing-history.json" in archive.namelist(), private)
                self.assertEqual("PRIVATE" in response.headers["Content-Disposition"], private)
                if private:
                    backup = response.data
                    histories = json.loads(archive.read("writing-history.json"))
                    self.assertEqual(histories, {self.doc: self.events, "essay/"+self.essay: self.events})
                else:
                    for name in archive.namelist():
                        self.assertNotIn(b"deleted secret", archive.read(name))
            response.close()
        token = self.repository.read(self.doc)["head"]["token"]
        self.assertEqual(self.write(None, token).status_code, 200)
        active = next(iter(self.app.config["PROJECT_STORES"].values())).get()
        active.scenes[0].text = "Newer changes"
        def upload(**fields):
            return self.client.post("/project/open", headers=self.headers,
                                    data={"project_file": (BytesIO(backup), "private.zip"), **fields})
        offer = upload()
        self.assertEqual(offer.status_code, 409)
        self.assertTrue(offer.json["history_only"])
        self.assertEqual(self.repository.read(self.doc)["events"], [])
        response = upload(import_action="history", backup_id=offer.json["backup_id"])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(next(iter(self.app.config["PROJECT_STORES"].values())).get().scenes[0].text, "Newer changes")
        restored = self.repository.read(self.doc)
        self.assertEqual(restored["events"][:-1], self.events)
        self.assertFalse(restored["head"]["active"])
        self.assertTrue(self.repository.read("essay/"+self.essay)["head"]["active"])
        response = upload(import_action="copy", backup_id=offer.json["backup_id"])
        self.assertEqual(response.status_code, 302)
        copy = next(iter(self.app.config["PROJECT_STORES"].values())).get()
        self.assertNotEqual(copy.project_id, active.project_id)
        copied = WritingHistory(self.root / "local-user", copy.project_id)
        self.assertFalse(copied.read("essay/"+self.essay)["head"]["active"])
        self.assertTrue(self.repository.read("essay/"+self.essay)["head"]["active"])

    def test_invalid_changes_and_rollback(self):
        for changes in [[], [self.events[1]], [*self.events, dict(self.events[1], start=100)],
                        [self.events[0], dict(self.events[1], removed="wrong")]]:
            self.assertEqual(self.write(changes).status_code, 400)
        with self.assertRaises(OSError):
            with self.repository.restoring(self.project, {self.doc:self.events}):
                raise OSError("Project save failed")
        self.assertEqual(self.repository.read(self.doc)["events"], [])

    def test_project_activity_and_overview(self):
        path = "/writing-history/overview"
        self.assertEqual(self.client.get(path).status_code, 409)
        self.repository.record_activity(["Source library saved"])
        self.assertFalse(self.repository.path.exists())
        self.repository.project_recording(True)
        self.write(self.events)
        self.repository.record_activity(["Source library saved", "Annotations saved"])
        result = self.client.get(path, headers=self.headers)
        self.assertEqual(result.headers["Cache-Control"], "no-store")
        records = result.json["records"]
        self.assertEqual(records[0]["events"], self.events)
        self.assertEqual(records[-1]["alias"], "Essay 1")
        self.assertIsNone(records[-1]["current"])
        activity = result.json["activity"]
        self.assertEqual([e["kind"] for e in activity], ["Source library saved", "Annotations saved"])
        self.repository.project_recording(False)
        self.repository.record_activity(["Planning board saved"])
        backup = self.repository.backup(self.project)
        self.assertEqual(backup["activity"], activity)
        restored = WritingHistory(self.root / "restore", self.project.project_id)
        with restored.restoring(self.project, backup) as total:
            self.assertEqual(total, 2)
        self.assertEqual(restored.overview(self.project)["activity"], activity)
        with self.assertRaises(ValueError), restored.restoring(self.project, {
                "activity": [dict(activity[0], text="private notes")]}):
            pass
        erase = {"eraseActivity": result.json["token"]}
        cleared = self.client.post(path, headers=self.headers, json=erase).json
        self.assertFalse(cleared["activity"])
        self.assertEqual(cleared["records"][0]["events"], self.events)
        self.assertEqual(self.client.post(path, headers=self.headers, json=erase).status_code, 409)

    def test_shared_research_without_study(self):
        self.project.features = ProjectFeatures()
        self.repository.project_recording(True)
        study = self.client.get("/study", headers=self.headers).json
        source = {"id": str(uuid4()), "title": "Private book"}
        study["data"]["sources"] = [source]
        study["data"]["marks"] = [{"id": str(uuid4()), "source": source["id"], "note": "Private note",
                                   "parts": [{"page": 0, "text": "Original", "rects": []}]}]
        for _ in range(2):
            self.assertEqual(self.client.post("/study/save", headers=self.headers, json=study).status_code, 200)
        events = self.repository.overview(self.project)["activity"]
        self.assertEqual([e["kind"] for e in events], ["Source library saved", "Annotations saved"])
        self.assertNotIn("Private", json.dumps(events))
        self.assertEqual(self.client.get("/study/tutor", headers=self.headers).status_code, 403)

    def test_project_default_respects_individual_choices_and_stale_tabs(self):
        url = "/writing-history/project"
        def switch(enabled):
            result = self.client.post(url, headers=self.headers, json={"enabled": enabled})
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json["enabled"], enabled)

        self.assertFalse(self.client.get(url, headers=self.headers).json["enabled"])
        self.assertFalse(self.repository.path.exists())
        self.assertEqual(self.client.post(url, json={"enabled": True}).status_code, 409)
        self.assertEqual(self.client.post(url, headers=self.headers, json={"enabled": "false"}).status_code, 400)
        self.assertEqual(self.write(self.events).status_code, 200)
        switch(True)
        essay = "essay/" + self.essay
        self.assertTrue(self.repository.read(essay)["project"])
        token = str(uuid4())
        response = self.client.post("/writing-history/" + essay, headers=self.headers,
            json={"expected": None, "token": token, "automatic": True, "events": self.events})
        self.assertTrue(response.json["head"]["automatic"])
        switch(False)
        self.assertTrue(self.repository.read(self.doc)["head"]["active"])
        paused = self.repository.read(essay)
        self.assertFalse(paused["head"]["active"])
        self.assertTrue(paused["head"]["automatic"])
        self.assertEqual(paused["events"][-1]["kind"], "Recording paused")
        with self.assertRaisesRegex(ValueError, "another tab"):
            self.repository.update(essay, token, str(uuid4()), self.events, automatic=True)
        with self.assertRaisesRegex(ValueError, "Project recording changed"):
            self.repository.update(essay, paused["head"]["token"], str(uuid4()), self.events, automatic=True)
        switch(True)
        head = self.repository.update(essay, paused["head"]["token"], str(uuid4()), self.events, automatic=True)
        paused = self.repository.update(essay, head["token"], str(uuid4()), [{"kind":"Recording paused","time":4}])
        self.assertFalse(paused["automatic"])
        switch(False)
        switch(True)
        self.assertEqual(self.repository.read(essay)["head"], paused)
        self.assertFalse(WritingHistory(self.root / "local-user", uuid4()).project_recording())

