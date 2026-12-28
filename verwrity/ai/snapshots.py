"""Install an explicitly requested, immutable model snapshot."""
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory

from verwrity.ai.model_terms import MANIFEST


class SnapshotError(ValueError):
    pass


def verify(folder, files):
    if folder.is_symlink() or not folder.is_dir():
        raise SnapshotError("The model directory isn't an ordinary folder.")
    for name, record in files.items():
        file = folder / name
        if (file.is_symlink() or not file.is_file() or file.stat().st_size != record["bytes"]):
            raise SnapshotError(f"The model download is incomplete or damaged ({name}).")
        with file.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != record["sha256"]:
                raise SnapshotError(f"The model checksum failed for {name}.")
    for path in folder.iterdir():
        if path.name not in files and path.name != ".cache":
            raise SnapshotError("Unexpected files in the model directory.")


def snapshot(repo, root):
    from huggingface_hub import snapshot_download

    info = MANIFEST[repo]
    revision, files = info["revision"], info["files"]
    root = Path(root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    target = root / revision
    if not target.exists():
        # Never mix old and new weights, or publish an interrupted download.
        with TemporaryDirectory(dir=root, prefix=".verify-") as tmp:
            folder = Path(tmp) / "snapshot"
            snapshot_download(repo, revision=revision, local_dir=str(folder),
                              allow_patterns=list(files), local_files_only=False, token=False)
            verify(folder, files)
            try:
                folder.rename(target)
                return target
            except OSError:
                if not target.exists():
                    raise
    verify(target, files)
    return target
