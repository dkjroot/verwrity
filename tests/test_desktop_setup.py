from hashlib import sha256
from io import BytesIO
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from unittest import TestCase, skipUnless
from unittest.mock import patch
from urllib.error import URLError
from urllib.parse import urlsplit
from zipfile import ZipFile

from desktop.audit import inventory
from desktop.build import (ACKNOWLEDGEMENT, HERE, PYTHON, ROOT, check_application, check_notices,
                           copy_notices, download_notice, read_lock, source_info)
from desktop.install import download
from desktop.sources import collect, inputs


class SetupTests(TestCase):
    def test_download_list_covers_the_exact_platform(self):
        for target in ("mac", "windows", "linux"):
            lock = read_lock(target)
            notice = download_notice(lock, source_info("a"*40))
            self.assertIn(f"Python {PYTHON} from Astral", notice)
            self.assertIn(f"{round(lock['download_bytes']/1_000_000)} MB", notice)
            rows = notice.split("Libraries and their project pages\n")[1].splitlines()
            self.assertEqual([line.split()[0] for line in rows], sorted(lock["packages"]))
            self.assertTrue(all("https://" in line for line in rows))
            self.assertEqual("colorama " in notice, target == "windows")
            self.assertEqual("Microsoft Visual C++" in notice, target == "windows")
            self.assertEqual("Intel" in notice, target != "mac")
            self.assertEqual("torch 2.12.1+cpu " in notice, target != "mac")

    @skipUnless(os.name == "posix", "Tests the Mac and Linux launcher")
    def test_setup_acknowledgement_precedes_any_download(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            launcher = folder / "Verwrity"
            launcher.write_text((HERE / "launch.sh").read_text().replace("@ACKNOWLEDGEMENT@", ACKNOWLEDGEMENT))
            notice = download_notice(read_lock("linux"), source_info("a"*40))
            (folder / "Downloads.txt").write_text(notice)
            for command in ("dirname", "cat", "mktemp", "rm"):
                (folder / command).symlink_to(shutil.which(command))

            def stub(name, code):
                path = folder / name
                path.write_text("#!/bin/sh\n" + code + "\n")
                path.chmod(0o755)

            def start(*args, answer=""):
                return subprocess.run(["/bin/sh", launcher, *args], cwd=folder,
                                      env={"PATH": tmp, "HOME": tmp, "TMPDIR": tmp, "XDG_DATA_HOME": tmp},
                                      input=answer, capture_output=True, text=True, timeout=5)

            stub("uname", "echo Linux")
            stub("curl", "echo requested > requested; exit 1")
            self.assertEqual(start("--test-setup", folder / "runtime").returncode, 2)
            declined = start(answer="\n")
            self.assertIn(notice, declined.stdout)
            self.assertIn(ACKNOWLEDGEMENT, declined.stdout)
            self.assertEqual(declined.returncode, 0)
            stub("kdialog", "exit 0")  # OK without ticking the box
            self.assertEqual(start().returncode, 0)
            stub("zenity", 'echo "$@" > arguments; exit 1')
            self.assertEqual(start().returncode, 0)
            self.assertIn("--checkbox=" + ACKNOWLEDGEMENT, (folder / "arguments").read_text())
            self.assertFalse((folder / "requested").exists())
            stub("zenity", "exit 0")
            self.assertEqual(start().returncode, 1)  # the fake curl failed
            self.assertTrue((folder / "requested").exists())

    def test_bundled_notices_are_standalone_and_complete(self):
        bundle = ROOT / "verwrity/web/static/editor.bundle.js"
        self.assertIn("third_party/browser-editor-licenses.txt", bundle.read_text(encoding="utf-8").splitlines()[0])
        with TemporaryDirectory() as tmp:
            for target in ("linux", "windows", "mac"):
                folder = Path(tmp) / target
                copy_notices(folder, target)
                check_notices(folder, target)
                for name in ("LICENSING.md", "license.txt", "THIRD_PARTY_NOTICES.txt", "SCOWL_LICENSE.txt",
                             "WordNet_license.txt", "third_party/browser-editor-licenses.txt",
                             "third_party/three-LICENSE.txt", "third_party/tiptap-pm.txt"):
                    self.assertTrue((folder / name).stat().st_size)
                self.assertEqual((folder / "InnoSetup.txt").exists(), target == "windows")
                (folder / "SCOWL_LICENSE.txt").write_bytes(b"partial")
                with self.assertRaisesRegex(ValueError, "SCOWL"):
                    check_notices(folder, target)

    def test_downloads_match_all_three_resolutions(self):
        for target in ("mac", "windows", "linux"):
            lock = read_lock(target)
            self.assertIn("torch", lock["packages"])
            self.assertFalse({"edge-tts", "av", "soundfile", "imageio-ffmpeg"} & lock["packages"].keys())
            for item in lock["packages"].values():
                url = urlsplit(item["url"])
                self.assertEqual(url.scheme, "https")
                self.assertIn(url.netloc, ("files.pythonhosted.org", "download-r2.pytorch.org"))

    def test_application_cannot_smuggle_runtime_files(self):
        with TemporaryDirectory() as tmp:
            wheel = Path(tmp) / "verwrity-1-py3-none-any.whl"
            for name in ("torch/test.py", "verwrity/example.DLL", "verwrity/x.so.1", "verwrity/../extra.py",
                         "verwrity/model.onnx", "scripts/example.whl"):
                with ZipFile(wheel, "w") as archive:
                    archive.writestr(name, b"")
                with self.assertRaises(ValueError):
                    check_application(wheel)

    def test_download_locations_hash_and_retry(self):
        url = "https://files.pythonhosted.org/packages/sample.whl"
        item = dict(url=url, sha256=sha256(b"good").hexdigest())

        def reply(content, location=url, missing=0):
            response = BytesIO(content)
            response.url = location
            response.length = missing
            return response

        with TemporaryDirectory() as tmp, patch("desktop.install.urlopen") as request, patch("desktop.install.sleep"):
            folder = Path(tmp)
            with self.assertRaises(ValueError):
                download(dict(item, url="https://example.org/bad.whl"), folder, None)
            request.assert_not_called()
            request.return_value = reply(b"bad")
            with self.assertRaisesRegex(ValueError, "Checksum"):
                download(item, folder, None)
            self.assertFalse(list(folder.iterdir()))
            request.side_effect = [URLError("offline"), reply(b"broken", missing=1), reply(b"good")]
            self.assertEqual(download(item, folder, None).read_bytes(), b"good")
            with self.assertRaises(FileExistsError):
                download(item, folder, None)
            request.side_effect = [reply(b"good", "http://untrusted.invalid/a")]
            with self.assertRaisesRegex(ValueError, "redirect"):
                download(dict(item, url=url.replace("sample", "other")), folder, None)

    def test_supplemental_notices_are_checked(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            site = root / "site"
            dist = site / "tokenizers-1.dist-info"
            dist.mkdir(parents=True)
            (dist / "METADATA").write_text("Name: tokenizers\nVersion: 1\n")
            self.assertIn("tokenizers", inventory(root, site)["missing_notices"])
            (root / "licences").mkdir()
            (root / "licences/tokenizers.txt").write_text("notice")
            self.assertFalse(inventory(root, site)["missing_notices"])

    def test_browser_sources_match_the_locked_editor(self):
        files = list(inputs())
        self.assertEqual(len({item[0] for item in files}), 50)
        with TemporaryDirectory() as tmp:
            cache = Path(tmp)
            path = cache / files[0][0]
            path.parent.mkdir()
            path.write_bytes(b"corrupt")
            with self.assertRaisesRegex(ValueError, "Unexpected cached"):
                collect(cache, *files[0])
