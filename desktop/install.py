"""One-time desktop setup, executed by the verified temporary interpreter."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
from http.client import IncompleteRead
import json
import os
from pathlib import Path
import platform
from queue import Empty, Queue
import shutil
import ssl
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen
from zipfile import ZipFile

if __package__:
    from .audit import trim_staging
    from .licences import index
    from .speech_wheel import rewrite
else:
    from audit import trim_staging
    from licences import index
    from speech_wheel import rewrite


def download(source, folder, context):
    url = source["url"]
    parts = urlsplit(url)
    name = unquote(parts.path.rsplit("/", 1)[-1])
    if (parts.scheme != "https" or parts.netloc not in {"files.pythonhosted.org", "download-r2.pytorch.org"}
            or not name.endswith((".whl", ".tar.gz")) or Path(name).name != name or "\\" in name):
        raise ValueError("Unexpected package location")
    path = folder / name
    with path.open("xb") as output:
        for attempt in range(3):
            digest = hashlib.sha256()
            try:
                with urlopen(url, context=context, timeout=90) as response:
                    final = urlsplit(response.url)
                    if final.scheme != "https" or final.netloc != parts.netloc:
                        raise ValueError("Unexpected download redirect")
                    while data := response.read(1024 * 1024):
                        digest.update(data)
                        output.write(data)
                    if response.length:
                        raise IncompleteRead(b"", response.length)
                break
            except (URLError, TimeoutError, ConnectionError, IncompleteRead) as error:
                if attempt == 2 or (isinstance(error, HTTPError) and error.code not in (408, 429, 500, 502, 503, 504)):
                    raise RuntimeError(f"Could not download {name}. {error}") from error
                output.seek(0)
                output.truncate()
                sleep(2 ** attempt)
    if digest.hexdigest() != source["sha256"]:
        path.unlink()
        raise ValueError(f"Checksum failed for {name}. Please retry with a fresh installer.")
    return path


def copy_python(source, target):
    def ignore(folder, names):
        rel = Path(folder).relative_to(source).as_posix()
        if rel == "bin":
            return set(names) - {"python3.12", "python3", "python"}
        if rel == ".":
            return {"include", "Scripts", "share"}
        if rel in ("Lib", "lib/python3.12"):
            return {"site-packages", "ensurepip", "idlelib", "test"}
        if rel == "lib/python3.12/lib-dynload" and sys.platform.startswith("linux"):
            return {name for name in names if name.startswith("_dbm.")}
        return {"__pycache__"}
    shutil.copytree(source, target, symlinks=True, ignore=ignore)
    for config in target.glob("lib/python3.12/config-*"):
        if config.is_dir():
            for path in config.iterdir():
                if path.is_symlink() and not path.resolve().is_relative_to(target):
                    path.unlink()


def run(args, **kwargs):
    subprocess.run(args, check=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), **kwargs)


def install(payload, destination, progress, report=None):
    from pip._vendor import certifi
    with ZipFile(payload) as package:
        lock = json.loads(package.read("downloads.json"))
        revision = package.read("REVISION").decode().strip()
        if (sys.version_info[:3] != (3, 12, 16) or
                [sys.platform, platform.machine().lower()] != lock["host"]):
            raise RuntimeError("This installer is for a different computer. Check the download.")
        destination.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        with TemporaryDirectory(dir=destination.parent, prefix=".setup-") as tmp:
            work = Path(tmp)
            wheels = work / "packages"
            wheels.mkdir()
            root = work / "runtime"
            progress("Preparing your private copy of Python…")
            copy_python(Path(sys.prefix), root)
            site = root / ("Lib/site-packages" if os.name == "nt" else "lib/python3.12/site-packages")
            package.extract("REVISION", root)
            package.extract("SOURCE.json", root)
            for name in package.namelist():
                if name.startswith("licences/"):
                    package.extract(name, root)
            folder = root / "licences"
            (folder / "downloads.json").write_bytes(package.read("downloads.json"))
            app, = [name for name in package.namelist() if name.endswith(".whl")]
            package.extract(app, wheels)
            # The temporary Python distribution includes pip's CA bundle.
            context = ssl.create_default_context(cafile=certifi.where())
            with ThreadPoolExecutor(5) as workers:
                tasks = {workers.submit(download, item, wheels, context): name
                         for name, item in lock["packages"].items()}
                try:
                    for count, task in enumerate(as_completed(tasks), 1):
                        path = task.result()
                        if tasks[task] == "faster-whisper":
                            original = path.rename(work / path.name)
                            rewrite(original, path)
                        progress(f"Checked {count} of {len(tasks)} packages. Last one was {tasks[task]}.")
                except Exception:
                    for task in tasks:
                        task.cancel()
                    raise
            progress("Installing the checked packages…")
            env = dict(os.environ, PIP_CONFIG_FILE=os.devnull, PIP_NO_INDEX="1")
            command = [sys.executable, "-I", "-B", "-X", "utf8", "-m", "pip", "--isolated",
                       "--disable-pip-version-check", "install", "--no-cache-dir", "--no-index",
                       "--no-compile", "--find-links", str(wheels), "--target", str(site)]
            # The only source archive is bibtexparser. Build it offline with the
            # already verified setuptools wheel. No unpinned build downloads.
            with (work / "install.log").open("wb") as log:
                try:
                    run([*command, *sorted(lock["packages"]), "verwrity"], env=env, cwd=work,
                        stdout=log, stderr=subprocess.STDOUT)
                except subprocess.CalledProcessError:
                    saved = destination.parent / "Verwrity-setup.log"
                    shutil.copyfile(log.name, saved)
                    raise RuntimeError(f"Package installation failed. See {saved}") from None
            trim_staging(site)
            progress("Preparing the citation credits and checking the installation…")
            check = index(root, site, json.loads(package.read("SOURCE.json")))
            if check["missing_notices"]:
                raise RuntimeError(f"Missing licence information for {check['missing_notices']}")
            if check["issues"]:
                raise RuntimeError(f"Runtime checks failed. {check['issues'][0]}")
            if report:
                report.mkdir(exist_ok=True, parents=True)
                (report / "inventory.json").write_text(json.dumps(check, indent=2), encoding="utf-8")
            python = root / ("python.exe" if os.name == "nt" else "bin/python3.12")
            run([python, "-I", "-B", "-c", "import verwrity.desktop, flask, numpy, bibtexparser, PIL, pypdfium2"],
                cwd=work)
            # Publish only a fully prepared runtime. Never remove an older copy.
            if not destination.exists():
                root.rename(destination)
            elif (destination / "REVISION").read_text().strip() != revision:
                raise RuntimeError("The installation folder is already in use.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--unattended", action="store_true")
    args = parser.parse_args()
    payload = Path(sys.argv[0]).resolve()
    if args.unattended:
        install(payload, args.destination, print, args.report)
        return 0
    from tkinter import Tk, messagebox, ttk
    window = Tk()
    window.title("Setting up Verwrity")
    status = ttk.Label(window, text="Downloading speech, OCR and writing tools…", width=55)
    status.pack(pady=16, padx=16)
    bar = ttk.Progressbar(window, mode="indeterminate", length=350)
    bar.pack(padx=16, pady=8)
    bar.start()
    ttk.Label(window, text="This can take a few minutes. You only need to do it once for this version.").pack(padx=16, pady=12)
    messages = Queue()
    result = 1

    def prepare():
        try:
            install(payload, args.destination, messages.put, args.report)
        except Exception as error:
            messages.put(error)
        else:
            messages.put(None)

    def receive():
        nonlocal result
        try:
            while True:
                item = messages.get_nowait()
                if item is None:
                    result = 0
                    window.destroy()
                    return
                if isinstance(item, Exception):
                    messagebox.showerror("Setup stopped", f"{item}\n\nCheck your connection and disk space, then try again.")
                    window.destroy()
                    return
                status.configure(text=item)
        except Empty:
            window.after(150, receive)

    window.protocol("WM_DELETE_WINDOW", lambda: messagebox.showinfo("Setup", "Please wait while Verwrity finishes setting up."))
    Thread(target=prepare).start()
    window.after(100, receive)
    window.mainloop()
    return result


if __name__ == "__main__":
    raise SystemExit(main())
