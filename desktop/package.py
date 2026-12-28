"""Assemble internal test installers. This never publishes a release."""
import argparse
import json
import os
import platform
import plistlib
import re
import shutil
import subprocess
import tarfile
from zipfile import ZipFile
from pathlib import Path

from audit import digest, inventory
from licences import validate_links
from build import (ACKNOWLEDGEMENT, HERE, ROOT, TARGET, PYTHON, bundled_notices, check_notices,
                   copy_notices, download_notice, python, run, read_lock, source_info)

def unix_files(work, destination, revision):
    destination.mkdir(parents=True, exist_ok=True)
    lock = read_lock(TARGET)
    source = lock["python"]
    launcher = (HERE / "launch.sh").read_text(encoding="utf-8")
    launcher = launcher.replace("@ACKNOWLEDGEMENT@", ACKNOWLEDGEMENT)
    shutil.copy2(work / "Downloads.txt", destination)
    launcher = launcher.replace("@REVISION@", revision).replace("@URL@", source["url"]).replace("@SHA256@", source["sha256"])
    executable = destination / "Verwrity"
    executable.write_text(launcher, encoding="utf-8")
    executable.chmod(0o755)
    shutil.copy2(work / "setup.pyz", destination)
    copy_notices(destination / "LICENCES", TARGET)


def check_unix(folder, work):
    check_notices(folder / "LICENCES", TARGET)
    executable = folder / "Verwrity"
    run(executable, "--test-setup", work / "runtime", "--acknowledge-downloads", cwd=work)
    # A second start must need neither the publisher servers nor pip.
    run(executable, "--test-setup", work / "runtime", cwd=work,
        env=dict(os.environ, HTTPS_PROXY="http://127.0.0.1:1"))
    test_installed(work / "runtime", work)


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
    unix_files(work, resources, revision)
    run("clang", "-arch", "arm64", "-mmacosx-version-min=14.0", "-O2", "-fobjc-arc",
        "-framework", "Cocoa", HERE / "mac.m", "-o", binary)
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
    copy_notices(image / "LICENCES", TARGET)
    (image / "Applications").symlink_to("/Applications")
    target = work / "Verwrity-Mac-arm64.dmg"
    run("hdiutil", "create", "-volname", "Verwrity", "-srcfolder", image,
        "-fs", "HFS+", "-format", "ULFO", target)
    run("hdiutil", "verify", target)
    mount = work / "mounted"
    run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, target)
    try:
        check_notices(mount / "LICENCES", TARGET)
        run(mount / "Verwrity.app/Contents/MacOS/Verwrity", "--test-review", ACKNOWLEDGEMENT)
        check_unix(mount / "Verwrity.app/Contents/Resources", work)
    finally:
        run("hdiutil", "detach", mount)
    return target


def linux(work, revision):
    # A portable folder needs no AppImage runtime or statically linked FUSE.
    app = work / "Verwrity"
    unix_files(work, app, revision)
    target = work / "Verwrity-Linux-x86_64.tar.gz"
    with tarfile.open(target, "w:gz") as archive:
        archive.add(app, arcname="Verwrity")
    with tarfile.open(target) as archive:
        archive.extractall(work / "extracted", filter="data")
    check_unix(work / "extracted/Verwrity", work)
    return target


def compiler_version(output):
    match = re.search(r"Compiler engine version:\s*Inno Setup (6\.\d+(?:\.\d+)+)\b", output)
    if not match:
        raise RuntimeError(f"Review this Inno Setup version: {output[:500]}")
    return match[1]


