"""Immutable originals, addressed by content and scoped to the current library user."""
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile
from shutil import disk_usage
import os
import re
import zipfile

from verwrity.domain.study import attachments
from verwrity.project.files import checked_local_directory, is_link_or_junction


def source_path(root, key):
    if not re.fullmatch("[0-9a-f]{64}", key):
        raise ValueError("Invalid source identity.")
    root.mkdir(parents=True, exist_ok=True)
    path = checked_local_directory(root) / key
    if path.is_symlink() or path.exists() and (not path.is_file() or is_link_or_junction(path.lstat())):
        raise ValueError("Invalid source path.")
    return path


def transfer(reader, writer=None):
    digest = sha256()
    size = 0
    while block := reader.read(1024 * 1024):
        if writer:
            writer.write(block)
        digest.update(block)
        size += len(block)
    return digest.hexdigest(), size


def store_original(root, reader, expected=None):
    root.mkdir(parents=True, exist_ok=True)
    root = checked_local_directory(root)
    if expected and expected[1] > disk_usage(root).free:
        raise OSError("Insufficient free space to stage the source.")
    temp = None
    try:
        with NamedTemporaryFile(dir=root, prefix=".incoming-", delete=False) as out:
            temp = Path(out.name)
            key, size = transfer(reader, out)
            if expected and (key, size) != expected:
                raise ValueError("Source does not match its saved fingerprint.")
            out.flush()
            os.fsync(out.fileno())
        target = source_path(root, key)
        if target.exists():
            with target.open("rb") as existing:
                if transfer(existing) == (key, size):
                    return key, size
        temp.replace(target)
        return key, size
    finally:
        if temp:
            temp.unlink(missing_ok=True)


def package_sources(archive, study, root):
    for key, size in attachments(study).items():
        path = source_path(root, key)
        if not path.exists():
            raise ValueError("A paper is missing. Relink it or export without source files.")
        info = zipfile.ZipInfo("sources/" + key)
        info.file_size = size
        with path.open("rb") as src, archive.open(info, "w", force_zip64=True) as dest:
            if transfer(src, dest) != (key, size):
                raise ValueError("A stored paper changed. Relink the original before exporting.")


def unpack_sources(archive, study, mode, root=None):
    declared = attachments(study)
    members = {n for n in archive.namelist() if n.startswith("sources/")}
    expected = {"sources/" + key for key in declared} if mode == "included" else set()
    if members != expected or mode not in ("included", "local", "omitted"):
        raise ValueError("Invalid source inventory.")
    for key, size in declared.items():
        if mode != "included":
            continue
        info = archive.getinfo("sources/" + key)
        if info.file_size != size or info.compress_type != zipfile.ZIP_STORED:
            raise ValueError("Invalid source length or encoding.")
        with archive.open(info) as src:
            if root is not None:
                store_original(root, src, (key, size))
            elif transfer(src) != (key, size):
                raise ValueError("Invalid source data.")
