from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from zipfile import ZipFile

from desktop import archive
from desktop.review import read, save

REV = "1" * 40


class ArchiveTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.enterContext(redirect_stdout(StringIO()))
        checkout = self.root / "checkout"
        checkout.mkdir()
        for name in ("license.txt", "THIRD_PARTY_NOTICES.txt", "LICENSING.md"):
            shutil.copy(archive.ROOT / name, checkout)
        for name in ("reviewed", "locks"):
            shutil.copytree(archive.ROOT / "desktop" / name, checkout / "desktop" / name)
        self.enterContext(patch.object(archive, "ROOT", checkout))
        self.store = self.root / "store"
        self.source = self.root / "source.tar.gz"
        self.source.write_bytes(b"test source")
        self.candidates = {}
        self.enterContext(patch.object(archive, "revision", return_value=REV))
        self.enterContext(patch.object(archive.review, "verify_source"))
        self.enterContext(patch.object(archive.advisories, "verify",
                                side_effect=lambda path: save(path, {"findings": {}})))
        self.enterContext(patch.object(archive.review, "check_reports",
            side_effect=lambda path, *args: (read(path / "candidate.json"), read(path / "inventory.json"))))
        self.enterContext(patch.object(archive.licences, "validate_links"))
        self.enterContext(patch.object(archive.sbom, "inventory_bom", return_value={"bom": True}))
        for target, installer in archive.INSTALLERS.items():
            build = self.root / target
            reports = build / "reports"
            reports.mkdir(parents=True)
            runtime = build / "runtime"
            runtime.mkdir()
            (runtime / "LICENSE").write_bytes(b"text")
            (runtime / "private.txt").write_text("exclude")
            (build / installer).write_bytes(b"test")
            (reports / "other.whl").write_text("exclude")
            save(reports / "candidate.json", {"target": target, "download": 4, "release_tag": "",
                 "hashes": {installer: sha256(b"test").hexdigest()}})
            save(reports / "inventory.json", {"files": {"LICENSE": {
                "bytes": 4, "sha256": sha256(b"text").hexdigest()}},
                "packages": {}, "notices": ["LICENSE"], "native": []})
            save(reports / "downloads.json", {})
            save(reports / f"Verwrity-{target}.cdx.json", {"bom": True})
            out = self.root / ("out-" + target)
            archive.prepare(build, out)
            self.candidates[target] = out

    def collect(self):
        return archive.collect(self.store, self.source, self.candidates)

    def test_full_archive_and_offline_verification(self):
        folder, expected = self.collect()
        self.assertEqual(folder, self.store / "candidates" / REV)
        archive.verify(folder, expected)
        self.assertFalse(list(folder.rglob("*.whl")))
        for target, name in archive.INSTALLERS.items():
            self.assertEqual((folder / "downloads" / name).read_bytes(), b"test")
            with ZipFile(folder / "evidence" / target / "reports/notices.zip") as z:
                self.assertEqual(z.namelist(), ["LICENSE"])
        with self.assertRaises(FileExistsError):
            self.collect()
        (folder / "downloads" / "license.txt").unlink()
        with self.assertRaises(ValueError):
            archive.verify(folder, expected)
        (folder / "SHA256SUMS").write_bytes(archive.checksums(folder))
        with self.assertRaises(ValueError):
            archive.verify(folder, expected)

    def test_partial_archive_is_separate(self):
        self.candidates.pop("linux")
        with self.assertRaises(ValueError):
            self.collect()
        path, _ = archive.collect(self.store, self.source, self.candidates, rehearsal=True)
        self.assertEqual(path, self.store / "rehearsals" / REV)
        self.assertTrue(read(path / "provenance.json")["rehearsal"])

    def test_store_inside_checkout(self):
        self.store = archive.ROOT / "store"
        with self.assertRaisesRegex(ValueError, "outside"):
            self.collect()

    def test_wrong_installer(self):
        (self.candidates["mac"] / archive.INSTALLERS["mac"]).write_bytes(b"oops")
        with self.assertRaisesRegex(ValueError, "Installer mismatch"):
            self.collect()
        self.assertFalse((self.store / "candidates" / REV).exists())

    def test_wrong_bom(self):
        save(self.candidates["windows"] / "reports/Verwrity-windows.cdx.json", {})
        with self.assertRaisesRegex(ValueError, "Bill of materials"):
            self.collect()

    def test_wrong_notices(self):
        with ZipFile(self.candidates["linux"] / "reports/notices.zip", "w") as z:
            z.writestr("LICENSE", b"oops")
        with self.assertRaisesRegex(ValueError, "Notice mismatch"):
            self.collect()

    def test_scan_failure_leaves_no_archive(self):
        archive.advisories.verify.side_effect = OSError("offline")
        with self.assertRaises(OSError):
            self.collect()
        self.assertFalse((self.store / "candidates" / REV).exists())