def windows(work, revision):
    compiler = Path(os.environ["ProgramFiles(x86)"]) / "Inno Setup 6/ISCC.exe"
    if not compiler.exists():
        compiler = shutil.which("iscc") or "iscc"
    folder = "runtime-" + revision[:12]
    lock = read_lock(TARGET)
    source = lock["python"]
    notice = work / "Downloads.txt"
    copy_notices(work / "LICENCES", TARGET)
    combined = work / "Bundled.txt"
    pages = [name + "\n\n" + path.read_text(encoding="utf-8")
             for name, path in bundled_notices(TARGET).items()]
    combined.write_text("\n\n".join(pages), encoding="utf-8-sig")
    output = subprocess.check_output([compiler, "/O"+str(work), "/DPayload="+str(work / "setup.pyz"),
        "/DLicences="+str(work / "LICENCES"), "/DBundled="+str(combined),
        "/DNotice="+str(notice), "/DAcknowledgement="+ACKNOWLEDGEMENT,
        "/DTransfer="+str(round(lock["download_bytes"] / 1_000_000)),
        "/DPythonURL="+source["url"], "/DPythonHash="+source["sha256"], "/DBuild="+folder, HERE / "setup.iss"],
        errors="replace", text=True)
    # ISCC.exe can have a placeholder ProductVersion. Use the engine that built the file.
    version = compiler_version(output)
    print("Inno Setup", version)
    (work / "inno.json").write_text(json.dumps({"version": version, "compiler_sha256": digest(Path(compiler))}))
    target = work / "Verwrity-Windows-x64-Setup.exe"
    # Never run a silent installation on the developer's desktop.
    if os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted":
        installed = work / "Installed β"
        options = ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/DIR="+str(installed)]
        log = work / "declined.log"
        declined = subprocess.run([target, *options, "/LOG="+str(log)], timeout=45)
        details = log.read_bytes().replace(b"\x00", b"") if log.exists() else b""
        if (not declined.returncode or installed.exists()
                or b"Verwrity setup requires download acknowledgement" not in details):
            raise RuntimeError(f"Unexpected silent setup result ({declined.returncode}): {details[-900:]!r}")
        run(target, *options, "/ACKNOWLEDGEDOWNLOADS=1")
        try:
            check_notices(installed / "LICENCES", TARGET)
            test_installed(installed / folder, work)
            shutil.copytree(installed / folder, work / "runtime")
        finally:
            run(installed / "unins000.exe", "/VERYSILENT", "/NORESTART")
    else:
        raise SystemExit("Run the unattended installation check on a disposable Windows runner.")
    return target


def package(work):
    reports = work / "reports"
    if digest(work / "setup.pyz") != (reports / "setup.sha256").read_text():
        raise SystemExit("Setup archive changed after the build.")
    with ZipFile(work / "setup.pyz") as setup:
        revision = setup.read("REVISION").decode().strip()
        downloads = json.loads(setup.read("downloads.json"))
        source = json.loads(setup.read("SOURCE.json"))
        if source != source_info(revision, source["tag"]):
            raise ValueError("Incorrect source download information.")
        (work / "Downloads.txt").write_text(download_notice(downloads, source), encoding="utf-8")
        if downloads != read_lock(TARGET):
            raise SystemExit("The dependency pins changed since building the installer.")
    if revision != subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip():
        raise SystemExit("Build the setup archive at the current revision.")
    if subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT):
        raise SystemExit("Create installers from a clean checkout.")
    installer = {"linux":linux, "mac":mac, "windows":windows}[TARGET](work, revision)
    root = work / "runtime"
    site = root / ("Lib/site-packages" if TARGET == "windows" else "lib/python3.12/site-packages")
    result = inventory(root, site)
    validate_links(result, site.relative_to(root).as_posix() + "/", lambda name: (root / name).read_bytes())
    (reports / "inventory.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    if result["issues"] or (root / "REVISION").read_text().strip() != revision:
        raise SystemExit(f"Installed runtime audit failed: {result['issues'][:10]}")
    evidence = {"revision": revision, "release_tag": source["tag"], "target": TARGET, "host": platform.platform(), "python": PYTHON,
                "signing": "ad hoc only" if TARGET == "mac" else "unsigned",
                "installed": result["bytes"], "download": installer.stat().st_size,
                "setup_transfer": downloads["download_bytes"],
                "hashes": {installer.name: digest(installer)}}
    if TARGET == "windows":
        inno = json.loads((work / "inno.json").read_text())
        evidence.update(installer_tool=inno["version"], compiler_sha256=inno["compiler_sha256"])
    evidence.update(setup_sha256=digest(work / "setup.pyz"), build_python=platform.python_version(),
                    workflow_run=os.environ.get("GITHUB_RUN_ID"), repository=os.environ.get("GITHUB_REPOSITORY"))
    print(evidence)
    (reports / "candidate.json").write_text(json.dumps(evidence, indent=2), encoding="utf-8")
    (work / "SHA256SUMS").write_text("".join(f"{sha}  {name}\n" for name, sha in evidence["hashes"].items()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    package(parser.parse_args().work.resolve())
