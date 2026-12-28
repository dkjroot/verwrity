"""Build a small setup archive. No interpreter or third-party wheel is bundled."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PYTHON = "3.12.16"
HOSTS = {"mac": ("darwin", "arm64"), "windows": ("win32", "amd64"), "linux": ("linux", "x86_64")}
TARGET = next((name for name, host in HOSTS.items() if host == (sys.platform, platform.machine().lower())), None)
ACKNOWLEDGEMENT = "I understand that these downloads have their own licence terms."


def source_info(revision, tag=""):
    if not re.fullmatch("[0-9a-f]{40}", revision):
        raise ValueError("Expected a full Git revision.")
    if tag and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]*", tag):
        raise ValueError("Use a simple GitHub release tag, for example v0.1.0-beta.1")
    project = "https://github.com/dkjroot/verwrity"
    name = f"Verwrity-{revision[:12]}-source.tar.gz"
    return {"revision": revision, "tag": tag, "filename": name,
            "tree": f"{project}/tree/{revision}",
            "url": f"{project}/releases/download/{tag}/{name}" if tag else f"{project}/releases"}


def download_notice(lock, source):
    """Plain text for the native setup dialogs, available before Python is downloaded."""
    size = round(lock["download_bytes"] / 1_000_000)
    lines = [
        f"Verwrity will download and install Python and the libraries below (about {size} MB).",
        "The publishers' own licence terms apply.", "",
        "Verwrity is free software under the GNU GPL version 3 only. It comes without warranty.",
        "Copyright Dave (dkjroot) and contributors. You can copy, change and share it under the GPL.",
        "The source including the browser libraries is in " + source["filename"],
        source["url"],
    ]
    if not source["tag"]:
        lines.append("For a private test, look for the source and reports alongside the installer in GitHub Actions.")
    lines.extend(["", "Allow a few GB of free space for setup. You can work offline afterwards. "
                  "AI models are separate downloads.", ""])
    system = lock["host"][0]
    location = {"win32": "Choose Read licences below to see the bundled notices.",
                "darwin": "The LICENCES folder on the disk image contains the bundled notices.",
                "linux": "The LICENCES folder beside the launcher contains the bundled notices."}
    lines.extend([location[system], ""])
    if system in ("win32", "linux"):
        extra = " and Microsoft Visual C++ runtime files" if system == "win32" else ""
        lines.extend([f"Some packages include Intel maths libraries{extra}.", ""])
    lines.extend([f"Python {PYTHON} from Astral", "https://docs.python.org/3.12/license.html",
                  "", "Libraries and their project pages"])
    for name, item in sorted(lock["packages"].items()):
        url = urlsplit(item["url"])
        filename = unquote(url.path.split("/")[-1])
        package, version, *_ = filename.removesuffix(".tar.gz").split("-")
        if package.lower().replace("_", "-") != name or not re.fullmatch(r"[0-9][\w.+]*", version):
            raise ValueError(f"Check the download listing for {name}")
        if url.hostname == "download-r2.pytorch.org":
            repo = {"torch": "pytorch", "torchvision": "vision"}[name]
            page = f"https://github.com/pytorch/{repo}"
        elif url.hostname == "files.pythonhosted.org":
            page = f"https://pypi.org/project/{name}/{version}/"
        else:
            raise ValueError(f"Unknown publisher for {name}")
        lines.append(f"{name} {version}    {page}")
    return "\n".join(lines) + "\n"


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def python(root):
    return root / ("python.exe" if TARGET == "windows" else "bin/python3.12")


def read_lock(target):
    path = HERE / "locks" / f"{target}.json"
    lock = json.loads(path.read_text())
    specs = path.with_suffix(".txt").read_text().replace("\\\n", "").splitlines()
    pins = {}
    for spec in specs:
        name = re.split("==| @ ", spec)[0].lower().replace("_", "-")
        pins[name] = re.findall(r"sha256:([0-9a-f]{64})", spec)
    if pins.keys() != lock["packages"].keys() or any(
            item["sha256"] not in pins[key] for key, item in lock["packages"].items()):
        raise ValueError("The exact package downloads no longer match the resolved dependencies.")
    runtime = lock["python"]
    if (not runtime["url"].startswith("https://github.com/astral-sh/python-build-standalone/releases/download/")
            or f"/cpython-{PYTHON}%" not in runtime["url"]
            or not re.fullmatch("[0-9a-f]{64}", runtime["sha256"])):
        raise ValueError("Check the pinned standalone Python archive.")
    lock["host"] = list(HOSTS[target])
    return lock


def bundled_notices(target):
    docs = {name: ROOT / name for name in ("license.txt", "LICENSING.md", "THIRD_PARTY_NOTICES.txt")}
    docs.update({p.relative_to(ROOT).as_posix(): p for p in (ROOT / "third_party").glob("*.txt")})
    for name in ("SCOWL_LICENSE.txt", "WordNet_license.txt", "SPELLING_SOURCE.txt", "THESAURUS_SOURCE.txt"):
        docs[name] = ROOT / "verwrity/analysis/data" / name
    if target == "windows":
        docs["InnoSetup.txt"] = HERE / "notices/terms/InnoSetup.txt"
    return docs


def copy_notices(folder, target):
    for name, original in bundled_notices(target).items():
        dest = folder / name
        dest.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(original, dest)


def check_notices(folder, target):
    for name, original in bundled_notices(target).items():
        installed = folder / name
        if installed.is_symlink() or not installed.is_file() or installed.read_bytes() != original.read_bytes():
            raise ValueError(f"Missing or altered installer notice {name}")


def application(folder):
    with TemporaryDirectory() as tmp:
        source = Path(tmp)
        paths = subprocess.check_output(["git", "ls-files", "-z", "verwrity", "third_party",
                                        "scripts", "pyproject.toml", "license.txt", "LICENSING.md", "THIRD_PARTY_NOTICES.txt"],
                                       cwd=ROOT).decode().split("\0")
        for name in filter(None, paths):
            if name.startswith("scripts/") and name not in (
                    "scripts/__init__.py", "scripts/start.py", "scripts/convert_project.py"):
                continue
            dest = source / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, dest)
        run(sys.executable, "-m", "pip", "wheel", "--no-deps", "-w", folder, source)
    wheel, = folder.glob("verwrity-*.whl")
    check_application(wheel)
    return wheel


def check_application(wheel):
    with ZipFile(wheel) as archive:
        for name in archive.namelist():
            if (".." in name.split("/") or "\\" in name or
                    not name.startswith(("verwrity/", "scripts/", wheel.name.split("-py3")[0] + ".dist-info/"))):
                raise ValueError(f"Unexpected application file {name}")
            if re.search(r"\.(?:dll|dylib|so(?:\.\d+)*|pyd|onnx|exe|bin|whl|pt|gguf|safetensors)$", name, re.I):
                raise ValueError(f"Unexpected binary in application {name}")


def build(work):
    if TARGET is None:
        raise SystemExit("Use an Apple Silicon Mac, x64 Windows or x86-64 Linux.")
    work.mkdir(parents=True, exist_ok=False)
    report = work / "reports"
    report.mkdir()
    lock = read_lock(TARGET)
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    source = source_info(revision, os.environ.get("VERWRITY_RELEASE_TAG", ""))
    wheel = application(report)
    with ZipFile(work / "setup.pyz", "w", compression=ZIP_DEFLATED) as archive:
        archive.write(wheel, wheel.name)
        archive.write(HERE / "install.py", "__main__.py")
        for script in ("audit.py", "speech_wheel.py", "licences.py"):
            archive.write(HERE / script, script)
        archive.writestr("REVISION", revision + "\n")
        archive.writestr("SOURCE.json", json.dumps(source, sort_keys=True) + "\n")
        archive.writestr("downloads.json", json.dumps(lock, indent=2) + "\n")
        archive.write(HERE / "locks/runtime-sources.json", "licences/runtime-sources.json")
        for filename in ("license.txt", "THIRD_PARTY_NOTICES.txt", "LICENSING.md"):
            archive.write(ROOT / filename, "licences/Verwrity/" + filename)
        for directory, prefix in (("desktop/notices", "licences"), ("third_party", "licences/Verwrity/third_party")):
            names = subprocess.check_output(["git", "ls-files", "-z", directory], cwd=ROOT).decode()
            for name in filter(None, names.split("\0")):
                archive.write(ROOT / name, prefix + "/" + Path(name).relative_to(directory).as_posix())
    (report / "downloads.json").write_text(json.dumps(lock, indent=2), encoding="utf-8")
    (report / "setup.sha256").write_text(hashlib.sha256((work / "setup.pyz").read_bytes()).hexdigest())
    print("Setup payload", (work / "setup.pyz").stat().st_size, "bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    build(parser.parse_args().destination.resolve())
