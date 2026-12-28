"""Compare release inputs and installed components with the reviewed inventories."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tarfile

if __package__:
    from .audit import digest, references
    from .build import ROOT, HERE, HOSTS, read_lock, source_info
    from .sources import inputs
else:
    from audit import digest, references
    from build import ROOT, HERE, HOSTS, read_lock, source_info
    from sources import inputs

REVIEWED = HERE / "reviewed"


def save(path, obj):
    path.write_text(json.dumps(obj, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def read(path):
    return json.loads(path.read_bytes())


def reviewed_inputs():
    paths = ["package.json", "package-lock.json", "pyproject.toml", "requirements.txt",
             "license.txt", "LICENSING.md", "THIRD_PARTY_NOTICES.txt",
             "verwrity/ai/model_manifest.json", "verwrity/ai/model_terms.py", "verwrity/ai/models.py",
             "desktop/speech_wheel.py", "desktop/reviewed/licences.json"]
    for subdir in ("desktop/locks", "desktop/notices", "third_party", "verwrity/analysis/data",
                   "user-guides/screenshots"):
        paths.extend(p.relative_to(ROOT).as_posix() for p in (ROOT / subdir).rglob("*")
                     if p.is_file() and not p.name.startswith("."))
    paths.extend(p.relative_to(ROOT).as_posix() for p in (ROOT / "verwrity/web/static").rglob("*")
                 if p.is_file() and not p.name.startswith(".")
                 and (p.suffix not in {".js", ".css"} or p.name.endswith(".bundle.js")))
    return {name: digest(ROOT / name) for name in paths}


def compare(expected, actual, label):
    differences = sorted(k for k in expected.keys() | actual.keys() if expected.get(k) != actual.get(k))
    if differences:
        raise ValueError(f"{label} require review: {', '.join(differences[:12])}")


def check_inputs():
    compare(read(REVIEWED / "inputs.json"), reviewed_inputs(), "Dependency inputs")
    names = {key for t in HOSTS for key in read_lock(t)["packages"]}
    if names != set(read(REVIEWED / "licences.json")):
        raise ValueError("Review the package licence list.")
    list(inputs())  # Validate the npm and supplementary source pins.


def snapshot(target, inventory):
    if inventory["issues"] or inventory["missing_notices"]:
        raise ValueError(f"Installation issues: {inventory['issues'][:5]} {inventory['missing_notices']}")
    files = inventory["files"]
    site = "Lib/site-packages/" if target == "windows" else "lib/python3.12/site-packages/"
    packages = inventory["packages"]
    if set(packages) != set(read_lock(target)["packages"]) | {"verwrity"}:
        raise ValueError("Installed package set differs from the dependency lock.")
    result = {}
    for name, item in packages.items():
        refs = references(item, site)
        if not refs:
            raise ValueError(f"No notice for {name}")
        evidence = {path: files[path]["sha256"] for path in refs}
        result["package/" + name] = [item["version"], item["license"],
            hashlib.sha256(json.dumps(evidence, sort_keys=True).encode()).hexdigest()]
    for path in inventory["native"]:
        result["native/" + path] = files[path]["sha256"]
    for path in inventory["notices"]:
        if path not in {"licences/index.html", "licences/Citations.html"}:
            result["notice/" + path] = files[path]["sha256"]
    for path in ("licences/index.html", "licences/Citations.html", "licences/Verwrity/license.txt"):
        if not files.get(path, {}).get("bytes"):
            raise ValueError(f"Missing {path}")
    return result


def check_reports(reports, target, revision):
    check_inputs()
    candidate = read(reports / "candidate.json")
    if candidate["revision"] != revision or candidate["target"] != target:
        raise ValueError("Build revision or target mismatch.")
    if read(reports / "downloads.json") != read_lock(target):
        raise ValueError("Unreviewed download list.")
    inventory = read(reports / "inventory.json")
    compare(read(REVIEWED / f"{target}.json"), snapshot(target, inventory), target + " components")
    if inventory["files"]["REVISION"]["sha256"] != hashlib.sha256((revision + "\n").encode()).hexdigest():
        raise ValueError("Installed revision mismatch.")
    source = source_info(revision, candidate["release_tag"])
    expected = (json.dumps(source, sort_keys=True) + "\n").encode()
    if inventory["files"]["SOURCE.json"]["sha256"] != hashlib.sha256(expected).hexdigest():
        raise ValueError("Source download information does not match the installer.")
    return candidate, inventory


def verify_source(path, revision):
    # Check all Git files and every external archive, rather than just the name.
    expected = subprocess.check_output(["git", "ls-tree", "-rz", revision], cwd=ROOT)
    git_files = {}
    for line in expected.split(b"\0"):
        if line:
            meta, name = line.split(b"\t", 1)
            git_files["verwrity/" + name.decode()] = meta.split()[-1].decode()
    extra = {"browser-source/" + name: (url, algo, value) for name, url, algo, value in inputs()}
    index = "browser-source/manifest.json"
    with tarfile.open(path, "r:gz") as archive:
        members = [m for m in archive if not m.isdir()]
        if (len(members) != len(git_files) + len(extra) + 1 or
                {m.name for m in members} != set(git_files) | set(extra) | {index}):
            raise ValueError("Unexpected source archive contents.")
        for member in members:
            if not member.isfile():
                raise ValueError("Unexpected link in source archive.")
            data = archive.extractfile(member).read()
            name = member.name
            if name == index:
                manifest = json.loads(data)
                if manifest != {"revision": revision, "files": {
                        key.removeprefix("browser-source/"): {"url": url, algo: sha}
                        for key, (url, algo, sha) in extra.items()}}:
                    raise ValueError("Incorrect source manifest.")
            elif name in git_files:
                blob = b"blob %d\0" % len(data) + data
                if hashlib.sha1(blob, usedforsecurity=False).hexdigest() != git_files[name]:
                    raise ValueError(f"Source mismatch for {name}")
            else:
                _, method, expected_hash = extra[name]
                if hashlib.new(method, data).hexdigest() != expected_hash:
                    raise ValueError(f"Source mismatch for {name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reports", type=Path)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--proposal", type=Path, help="Write a comparison outside the reviewed baselines.")
    args = parser.parse_args()
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    if args.proposal:
        if args.proposal.resolve().is_relative_to(REVIEWED.resolve()):
            parser.error("Compare proposals separately before accepting changes.")
        args.proposal.mkdir(parents=True, exist_ok=True)
        save(args.proposal / "inputs.json", reviewed_inputs())
        if args.reports:
            target = read(args.reports / "candidate.json")["target"]
            if target not in HOSTS:
                parser.error("Unknown target")
            save(args.proposal / f"{target}.json", snapshot(target, read(args.reports / "inventory.json")))
    else:
        check_inputs()
        if args.reports:
            check_reports(args.reports, read(args.reports / "candidate.json")["target"], revision)
        if args.source:
            verify_source(args.source, revision)
        print("Dependency review checks passed.")
