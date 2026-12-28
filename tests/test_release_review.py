from copy import deepcopy
from pathlib import Path
import tarfile
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from desktop import advisories, review, sources


class ReviewTest(TestCase):
    def test_inputs_are_reviewed_and_unknown_changes_fail(self):
        review.check_inputs()
        updated = review.reviewed_inputs()
        for asset in ("verwrity/web/static/writing-desk.webp", "verwrity/web/static/quill.svg",
                      "user-guides/screenshots/01-writing-workspace.png"):
            self.assertIn(asset, updated)
        updated["desktop/locks/linux.json"] = "unreviewed"
        with patch.object(review, "reviewed_inputs", return_value=updated), self.assertRaisesRegex(ValueError, "linux.json"):
            review.check_inputs()

    def test_native_and_notice_changes_block_a_candidate(self):
        info = {"version": "1", "license": "MIT", "notices": ["NOTICE"]}
        data = {"packages": {"verwrity": info}, "issues": [], "missing_notices": [],
                "notices": ["licences/Verwrity/license.txt"], "native": ["bin/python"],
                "files": {key: {"sha256": "reviewed", "bytes": 123} for key in (
                    "licences/Verwrity/license.txt", "licences/index.html", "licences/Citations.html",
                    "lib/python3.12/site-packages/NOTICE", "bin/python")}}
        with patch.object(review, "read_lock", return_value={"packages": {}}):
            baseline = review.snapshot("linux", data)
            for field in ("native", "licence", "missing", "notice", "issue"):
                changed = deepcopy(data)
                if field == "native":
                    changed["native"].append("extra")
                    changed["files"]["extra"] = {"sha256": "new"}
                if field == "licence":
                    changed["packages"]["verwrity"]["license"] = "changed"
                if field == "missing":
                    changed["packages"]["verwrity"]["notices"] = []
                if field == "notice":
                    changed["files"]["lib/python3.12/site-packages/NOTICE"]["sha256"] = "changed"
                if field == "issue":
                    changed["issues"] = ["unexpected media"]
                with self.subTest(field=field), self.assertRaises(ValueError):
                    review.compare(baseline, review.snapshot("linux", changed), "inventory")

    def test_scan_incomplete_unreviewed_and_serious_findings_block(self):
        inputs = [("PyPI", "example", "1")]
        def api(route, body=None):
            if body:
                return {"results": [{"vulns": [{"id": "EX-1"}]}]}
            return {"id": "EX-1", "modified": "today", "database_specific": {"severity": "LOW"}}
        scan = advisories.scan(inputs, api)
        with self.assertRaises(ValueError):
            advisories.check(scan, {})
        key, record = next(iter(scan["findings"].items()))
        decisions = {key: dict(record, reason="reviewed")}
        advisories.check(scan, decisions)
        record["modified"] = "later"
        with self.assertRaises(ValueError):
            advisories.check(scan, decisions)
        for severity in ("HIGH", "CRITICAL"):
            record["severity"] = severity
            with self.assertRaises(ValueError):
                advisories.check(scan, {key: dict(record, reason="reviewed")})
        with self.assertRaises(ValueError):
            advisories.scan(inputs, lambda *_: {"results": []})
        with self.assertRaises(ValueError):
            advisories.scan(inputs, lambda *_: {"results": [{"next_page_token": "more"}]})

    def test_browser_archives_omit_local_identity_and_use_commit_time(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "sources.tar"
            with tarfile.open(path, "w") as archive:
                sources.add_source(archive, "npm/example.tgz", b"test", 123456)
            with tarfile.open(path) as archive:
                item, = archive.getmembers()
                self.assertEqual((item.uid, item.gid, item.uname, item.gname), (0, 0, "", ""))
                self.assertEqual(item.mtime, 123456)
                self.assertEqual(archive.extractfile(item).read(), b"test")

    def test_missing_source_is_not_accepted(self):
        with TemporaryDirectory() as tmp, self.assertRaises(FileNotFoundError):
            review.verify_source(Path(tmp) / "missing.tar.gz", "HEAD")
