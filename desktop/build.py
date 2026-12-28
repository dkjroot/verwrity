"""Build a small setup archive. No interpreter or third-party wheel is bundled."""
import argparse
import json
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PYTHON = "3.12.16"
HOSTS = {"mac": ("darwin", "arm64"), "windows": ("win32", "amd64"), "linux": ("linux", "x86_64")}
TARGET = next((name for name, host in HOSTS.items() if host == (sys.platform, platform.machine().lower())), None)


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
    lock["host"] = HOSTS[target]
    return lock


def application(folder):
    with TemporaryDirectory() as tmp:
        source = Path(tmp)
        paths = subprocess.check_output(["git", "ls-files", "-z", "verwrity", "third_party",
                                        "scripts", "pyproject.toml", "license.txt", "THIRD_PARTY_NOTICES.txt"],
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
    with ZipFile(wheel) as archive:
        for name in archive.namelist():
            if not name.startswith(("verwrity/", "scripts/", wheel.name.split("-py3")[0] + ".dist-info/")):
                raise ValueError(f"Unexpected application file {name}")
            if name.endswith((".dll", ".dylib", ".so", ".pyd", ".onnx", ".exe", ".bin", ".whl")):
                raise ValueError(f"Unexpected binary in application {name}")
    return wheel


def build(work):
    if TARGET is None:
        raise SystemExit("Use an Apple Silicon Mac, x64 Windows or x86-64 Linux.")
    work.mkdir(parents=True, exist_ok=False)
    report = work / "reports"
    report.mkdir()
    lock = read_lock(TARGET)
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    wheel = application(report)
    with ZipFile(work / "setup.pyz", "w", compression=ZIP_DEFLATED) as archive:
        archive.write(wheel, wheel.name)
        archive.write(HERE / "install.py", "__main__.py")
        for script in ("audit.py", "speech_wheel.py", "licences.py"):
            archive.write(HERE / script, script)
        archive.writestr("REVISION", revision + "\n")
        archive.writestr("downloads.json", json.dumps(lock, indent=2) + "\n")
        for filename in ("license.txt", "THIRD_PARTY_NOTICES.txt", "LICENSING.md"):
            archive.write(ROOT / filename, "licences/Verwrity/" + filename)
        for directory, prefix in ((HERE / "notices", "licences"), (ROOT / "third_party", "licences/Verwrity/third_party")):
            for path in sorted(directory.rglob("*")):
                if path.is_file() and not path.name.startswith("."):
                    archive.write(path, prefix + "/" + path.relative_to(directory).as_posix())
    print("Setup payload", (work / "setup.pyz").stat().st_size, "bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    build(parser.parse_args().destination.resolve())
