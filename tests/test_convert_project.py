"""Old-format recovery belongs to the launcher and converter, outside the server."""
from contextlib import redirect_stdout
from io import BytesIO, StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from zipfile import ZipFile

from scripts.convert_project import convert, convert_file, scan_library, upgrade_library
from scripts.start import prepare_library
from verwrity.domain.story import StoryProject
from verwrity.project.archive import ArchiveVersionError, export_project, import_project


def older(project, version=11, histories=None):
    output = BytesIO()
    with ZipFile(BytesIO(export_project(project)[1])) as source, ZipFile(output, "w") as target:
        manifest = json.loads(source.read("manifest.json"))
        manifest.pop("originals")
        manifest["archive_version"] = version
        target.writestr("manifest.json", json.dumps(manifest))
        target.writestr("manuscript.txt", project.manuscript)
        if version > 1:
            for name in set(source.namelist()) - {"manifest.json", "study.json", "manuscript.txt"}:
                target.writestr(name, source.read(name))
        if histories is not None:
            target.writestr("writing-history.json", json.dumps(histories))
    return output.getvalue()


class ConversionTests(TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.library = Path(directory.name).resolve() / "local-user"
        self.library.mkdir()
        self.backup = self.library.parent / "backup"
        self.project = StoryProject.demo()
        self.project.scenes[0].text = "First line\n\nRésumé 📚"
        self.path = self.library / "A book.verwrity.zip"

    def test_manuscript_only_and_no_overwrite(self):
        original = older(self.project, 1)
        self.path.write_bytes(original)
        with self.assertRaises(ArchiveVersionError):
            import_project(self.path)
        destination = convert_file(self.path)
        project = import_project(destination)
        self.assertEqual(project.project_id, self.project.project_id)
        self.assertEqual(project.manuscript, self.project.manuscript)
        self.assertEqual(len(project.scenes), 1)
        with self.assertRaises(FileExistsError):
            convert_file(self.path)
        with self.assertRaises(FileExistsError):
            convert_file(self.path, self.path)
        self.assertEqual(self.path.read_bytes(), original)
        with self.assertRaisesRegex(ValueError, "Already version"):
            convert(destination)

    def test_private_backup_preserves_and_validates_history(self):
        histories = {"scene/" + str(self.project.scenes[0].id): [
            {"kind": "Recording started", "base": "private", "time": 12}]}
        loaded = {}
        self.assertEqual(import_project(convert(older(self.project, histories=histories)), histories=loaded),
                         self.project)
        self.assertEqual(loaded, histories)
        with self.assertRaises(ValueError):
            convert(older(self.project, histories={"invalid": []}))

    def test_startup_prompt_and_repeat_launch(self):
        with patch("builtins.input", side_effect=AssertionError):
            self.assertTrue(prepare_library(self.library))
        original = older(self.project)
        self.path.write_bytes(original)
        draft = self.library / "drafts" / str(self.project.project_id) / "current.verwrity.zip"
        draft.parent.mkdir(parents=True)
        older_data = older(self.project, 10)
        draft.write_bytes(older_data)
        current = self.library / "New.verwrity.zip"
        current.write_bytes(export_project(StoryProject.demo())[1])
        unchanged = current.read_bytes()
        for answer, start in (("n", True), ("q", False), (EOFError, False)):
            with patch("builtins.input", side_effect=[answer]), redirect_stdout(StringIO()):
                self.assertEqual(prepare_library(self.library), start)
            self.assertEqual(self.path.read_bytes(), original)
            self.assertFalse(list(self.library.parent.glob("backup-*")))
        with patch("builtins.input", side_effect=["", "yes"]), redirect_stdout(StringIO()) as out:
            self.assertTrue(prepare_library(self.library))
        backup, = self.library.parent.glob("backup-*")
        self.assertIn(str(backup), out.getvalue())
        self.assertEqual((backup / self.path.name).read_bytes(), original)
        self.assertEqual((backup / draft.relative_to(self.library)).read_bytes(), older_data)
        self.assertEqual(import_project(convert(older_data)), self.project)
        self.assertEqual(current.read_bytes(), unchanged)
        self.assertFalse((backup / current.name).exists())
        for file in (self.path, draft):
            self.assertEqual(import_project(file), self.project)
        with patch("builtins.input", side_effect=AssertionError):
            self.assertTrue(prepare_library(self.library))

    def test_stage_failure_never_replaces_a_project(self):
        original = older(self.project)
        self.path.write_bytes(original)
        other = self.library / "B.verwrity.zip"
        other.write_bytes(older(self.project, histories={"invalid": []}))
        pending, _ = scan_library(self.library)
        with self.assertRaises(ValueError):
            upgrade_library(self.library, self.backup, pending)
        self.assertEqual(self.path.read_bytes(), original)
        with self.assertRaises(FileExistsError):
            upgrade_library(self.library, self.backup, pending)

    def test_bad_or_newer_files_are_left_alone(self):
        self.path.write_bytes(b"not a project")
        future = self.library / "Future.verwrity.zip"
        future.write_bytes(older(self.project, 99))
        pending, skipped = scan_library(self.library)
        self.assertEqual(pending, [])
        self.assertEqual(len(skipped), 2)
        self.assertFalse(self.backup.exists())



class OpenOldBackupTests(TestCase):
    def setUp(self):
        from verwrity.project.library import ProjectLibrary
        from verwrity.project.store import ProjectStore
        from verwrity.web.app import create_app
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        self.library = ProjectLibrary(self.root)
        self.project = StoryProject.demo()
        self.app = create_app(ProjectStore(self.project))
        self.app.config.update(TESTING=True, PROJECT_LIBRARY=self.library, PROJECT_DRAFT_ROOT=self.root)
        self.client = self.app.test_client()
        self.headers = {"X-Verwrity-Project-Id": str(self.project.project_id), "Accept": "application/json"}

    def post(self, route, data, **extra):
        return self.client.post("/project/" + route, headers=self.headers,
                                data={"project_file": (BytesIO(data), "backup.zip"), **extra})

    def test_offer_then_import_same_identity_as_independent_named_copy(self):
        from verwrity.project.writing_history import WritingHistory
        doc = "scene/" + str(self.project.scenes[0].id)
        old = older(self.project, histories={doc: [{"time": 10, "kind": "Recording started", "base": "private"}]})
        self.project.scenes[0].text = "Later work"
        newer = self.library.save("local-user", self.project)
        saved = newer.read_bytes()
        with patch("verwrity.web.services.project_upgrade.subprocess.run") as converter:
            offer = self.post("open", old)
            self.assertEqual(offer.status_code, 409)
            self.assertEqual(offer.json["upgrade"], 11)
            self.assertEqual(offer.json["current"], 12)
            self.assertEqual(self.post("upgrade", old, upgrade_version="3").status_code, 400)
            converter.assert_not_called()
        self.assertEqual(self.library.list("local-user"), [newer.name])
        result = self.post("upgrade", old, upgrade_version="11")
        self.assertEqual(result.status_code, 200, result.json)
        store = next(iter(self.app.config["PROJECT_STORES"].values()))
        copy = store.get()
        self.assertNotEqual(copy.project_id, self.project.project_id)
        self.assertEqual(newer.read_bytes(), saved)
        self.assertNotEqual(copy.scenes[0].text, "Later work")
        self.assertEqual(self.library.find_project_id("local-user", copy.project_id)[1], copy)
        log = WritingHistory(self.root / "local-user", copy.project_id).read(doc)
        self.assertFalse(log["head"]["active"])
        self.assertEqual(log["events"][0]["base"], "private")
        with self.client.session_transaction() as state:
            self.assertEqual(state["project_id"], str(copy.project_id))

    def test_named_old_copy_and_unsupported_files(self):
        old = older(self.project, 3)
        path = self.library.project_path("local-user", "Elsewhere.verwrity.zip")
        path.write_bytes(old)
        for bad in (older(self.project, 99), b"not a zip"):
            result = self.post("open", bad)
            self.assertEqual(result.status_code, 400)
            self.assertNotIn("upgrade", result.json)
        form = {"project_filename": path.name}
        offer = self.client.post("/project/library-open", data=form, headers=self.headers)
        self.assertEqual(offer.json["upgrade"], 3)
        result = self.client.post(offer.json["url"], headers=self.headers, data=dict(form, upgrade_version="3"))
        self.assertEqual(result.status_code, 200)
        self.assertEqual(path.read_bytes(), old)

    def test_upgrade_failure_preserves_desk(self):
        old = older(self.project)
        with patch("verwrity.web.services.project_upgrade.subprocess.run") as converter:
            converter.return_value.returncode = 1
            self.assertEqual(self.post("upgrade", old, upgrade_version="11").status_code, 400)
            self.assertEqual(self.client.post("/project/upgrade", data={"project_filename": "../old.verwrity.zip"},
                                              headers=self.headers).status_code, 400)
            self.assertEqual(self.client.post("/project/upgrade").status_code, 409)
            converter.assert_called_once()
        self.assertEqual(self.library.list("local-user"), [])
        self.assertEqual(next(iter(self.app.config["PROJECT_STORES"].values())).get(), self.project)
