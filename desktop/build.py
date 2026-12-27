"""Build a relocatable, private Python runtime on the target OS."""
import argparse
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from speech_wheel import desktop_requirements
from audit import inventory, trim_staging

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PYTHON = "3.12.16"
TARGET = {("Darwin", "arm64"): "mac", ("Linux", "x86_64"): "linux",
          ("Windows", "AMD64"): "windows"}.get((platform.system(), platform.machine()))


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def python(root):
    return root / ("python.exe" if TARGET == "windows" else "bin/python3.12")


def packages(root):
    return root / ("Lib/site-packages" if TARGET == "windows" else "lib/python3.12/site-packages")


def copy_runtime(work, root):
    env = dict(os.environ, UV_PYTHON_INSTALL_DIR=str(work / "managed"))
    uv = env.get("UV", "uv")
    run(uv, "python", "install", PYTHON, "--no-bin", env=env)
    source, = (work / "managed").glob(f"cpython-{PYTHON}-*")
    def ignore(folder, names):
        relative = Path(folder).relative_to(source).as_posix()
        if relative == "bin":
            return set(names) - {"python3.12", "python3", "python"}
        if relative == ".":
            return {"include", "Scripts", "share"}
        if relative in ("Lib", "lib/python3.12"):
            return {"site-packages", "ensurepip", "idlelib", "test"}
        return {"__pycache__"}
    shutil.copytree(source, root, symlinks=True, ignore=ignore)
    # A managed Python may include absolute paths in its configuration helpers.
    for config in root.glob("lib/python3.12/config-*"):
        if config.is_dir():
            for link in config.iterdir():
                if link.is_symlink() and not link.resolve().is_relative_to(root):
                    link.unlink()


def install_app(root, report, managed):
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
        run(sys.executable, "-m", "pip", "wheel", "--no-deps", "-w", report, source)
    run(python(managed), "-I", "-X", "utf8", "-m", "pip", "install", "--no-compile", "--no-deps",
        "--target", packages(root), "--no-index", "--find-links", report, "verwrity")


def build(work):
    if TARGET is None:
        raise SystemExit("Use an Apple Silicon Mac, x64 Windows or x86-64 Linux.")
    work.mkdir(parents=True, exist_ok=False)
    root = work / "runtime"
    report = work / "reports"
    report.mkdir()
    copy_runtime(work, root)
    # Run pip from the disposable build interpreter. The shipped copy has no pip.
    managed, = (work / "managed").glob(f"cpython-{PYTHON}-*")
    site = packages(root)
    requirements = desktop_requirements(python(managed), HERE / "locks" / f"{TARGET}.txt", work)
    run(python(managed), "-I", "-X", "utf8", "-m", "pip", "install", "--no-compile", "--require-hashes",
        "--report", report / "dependencies.json", "--target", site, "-r", requirements)
    install_app(root, report, managed)
    trim_staging(site)
    for name in ("license.txt", "THIRD_PARTY_NOTICES.txt", "LICENSING.md"):
        shutil.copy2(ROOT / name, root)
    shutil.copytree(ROOT / "third_party", root / "third_party")
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    (root / "REVISION").write_text(revision+"\n")
    run(python(root), "-I", "-B", "-X", "utf8", HERE / "smoke.py", cwd=work)
    prefix = ["xvfb-run", "-a"] if TARGET == "linux" else []
    run(*prefix, python(root), "-I", "-B", "-X", "utf8", HERE / "launch_check.py", cwd=work, timeout=60)
    result = inventory(root, site)
    (report / "inventory.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(result["bytes"], "bytes installed", result["issues"][:20])
    if result["issues"]:
        raise SystemExit("Runtime audit failed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    build(parser.parse_args().destination.resolve())
