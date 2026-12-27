"""Assemble internal test installers. This never publishes a release."""
import argparse
import json
import os
import platform
import plistlib
import shutil
import subprocess
from pathlib import Path

from audit import digest
from build import HERE, ROOT, TARGET, PYTHON, python, run

APPIMAGE_RUNTIME = "https://github.com/AppImage/type2-runtime/releases/download/continuous/runtime-x86_64"
RUNTIME_HASH = "617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46"


def test_installed(root, work):
    for script in ("smoke.py", "launch_check.py"):
        prefix = ["xvfb-run", "-a"] if TARGET == "linux" and script == "launch_check.py" else []
        run(*prefix, python(root), "-I", "-B", "-X", "utf8", HERE / script, cwd=work, timeout=180)


def mac(work, revision):
    image = work / "image"
    app = image / "Verwrity.app"
    contents = app / "Contents"
    resources = contents / "Resources"
    binary = contents / "MacOS/Verwrity"
    binary.parent.mkdir(parents=True)
    resources.mkdir()
    run("ditto", work / "runtime", resources / "runtime")
    run("clang", "-arch", "arm64", "-mmacosx-version-min=14.0", "-O2", HERE / "mac.c", "-o", binary)
    icons = work / "Verwrity.iconset"
    icons.mkdir()
    for size in (16, 32, 128, 256):
        for scale in (1, 2):
            name = f"icon_{size}x{size}" + ("@2x" if scale == 2 else "") + ".png"
            run("sips", "-s", "format", "png", "-Z", str(size*scale),
                ROOT / "verwrity/web/static/favicon.ico", "--out", icons / name)
    run("iconutil", "-c", "icns", icons, "-o", resources / "Verwrity.icns")
    (contents / "Info.plist").write_bytes(plistlib.dumps({
        "CFBundleName": "Verwrity", "CFBundleExecutable": "Verwrity", "CFBundleIconFile": "Verwrity",
        "CFBundleIdentifier": "org.verwrity.desktop", "CFBundlePackageType": "APPL",
        "LSMinimumSystemVersion": "14.0", "CFBundleShortVersionString": "0.1.0",
        "CFBundleVersion": "1", "NSHighResolutionCapable": True,
    }))
    run("codesign", "--force", "--sign", "-", app)
    run("codesign", "--verify", "--strict", app)
    (image / "Applications").symlink_to("/Applications")
    target = work / "Verwrity-Mac-arm64.dmg"
    run("hdiutil", "create", "-volname", "Verwrity", "-srcfolder", image,
        "-fs", "HFS+", "-format", "ULFO", target)
    run("hdiutil", "verify", target)
    mount = work / "mounted"
    run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, target)
    try:
        test_installed(mount / "Verwrity.app/Contents/Resources/runtime", work)
    finally:
        run("hdiutil", "detach", mount)
    return target


def linux(work, revision):
    app = work / "Verwrity.AppDir"
    app.mkdir()
    shutil.copytree(work / "runtime", app / "usr", symlinks=True)
    (app / "AppRun").write_text('#!/bin/sh\nexec "$APPDIR/usr/bin/python3.12" -I -B -X utf8 -m verwrity.desktop\n')
    (app / "AppRun").chmod(0o755)
    (app / "Verwrity.desktop").write_text(
        "[Desktop Entry]\nType=Application\nName=Verwrity\nExec=AppRun\nIcon=Verwrity\nCategories=Office;\nTerminal=false\n")
    shutil.copy2(ROOT / "verwrity/web/static/quill.svg", app / "Verwrity.svg")
    (app / ".DirIcon").symlink_to("Verwrity.svg")
    target = work / "Verwrity-Linux-x86_64.AppImage"
    run("curl", "--fail", "-L", "--retry", "3", APPIMAGE_RUNTIME, "-o", target)
    if digest(target) != RUNTIME_HASH:
        raise SystemExit("AppImage runtime has changed. Review the new binary and its licence before updating.")
    run("mksquashfs", app, work / "root.squashfs", "-root-owned", "-noappend", "-no-progress",
        "-comp", "zstd", "-Xcompression-level", "19", "-b", "1M", "-processors", "2")
    with target.open("ab") as output, (work / "root.squashfs").open("rb") as data:
        shutil.copyfileobj(data, output)
    target.chmod(0o755)
    run(target, "--appimage-extract", cwd=work, stdout=subprocess.DEVNULL)
    test_installed(work / "squashfs-root/usr", work)
    return target


def windows(work, revision):
    compiler = Path(os.environ["ProgramFiles(x86)"]) / "Inno Setup 6/ISCC.exe"
    if not compiler.exists():
        compiler = shutil.which("iscc") or "iscc"
    folder = "runtime-" + revision[:12]
    run(compiler, "/Qp", "/O"+str(work), "/DRuntime="+str(work / "runtime"), "/DBuild="+folder, HERE / "setup.iss")
    target = work / "Verwrity-Windows-x64-Setup.exe"
    # Never run a silent installation on the developer's desktop.
    if os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted":
        installed = work / "Installed β"
        run(target, "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/DIR="+str(installed))
        try:
            test_installed(installed / folder, work)
        finally:
            run(installed / "unins000.exe", "/VERYSILENT", "/NORESTART")
    else:
        raise SystemExit("Run the unattended installation check on a disposable Windows runner.")
    return target


def package(work):
    reports = work / "reports"
    inventory = json.loads((reports / "inventory.json").read_text(encoding="utf-8"))
    revision = (work / "runtime/REVISION").read_text().strip()
    if inventory["issues"] or revision != subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip():
        raise SystemExit("Build a clean, audited runtime at the current revision.")
    if subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT):
        raise SystemExit("Create installers from a clean checkout.")
    root = work / "runtime"
    for file, expected in inventory["files"].items():
        path = root / file
        if "link" in expected:
            if str(path.readlink()) != expected["link"]:
                raise SystemExit(f"Changed runtime link {file}")
        elif path.is_symlink() or digest(path) != expected["sha256"]:
            raise SystemExit(f"Changed runtime file {file}")
    if any((f.is_file() or f.is_symlink()) and f.relative_to(root).as_posix() not in inventory["files"]
           for f in root.rglob("*")):
        raise SystemExit("Unexpected files in the staged runtime.")
    installer = {"linux":linux, "mac":mac, "windows":windows}[TARGET](work, revision)
    source = work / f"Verwrity-{revision[:12]}-source.tar.gz"
    run("git", "archive", "--format=tar.gz", "--prefix=verwrity/", "-o", source, revision, cwd=ROOT)
    evidence = {"revision": revision, "target": TARGET, "host": platform.platform(), "python": PYTHON,
                "signing": "ad hoc only" if TARGET == "mac" else "unsigned",
                "installed": inventory["bytes"], "download": installer.stat().st_size,
                "hashes": {file.name: digest(file) for file in (installer, source)}}
    print(evidence)
    (reports / "candidate.json").write_text(json.dumps(evidence, indent=2), encoding="utf-8")
    (work / "SHA256SUMS").write_text("".join(f"{sha}  {name}\n" for name, sha in evidence["hashes"].items()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    package(parser.parse_args().work.resolve())
