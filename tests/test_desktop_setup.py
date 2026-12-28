from hashlib import sha256
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from urllib.error import URLError
from urllib.parse import urlsplit
from zipfile import ZipFile

from desktop.audit import inventory
from desktop.build import check_application, read_lock
from desktop.install import download
from desktop.sources import collect, inputs


class SetupTests(TestCase):
    def test_downloads_match_all_three_resolutions(self):
        for target in ("mac", "windows", "linux"):
            lock = read_lock(target)
            self.assertIn("torch", lock["packages"])
            self.assertFalse({"av", "soundfile", "imageio-ffmpeg"} & lock["packages"].keys())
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
