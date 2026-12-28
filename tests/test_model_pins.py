from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import Mock, patch

from verwrity.ai.model_terms import MANIFEST, MODELS
from verwrity.ai.ocr_models import MODEL_RELEASES
from verwrity.ai.snapshots import snapshot, SnapshotError
from verwrity.ai.stt import LOCAL_MODELS


class ModelPins(TestCase):
    def test_all_downloads_have_a_revision_and_file_digests(self):
        self.assertEqual(set(MODELS), {*LOCAL_MODELS, *MODEL_RELEASES, "kokoro"})
        self.assertEqual(len({value["ack"] for value in MODELS.values()}), len(MODELS))
        for info in MANIFEST.values():
            self.assertRegex(info["revision"], r"^[a-f0-9]{40}$")
            self.assertIn("README.md", info["files"])
            for name, record in info["files"].items():
                self.assertRegex(name, r"^[a-zA-Z0-9][a-zA-Z0-9_.-]*$")
                self.assertFalse(name.endswith((".py", ".exe", ".pkl")))
                self.assertGreater(record["bytes"], 0)
                self.assertRegex(record["sha256"], r"^[a-f0-9]{64}$")

    def test_verify_before_publish_and_recheck_before_reuse(self):
        revision = "a" * 40
        pins = {"revision": revision, "files": {"weights": {"bytes": 4, "sha256": sha256(b"good").hexdigest()}}}
        payload = b"evil"

        def fetch(repo, **options):
            self.assertEqual(options["revision"], revision)
            self.assertEqual(options["allow_patterns"], ["weights"])
            self.assertFalse(options["token"])
            directory = Path(options["local_dir"])
            directory.mkdir()
            (directory / "weights").write_bytes(payload)

        hub = Mock()
        hub.snapshot_download.side_effect = fetch
        with TemporaryDirectory() as tmp, patch.dict("sys.modules", huggingface_hub=hub), patch.dict(MANIFEST, fixture=pins):
            root = Path(tmp).resolve()
            with self.assertRaisesRegex(SnapshotError, "checksum"):
                snapshot("fixture", root)
            self.assertFalse(list(root.iterdir()))
            payload = b"good"
            target = snapshot("fixture", root)
            self.assertEqual(target, root / revision)
            self.assertEqual(snapshot("fixture", root), target)
            (target / "weights").write_bytes(b"changed")
            with self.assertRaises(SnapshotError):
                snapshot("fixture", root)
            self.assertEqual(hub.snapshot_download.call_count, 2)
