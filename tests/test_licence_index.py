from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from desktop.audit import inventory
from desktop.build import source_info, download_notice, read_lock
from desktop.licences import write_index, validate_links


class LicenceIndexTests(TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory()))
        self.site = self.root / "site"
        self.folder = self.root / "licences"
        self.folder.mkdir()
        for path in ("Verwrity/license.txt", "Verwrity/THIRD_PARTY_NOTICES.txt",
                     "downloads.json", "Changes.txt", "Citations.html", "runtime-sources.json"):
            file = self.folder / path
            file.parent.mkdir(exist_ok=True)
            file.write_text("{}")
        (self.root / "LICENSE.txt").write_text("Python")
        for name in ("example", "other"):
            info = self.site / (name + "-1.dist-info")
            info.mkdir(parents=True)
            (info / "METADATA").write_text(f"Name: {name}\nVersion: 1\n")
            paths = ["licenses/pdfium.txt", "licenses/AUTHORS", "licenses/nested/third party.ijg",
                     "PATENTS", "sboms/info.cdx.json", "licenses/_spdx.py"]
            for path in paths:
                (info / path).parent.mkdir(exist_ok=True, parents=True)
                (info / path).write_text("test")
            (info / "RECORD").write_text("".join(f"{info.name}/{path},,\n" for path in paths))
        self.report = inventory(self.root, self.site)
        write_index(self.folder, self.report, "site/", source_info("a"*40))
        self.html = (self.folder / "index.html").read_text(encoding="utf-8")

    def check(self, html):
        validate_links(self.report, "site/", lambda path: html.encode() if path.endswith("index.html")
                       else (self.root / path).read_bytes())

    def test_matching_source_for_private_and_public_builds(self):
        self.assertIn("Verwrity-aaaaaaaaaaaa-source.tar.gz", self.html)
        self.assertIn("private test", self.html)
        self.assertIn("Copyright Dave", self.html)
        self.assertNotIn("/releases/download/", self.html)
        source = source_info("a"*40, "v1-beta")
        self.assertTrue(source["url"].endswith("/releases/download/v1-beta/Verwrity-aaaaaaaaaaaa-source.tar.gz"))
        write_index(self.folder, self.report, "site/", source)
        for text in ((self.folder / "index.html").read_text(encoding="utf-8"),
                     download_notice(read_lock("linux"), source)):
            self.assertIn(source["url"], text)
            self.assertIn("without warranty", text)
            self.assertNotIn("private test", text)
        with self.assertRaises(ValueError):
            source_info("a"*40, "../wrong")

    def test_full_notice_trees_and_sboms(self):
        self.check(self.html)
        for path in ("AUTHORS", "PATENTS", "pdfium.txt", "third%20party.ijg", "sboms/info.cdx.json", "../LICENSE.txt"):
            self.assertIn(path, self.html)
        self.assertNotIn("_spdx.py", self.html)
        self.assertNotIn("sboms/info.cdx.json", " ".join(self.report["packages"]["example"]["notices"]))

    def test_missing_or_misattributed_links_stop_the_build(self):
        for old, new in (("pdfium.txt", "missing.txt"), ("../LICENSE.txt", "../site"),
                         ("data-package=\"example\"", "class=\"no-links\""),
                         ("Changes.txt", "wrong.txt")):
            with self.subTest(old=old), self.assertRaises(ValueError):
                self.check(self.html.replace(old, new))
        swapped = self.html.replace("example-1.", "swap-1.").replace("other-1.", "example-1.").replace("swap-1.", "other-1.")
        with self.assertRaisesRegex(ValueError, "Incorrect links"):
            self.check(swapped)

    def test_a_bill_of_materials_alone_is_not_a_licence(self):
        self.report["packages"]["example"]["notices"] = []
        with self.assertRaisesRegex(ValueError, "No licence"):
            write_index(self.folder, self.report, "site/", source_info("a"*40))

    def test_missing_style_or_broken_citation_link_stops_the_build(self):
        file = "site/citeproc_styles/styles/test.csl"
        self.report["files"][file] = {"bytes": 5}
        with self.assertRaisesRegex(ValueError, "Citation credits"):
            self.check(self.html)
        (self.folder / "Citations.html").write_text('<a href="../missing.csl">missing</a>')
        with self.assertRaisesRegex(ValueError, "Broken link"):
            self.check(self.html)
