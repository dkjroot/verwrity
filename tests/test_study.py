from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from uuid import uuid4
from zipfile import ZipFile

from verwrity.domain.project_features import ProjectFeatures
from verwrity.domain.story import StoryProject
from verwrity.project.archive import import_project
from verwrity.project.library import ProjectLibrary
from verwrity.project.store import ProjectStore
from verwrity.web.app import create_app


class Study(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        project = StoryProject.demo()
        project.features = ProjectFeatures(True, True)
        self.app = create_app(ProjectStore(project))
        self.app.config.update(TESTING=True, PROJECT_DRAFT_ROOT=self.root / "drafts",
                               PROJECT_LIBRARY=ProjectLibrary(self.root))
        self.client = self.app.test_client()
        self.client.get("/")
        self.store = next(iter(self.app.config["PROJECT_STORES"].values()))
        self.headers = {"X-Verwrity-Project-Id": str(project.project_id)}

    def add(self, data, filename="notes.txt"):
        response = self.client.post("/study/original", headers=self.headers,
                                    data={"file": (BytesIO(data), filename)})
        self.assertEqual(response.status_code, 200)
        return response.json

    def save(self, data):
        base = self.client.get("/study", headers=self.headers).json["base"]
        response = self.client.post("/study/save", headers=self.headers, json={"base": base, "data": data})
        self.assertEqual(response.status_code, 200, response.data)

    def test_large_portable_round_trip(self):
        sources = [self.add(bytes([i]) * (23 * 1024**2)) for i in range(3)]
        sources.extend(self.add(str(i).encode()) for i in range(35))
        self.save({"sources": sources})
        self.assertEqual(self.add(b"0")["hash"], sources[3]["hash"])
        folder = self.root / "local-user" / ".study-files"
        self.assertEqual(len(list(folder.iterdir())), len(sources))
        self.assertLess(next((self.root / "drafts").rglob("current.verwrity.zip")).stat().st_size, 100000)
        response = self.client.post("/project/save")
        self.addCleanup(response.close)
        backup = self.root / "portable.zip"
        with backup.open("wb") as file:
            for chunk in response.response:
                file.write(chunk)
        with ZipFile(backup) as archive:
            self.assertGreater(backup.stat().st_size, 64 * 1024**2)
            self.assertGreaterEqual(archive.getinfo("sources/" + sources[0]["hash"]).extract_version, 45)
        self.app.config["PROJECT_LIBRARY"] = ProjectLibrary(self.root / "other")
        with backup.open("rb") as upload:
            self.assertEqual(self.client.post("/project/open", data={"project_file": (upload, "backup.zip")}).status_code, 302)
        result = self.client.get("/study", headers=self.headers).json
        self.assertFalse(result["missing"])
        self.assertEqual(result["data"]["sources"], sources)
        self.assertTrue(self.store.get().features.fingal_mode)

    def test_stale_study_and_bad_sources(self):
        self.save({"sources": [self.add(b"hello")]})
        request = lambda value: self.client.post("/study/save", headers=self.headers,
                                                  json={"data": value, "base": "old"})
        self.assertEqual(request({}).status_code, 409)
        self.assertEqual(request({"sources":[dict(id=str(uuid4()), title="test", hash="../test")]}).status_code, 400)
        self.assertEqual(self.client.get("/study").status_code, 409)
        self.assertEqual(len(self.store.get().study["sources"]), 1)
