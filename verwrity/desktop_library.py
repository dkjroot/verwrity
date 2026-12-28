"""Per-user locations and first-run import. Source installations keep their own paths."""
from datetime import datetime
import hashlib
import os
from pathlib import Path
import shutil
import stat
import sys
from tempfile import TemporaryDirectory

from scripts.convert_project import ARCHIVE_VERSION, scan_library, upgrade_library
from verwrity.project.files import atomic_write, is_link_or_junction


def data_home():
    if sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support"
    elif sys.platform == "win32":
        base = Path(os.environ["LOCALAPPDATA"])
    else:
        base = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share")
    if not base.is_absolute():
        raise ValueError("The application data folder must have an absolute path.")
    return base / "Verwrity"


def _digest(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").digest()


def _library_entry(name):
    return name.endswith(".verwrity.zip") or name in {
        "drafts", "writing-history", ".study-files", "fingal_voices",
        "spelling_dictionary.json", "text_analyses.json"}


def find_library(selected):
    """Look only in the chosen folder and known Verwrity subfolders."""
    selected = Path(selected).resolve(strict=True)
    for parts in (("user_files", "local-user"), ("library", "local-user"), ("local-user",), ()):
        folder = selected
        for name in parts:
            folder /= name
            if not folder.is_dir() or is_link_or_junction(folder.lstat()):
                break
        else:
            # A folder called "drafts" in Documents may have nothing to do with Verwrity.
            if any(path.name.endswith(".verwrity.zip") or
                   (folder.name == "local-user" and _library_entry(path.name)) for path in folder.iterdir()):
                return folder
    raise ValueError("I couldn't find a Verwrity library there. Choose the folder you used to "
                     "run Verwrity from, or the folder where it saved your projects.")


def _manifest(folder):
    result = {}
    def visit(directory):
        for path in directory.iterdir():
            name = path.relative_to(folder)
            if directory == folder and not _library_entry(path.name):
                continue
            info = path.lstat()
            if is_link_or_junction(info):
                raise ValueError(f"Can't copy a link or junction ({name}).")
            if stat.S_ISDIR(info.st_mode):
                visit(path)
            elif stat.S_ISREG(info.st_mode):
                result[name] = (info.st_size, _digest(path))
            else:
                raise ValueError(f"Unexpected library entry ({name}).")
    visit(folder)
    return result


def copy_library(source, destination):
    """Verify both sides before publishing a new library on the destination volume."""
    if destination.exists() or destination.is_symlink():
        raise FileExistsError("The new library already exists.")
    source = source.resolve(strict=True)
    if destination.resolve().is_relative_to(source):
        raise ValueError("Choose a library outside the desktop data folder.")
    original = _manifest(source)
    if not original:
        raise ValueError("This library is empty. Choose another folder or start a new library.")
    destination.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if shutil.disk_usage(destination.parent).free < sum(size for size, _ in original.values()):
        raise OSError("There isn't enough room to copy this library.")
    with TemporaryDirectory(dir=destination.parent) as stage:
        staging = Path(stage) / "local-user"
        for name in original:
            target = staging / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source / name, target)
        if _manifest(staging) != original or _manifest(source) != original:
            raise ValueError("The library changed during copying. Close the other copy of Verwrity and try again.")
        if destination.exists():
            raise FileExistsError("A library appeared during copying. Nothing was replaced.")
        staging.rename(destination)


def prepare(home, dialogs, first_run):
    library = home / "library" / "local-user"
    marker = home / "library-created"
    if library.is_symlink() or library.parent.is_symlink():
        raise ValueError("The library path has changed. Check your folders before starting.")
    if not library.is_dir():
        if marker.exists():
            raise ValueError(f"Your library is unavailable. Restore it before restarting.\n{library}")
        if not first_run(library):
            return False
    if not marker.exists():
        atomic_write(marker, b"1\n")
    pending, skipped = scan_library(library)
    if skipped:
        dialogs.showwarning("Some files couldn't be opened",
                            "\n".join(f"{name} ({reason})" for name, reason in skipped[:10]))
    if pending:
        count = sum(len(name.parts) == 1 for name in pending)
        backup = home / ("backup-before-v%d-" % ARCHIVE_VERSION + datetime.now().strftime("%Y%m%d-%H%M%S-%f"))
        answer = dialogs.askyesnocancel("Upgrade older projects",
            f"{count} saved projects and {len(pending)-count} recovery copies need upgrading.\n\n"
            f"Back up the originals to\n{backup}\nand upgrade now?\n\n"
            "No leaves these files alone. You can still open an upgraded copy later. Cancel quits.")
        if answer is None:
            return False
        if answer:
            upgrade_library(library, backup, pending)
    return True
