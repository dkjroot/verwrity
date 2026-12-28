from pathlib import Path
import json
from tempfile import TemporaryDirectory
from threading import Thread
from unittest import TestCase
from unittest.mock import Mock, patch
import socket
import secrets

from werkzeug.serving import make_server

from tests.test_convert_project import older
from verwrity.desktop import create_desktop_app, instance_lock, verify, server
from verwrity.desktop_library import copy_library, find_library, prepare
from verwrity.domain.story import StoryProject
from verwrity.project.archive import export_project, import_project
from verwrity.project.drafts import DraftRepository
from verwrity.project.writing_history import WritingHistory


class DesktopTest(TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.home = Path(folder.name) / "Desktop β"
        self.source = Path(folder.name) / "Source café"
        self.source.mkdir()
        self.destination = self.home / "library/local-user"
        self.book = StoryProject.demo()
        self.file = "Novel.verwrity.zip"
        (self.source/self.file).write_bytes(export_project(self.book)[1])

    def test_copy_reopen_and_rollback(self):
        drafts = DraftRepository(self.source.parent, self.source.name)
        token = None
        for title in ("First", "Second", "Third"):
            self.book.title = title
            token = drafts.save(self.book, token)
        WritingHistory(self.source, self.book.project_id).project_recording(True)
        (self.source / "ai_models.json").write_text("private")
        (self.source / self.file).write_bytes(older(self.book))
        dialogs = Mock()
        dialogs.askyesnocancel.return_value = True
        def bring_over(destination):
            copy_library(self.source, destination)
            return True
        self.assertTrue(prepare(self.home, dialogs, bring_over))
        dialogs.askyesnocancel.assert_called_once()
        self.assertEqual(import_project(self.destination / self.file).project_id, self.book.project_id)
        self.assertTrue(WritingHistory(self.destination, self.book.project_id).project_recording())
        self.assertFalse((self.destination / "ai_models.json").exists())
        backup, = self.home.glob("backup-before-*")
        self.assertEqual((backup/self.file).read_bytes(), (self.source/self.file).read_bytes())
        self.assertTrue(prepare(self.home, dialogs, None))
        for path in self.source.glob("drafts/*/*.zip"):
            self.assertEqual(path.read_bytes(), (self.destination/path.relative_to(self.source)).read_bytes())
        self.destination.rename(self.home/"disconnected")
        with self.assertRaises(ValueError):
            prepare(self.home, dialogs, None)
        self.assertFalse(self.destination.exists())

    def test_first_run_cancel_and_selecting_the_old_program_folder(self):
        dialogs = Mock()
        self.assertFalse(prepare(self.home, dialogs, lambda _: False))
        self.assertFalse((self.home / "library-created").exists())
        self.assertFalse(self.destination.exists())
        (self.home / "drafts").mkdir(parents=True)
        with self.assertRaises(ValueError):
            find_library(self.home)
        for prefix in ("user_files", "library"):
            old = self.home / prefix / "local-user"
            old.parent.mkdir()
            self.source.rename(old)
            for selected in (old, old.parent, self.home):
                self.assertEqual(find_library(selected), old.resolve())
            old.rename(self.source)
        self.assertEqual(find_library(self.source), self.source.resolve())
        dialogs.askyesnocancel.assert_not_called()

    def test_no_partial_or_overwritten_destination(self):
        for target in ("shutil.copyfile", "shutil.disk_usage"):
            with patch("verwrity.desktop_library."+target, side_effect=OSError("disk full")):
                with self.assertRaises(OSError):
                    copy_library(self.source, self.destination)
                self.assertFalse(self.destination.exists())
        with patch("verwrity.desktop_library.shutil.copyfile", return_value=None):
            with self.assertRaises(ValueError):
                copy_library(self.source, self.destination)
        copy_library(self.source, self.destination)
        with self.assertRaises(FileExistsError):
            copy_library(self.source, self.destination)

    def test_edge_client_is_source_only_even_after_upgrading(self):
        app = create_desktop_app(self.home, b"fixture")
        settings = app.extensions["ai_settings"]
        path = settings._path("local-user")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"tts": {"provider": "edge_tts", "remote_consent_provider": "edge_tts"}}))
        voice = settings.load("local-user")["tts"]
        self.assertEqual(voice["provider"], "kokoro_local")
        self.assertFalse(voice["remote_consent"])
        self.assertNotIn(b"edge_tts", app.test_client().get("/", base_url="http://127.0.0.1:8000").data)
        with self.assertRaises(ValueError):
            settings.update_tts("local-user", {"provider": "edge_tts"}, app.extensions["tts_registry"])
        from verwrity.ai.tts import TTSRegistry
        self.assertEqual(TTSRegistry().get("edge_tts").provider_id, "edge_tts")

    def test_second_launch_and_verified_health(self):
        with instance_lock(self.home) as first, instance_lock(self.home) as second:
            self.assertTrue(first)
            self.assertFalse(second)
        key = secrets.token_bytes(32)
        with make_server("127.0.0.1", 0, lambda env, start: app(env, start)) as httpd:
            app = create_desktop_app(self.home, key, httpd.server_port)
            thread = Thread(target=httpd.serve_forever)
            thread.start()
            try:
                self.assertTrue(verify(key, httpd.server_port))
                self.assertFalse(verify(b"unrelated", httpd.server_port))
            finally:
                httpd.shutdown()
                thread.join()

    def test_conflicting_server_is_never_opened(self):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            sock.listen()
            with patch("verwrity.desktop.PORT", sock.getsockname()[1]), self.assertRaises(RuntimeError):
                with server():
                    self.fail("An existing server owns this port")

    def test_local_origin_and_separate_private_settings(self):
        app = create_desktop_app(self.home, b"fixture")
        self.assertEqual(app.extensions["ai_settings"].root, self.home/"private")
        self.assertEqual(app.config["PROJECT_LIBRARY"].root, self.home/"library")
        client = app.test_client()
        url = "http://127.0.0.1:8000"
        self.assertEqual(client.get("/", base_url="http://example.org").status_code, 403)
        for headers in ({}, {"Origin":"https://example.org"}, {"Origin":"null"}, {"Sec-Fetch-Site":"cross-site"}):
            self.assertEqual(client.post("/project/new", base_url=url, headers=headers).status_code, 403)
        self.assertEqual(client.post("/project/new", base_url=url, headers={"Origin":url},
                                     data={"project_title":"Test"}).status_code, 302)
        self.assertEqual(create_desktop_app(self.home, b"changed").secret_key, app.secret_key)

    def test_desktop_defaults_and_request_validation_leave_source_settings_alone(self):
        app = create_desktop_app(self.home, b"fixture")
        client = app.test_client()
        url = "http://127.0.0.1:8000"
        settings = app.extensions["ai_settings"]
        initial = settings.load("local-user")
        self.assertEqual(initial["ocr"]["provider"], "paddleocr")
        self.assertNotIn(b'value="cuda"', client.get("/", base_url=url).data)
        self.assertNotIn(b"CUDA", client.get("/ai/models", base_url=url).data)
        path = settings._path("local-user")
        path.parent.mkdir(parents=True, exist_ok=True)
        previous = json.dumps({"ocr":{"provider":"olmocr","device":"cuda"},
                               "tts":{"device":"cuda"},"stt":{"device":"cuda","compute_type":"float16"}})
        path.write_text(previous)
        loaded = settings.load("local-user")
        for kind in ("tts", "stt", "ocr"):
            self.assertEqual(loaded[kind]["device"], "cpu")
            self.assertEqual(client.post("/ai/models/"+kind, json={"device":"cuda"},
                             base_url=url, headers={"Origin":url}).status_code, 400)
        self.assertEqual(loaded["stt"]["compute_type"], "int8")
        self.assertEqual(client.post("/ai/models/stt", json={"compute_type":"float16"},
                         base_url=url, headers={"Origin":url}).status_code, 400)
        self.assertEqual(path.read_text(), previous)
        self.assertEqual(loaded["ocr"]["provider"], "olmocr")
        from verwrity.ai.settings import UserAISettings
        self.assertEqual(UserAISettings(settings.root).load("local-user")["stt"]["device"], "cuda")
