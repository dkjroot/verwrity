"""Query OSV for pinned setup packages and npm inputs. A failed scan is not a pass."""
from datetime import datetime, timezone
import json
from pathlib import Path
import re
from urllib.parse import unquote
from urllib.request import Request, urlopen

if __package__:
    from .build import ROOT, HOSTS, read_lock
else:
    from build import ROOT, HOSTS, read_lock


def packages():
    versions = set()
    for target in HOSTS:
        for name, item in read_lock(target)["packages"].items():
            # OSV indexes torch+cpu under the public upstream version.
            filename = unquote(item["url"].rsplit("/", 1)[-1])
            version = filename.removesuffix(".tar.gz").split("-")[1].split("+")[0]
            versions.add(("PyPI", name, version))
    for path, item in json.loads((ROOT / "package-lock.json").read_bytes())["packages"].items():
        if path:
            versions.add(("npm", path.split("node_modules/")[-1], item["version"]))
    return sorted(versions)


def api(endpoint, body=None):
    request = Request("https://api.osv.dev/v1/" + endpoint,
                      data=json.dumps(body).encode() if body else None,
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=45) as response:
        return json.load(response)


def scan(items, request=api):
    findings = {}
    for start in range(0, len(items), 50):
        batch = items[start:start+50]
        queries = [{"package": {"ecosystem": e, "name": n}, "version": v} for e, n, v in batch]
        results = request("querybatch", {"queries": queries})["results"]
        for item, row in zip(batch, results, strict=True):
            if "error" in row or row.get("next_page_token"):
                raise ValueError(f"Incomplete advisory scan for {item}")
            for ref in row.get("vulns", []):
                key = ref["id"]
                if not re.fullmatch(r"[\w.-]+", key):
                    raise ValueError("Unexpected OSV identifier")
                record = request("vulns/" + key)
                if record.get("id") != key or record.get("withdrawn"):
                    raise ValueError(f"Recheck OSV result {key}")
                findings["/".join((*item, key))] = {
                    "modified": record["modified"],
                    "severity": record.get("database_specific", {}).get("severity") or "UNKNOWN",
                    "aliases": record.get("aliases", []),
                    "url": "https://osv.dev/vulnerability/" + key,
                }
    return {"checked_utc": datetime.now(timezone.utc).isoformat(), "packages": items, "findings": findings}


def check(report, decisions):
    blocked = []
    for key, finding in report["findings"].items():
        review = decisions.get(key, {})
        if (finding["severity"] not in {"LOW", "MODERATE", "UNKNOWN"}
                or review.get("severity") != finding["severity"]
                or review.get("modified") != finding["modified"] or not review.get("reason")):
            blocked.append(key)
    if blocked:
        raise ValueError("Advisory review required: " + ", ".join(blocked))


def verify(output):
    decisions = json.loads((ROOT / "desktop/reviewed/advisories.json").read_bytes())
    report = scan(packages())
    report["decisions"] = decisions
    output.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    check(report, decisions)
    print(f"Checked {len(report['packages'])} package versions. {len(report['findings'])} reviewed advisory records.")


if __name__ == "__main__":
    import sys
    verify(Path(sys.argv[1]))
