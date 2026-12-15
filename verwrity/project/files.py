"""Atomic publication of local project files."""

import os
import stat
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import RLock


# The local server serializes mutation and publication through the same lock.
PROJECT_LOCK = RLock()


def atomic_write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = None
    try:
        with NamedTemporaryFile(dir=path.parent, prefix=".saving-", delete=False) as temporary:
            temporary_path = Path(temporary.name)
            temporary.write(data)
            temporary.flush()
            os.fsync(temporary.fileno())
        temporary_path.replace(path)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def checked_local_directory(path: Path) -> Path:
    if ".." in path.parts or path.drive.startswith(("\\\\", "//")):
        raise ValueError("Choose a local cartridges folder without parent traversal.")
    path = Path(os.path.abspath(path))
    for part in (*reversed(path.parents), path):
        info = part.lstat()
        if (is_link_or_junction(info)
                or not stat.S_ISDIR(info.st_mode)):
            raise ValueError("Choose an existing directory whose path contains no symbolic links or junctions.")
    return path


def is_link_or_junction(info):
    return stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
