"""Assemble the matching source download separately from the installers."""
import argparse
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
from tempfile import TemporaryDirectory
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]


def inputs():
    packages = json.loads((ROOT / "package-lock.json").read_bytes())["packages"]
    for name, item in packages.items():
        if not name or item.get("dev"):
            continue
        url = item["resolved"]
        if not url.startswith("https://registry.npmjs.org/"):
            raise ValueError(url)
        method, value = item["integrity"].split("-", 1)
        if method != "sha512":
            raise ValueError(name)
        yield "npm/" + url.split("/")[-1], url, method, base64.b64decode(value).hex()
    # Some npm archives contain only compiled JS or incomplete editor sources.
    extra = json.loads((ROOT / "desktop/locks/browser-source.json").read_bytes())
    for name, item in extra.items():
        if (packages["node_modules/" + name]["version"] != item["version"]
                or not item["url"].startswith("https://codeload.github.com/")):
            raise ValueError(f"Review the editable sources for {name}")
        yield f"upstream/{name}-{item['version']}.tar.gz", item["url"], "sha256", item["sha256"]


def collect(cache, name, url, algorithm, expected):
    path = cache / name
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        partial = path.with_suffix(".part")
        with urlopen(url, timeout=90) as stream, partial.open("wb") as out:
            shutil.copyfileobj(stream, out)
        if hashlib.new(algorithm, partial.read_bytes()).hexdigest() != expected:
            raise ValueError(f"Unexpected download for {name}")
        partial.replace(path)
    if hashlib.new(algorithm, path.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Unexpected cached file for {name}")
    return path


def runtime_sources(destination):
    """Check selected upstream archives separately. Keep them out of the release."""
    items = json.loads((ROOT / "desktop/locks/runtime-sources.json").read_bytes())
    for name, item in items.items():
        if Path(name).name != name or not item["url"].startswith("https://"):
            raise ValueError(name)
        collect(destination, name, item["url"], "sha256", item["sha256"])
    print(f"Verified {len(items)} upstream source downloads.")


def add_source(archive, name, data, timestamp):
    # Don't include the local account, file permissions or download time from the cache.
    member = tarfile.TarInfo("browser-source/" + name)
    member.size = len(data)
    member.mtime = timestamp
    archive.addfile(member, io.BytesIO(data))


def assemble(destination, cache):
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    if subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT):
        raise SystemExit("Please use a clean checkout.")
    timestamp = int(subprocess.check_output(["git", "show", "-s", "--format=%ct", revision], cwd=ROOT))
    destination.mkdir(parents=True, exist_ok=True)
    target = destination / f"Verwrity-{revision[:12]}-source.tar.gz"
    with TemporaryDirectory() as tmp:
        source = Path(tmp) / "source.tar"
        subprocess.run(["git", "archive", "--prefix=verwrity/", "-o", source, revision], cwd=ROOT, check=True)
        manifest = {"revision": revision, "files": {}}
        with tarfile.open(source, "a") as archive:
            for name, url, algorithm, expected in inputs():
                path = collect(cache, name, url, algorithm, expected)
                if name in manifest["files"]:
                    raise ValueError(f"Duplicate source file {name}")
                manifest["files"][name] = {"url": url, algorithm: expected}
                add_source(archive, name, path.read_bytes(), timestamp)
            index = (json.dumps(manifest, indent=2) + "\n").encode()
            add_source(archive, "manifest.json", index, timestamp)
        with source.open("rb") as incoming, gzip.GzipFile(target, "wb", mtime=timestamp) as out:
            shutil.copyfileobj(incoming, out)
    with target.open("rb") as stream:
        result = hashlib.file_digest(stream, "sha256").hexdigest() + "  " + target.name + "\n"
    target.with_suffix(".gz.sha256").write_text(result, encoding="ascii")
    print(result.strip())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--runtime-sources", action="store_true",
                        help="Only check the separate runtime source cache")
    args = parser.parse_args()
    if args.runtime_sources:
        runtime_sources(args.destination)
    else:
        assemble(args.destination, args.cache or args.destination / "source-cache")
