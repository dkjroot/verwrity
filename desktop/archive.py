"""Prepare and retain private release evidence. No publishing or signing."""
import argparse
import hashlib
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

if __package__:
    from . import advisories, review, sbom
    from .build import ROOT, HOSTS, download_notice, read_lock
    from .audit import digest
else:
    import advisories, review, sbom
    from build import ROOT, HOSTS, download_notice, read_lock
    from audit import digest

INSTALLERS = {"mac": "Verwrity-Mac-arm64.dmg", "linux": "Verwrity-Linux-x86_64.tar.gz",
              "windows": "Verwrity-Windows-x64-Setup.exe"}
REPORTS = ("inventory.json", "candidate.json", "downloads.json")


def revision():
    if subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT):
        raise ValueError("Use a clean checkout of the exact build revision.")
    return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()


def copy(src, dest):
    if src.is_symlink() or not src.is_file():
        raise ValueError(f"Expected a regular file at {src}")
    shutil.copyfile(src, dest)


def notices(target, inventory):
    paths = set(inventory["notices"])
    site = "Lib/site-packages/" if target == "windows" else "lib/python3.12/site-packages/"
    for package in inventory["packages"].values():
        paths.update(site + name.replace("\\", "/") for name in package["notices"])
        if "supplement" in package:
            paths.add(package["supplement"])
    for name in sorted(paths):
        # packaging/licenses/ contains Python code, not licence documents.
        if name.endswith(".py"):
            continue
        path = PurePosixPath(name)
        if (path.is_absolute() or ".." in path.parts or "\\" in name or ":" in name
                or name != path.as_posix() or name in inventory["native"]):
            raise ValueError(f"Invalid notice path {name}")
        yield name, inventory["files"][name]


def check_candidate(folder, target, commit):
    reports = folder / "reports"
    candidate, inventory = review.check_reports(reports, target, commit)
    name = INSTALLERS[target]
    if (candidate["hashes"] != {name: digest(folder / name)}
            or candidate["download"] != (folder / name).stat().st_size):
        raise ValueError(f"Installer mismatch for {target}")
    if review.read(reports / f"Verwrity-{target}.cdx.json") != sbom.inventory_bom(candidate, inventory):
        raise ValueError(f"Bill of materials mismatch for {target}")
    expected = dict(notices(target, inventory))
    with ZipFile(reports / "notices.zip") as z:
        if sorted(z.namelist()) != sorted(expected):
            raise ValueError("Unexpected or missing notice files.")
        for name, info in expected.items():
            if z.getinfo(name).file_size != info["bytes"] or hashlib.sha256(z.read(name)).hexdigest() != info["sha256"]:
                raise ValueError(f"Notice mismatch for {name}")
    return candidate


def prepare(build, out):
    """Run on the native machine before the temporary installation is discarded."""
    commit = revision()
    reports = build / "reports"
    target = review.read(reports / "candidate.json")["target"]
    _, inventory = review.check_reports(reports, target, commit)
    name = INSTALLERS[target]
    out.mkdir(parents=True, exist_ok=False)
    (out / "reports").mkdir()
    copy(build / name, out / name)
    for file in (*REPORTS, f"Verwrity-{target}.cdx.json"):
        copy(reports / file, out / "reports" / file)
    with ZipFile(out / "reports/notices.zip", "x", compression=ZIP_DEFLATED, strict_timestamps=False) as z:
        for path, _ in notices(target, inventory):
            src = build / "runtime" / path
            if src.is_symlink() or not src.resolve().is_relative_to((build / "runtime").resolve()):
                raise ValueError(f"Unexpected notice link {path}")
            z.write(src, path)
    check_candidate(out, target, commit)
    print(f"Checked {target} installer, bill of materials and installed notices.")


def checksums(folder):
    lines = []
    for file in sorted(folder.rglob("*")):
        if file.is_symlink():
            raise ValueError(f"Unexpected link {file}")
        if file.is_file() and file != folder / "SHA256SUMS":
            lines.append(f"{digest(file)}  {file.relative_to(folder).as_posix()}\n")
    return "".join(lines).encode()


def verify(folder, expected):
    index = folder / "SHA256SUMS"
    if index.is_symlink() or digest(index) != expected or index.read_bytes() != checksums(folder):
        raise ValueError("Archive integrity check failed.")
    print(f"Verified {folder.name} with index SHA-256 {expected}")


def collect(store, source, candidates, rehearsal=False):
    if not candidates or (set(candidates) != set(HOSTS) and not rehearsal):
        raise ValueError("Supply all three builds, or use --rehearsal with at least one.")
    commit = revision()
    if not rehearsal and store.resolve().is_relative_to(ROOT):
        raise ValueError("Choose a private archive outside this checkout.")
    parent = store / ("rehearsals" if rehearsal else "candidates")
    dest = parent / commit
    if dest.exists() or dest.is_symlink():
        raise FileExistsError(dest)
    parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=parent) as tmp:
        folder = Path(tmp)
        downloads = folder / "downloads"
        downloads.mkdir()
        evidence = folder / "evidence"
        evidence.mkdir()
        src = downloads / f"Verwrity-{commit[:12]}-source.tar.gz"
        copy(source, src)
        review.verify_source(src, commit)
        for name in ("license.txt", "THIRD_PARTY_NOTICES.txt", "LICENSING.md"):
            copy(ROOT / name, downloads / name)
        builds = {}
        for target, build in candidates.items():
            name = INSTALLERS[target]
            bom = f"Verwrity-{target}.cdx.json"
            reports = evidence / target / "reports"
            reports.mkdir(parents=True)
            for file in (*REPORTS, "notices.zip", bom):
                copy(build / "reports" / file, reports / file)
            copy(build / name, evidence / target / name)
            builds[target] = check_candidate(evidence / target, target, commit)
            (evidence / target / name).rename(downloads / name)
            (reports / bom).rename(downloads / bom)
            (reports / "Downloads.txt").write_text(download_notice(read_lock(target)), encoding="utf-8")
        for sub in ("reviewed", "locks"):
            out = evidence / sub
            out.mkdir()
            for path in (ROOT / "desktop" / sub).iterdir():
                if path.suffix in {".json", ".txt"}:
                    copy(path, out / path.name)
        advisories.verify(evidence / "advisories.json")
        review.save(folder / "provenance.json", {
            "revision": commit, "rehearsal": rehearsal, "created_utc": datetime.now(timezone.utc).isoformat(),
            "builds": builds, "source_sha256": digest(src)})
        (downloads / "SHA256SUMS").write_bytes(checksums(downloads))
        index = folder / "SHA256SUMS"
        index.write_bytes(checksums(folder))
        fingerprint = digest(index)
        verify(folder, fingerprint)
        folder.rename(dest)
    print(f"Private archive {dest}")
    return dest, fingerprint


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    stage = commands.add_parser("prepare")
    stage.add_argument("build", type=Path)
    stage.add_argument("out", type=Path)
    archive = commands.add_parser("collect")
    archive.add_argument("store", type=Path)
    archive.add_argument("--source", type=Path, required=True)
    archive.add_argument("--rehearsal", action="store_true")
    for platform in HOSTS:
        archive.add_argument("--" + platform, type=Path)
    check = commands.add_parser("verify")
    check.add_argument("folder", type=Path)
    check.add_argument("index_sha256")
    args = parser.parse_args()
    if args.command == "prepare":
        prepare(args.build, args.out)
    elif args.command == "collect":
        collect(args.store, args.source, {t: getattr(args, t) for t in HOSTS if getattr(args, t)}, args.rehearsal)
    else:
        verify(args.folder, args.index_sha256)
