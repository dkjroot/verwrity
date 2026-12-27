"""Run the standalone converter on a disposable copy of a selected ZIP."""

from pathlib import Path
from shutil import copyfileobj
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile
import zlib

from verwrity.project.archive import ARCHIVE_VERSION, import_project, read_manifest


CONVERTER = Path(__file__).resolve().parents[3] / "scripts" / "convert_project.py"


def upgraded_copy(source, expected_version):
    # Neither a filename from the browser nor an archive member becomes an
    # argument or output path. Only the converter knows the old schemas.
    with TemporaryDirectory(prefix="verwrity-upgrade-") as directory:
        original = Path(directory) / "original.zip"
        converted = Path(directory) / "converted.zip"
        with original.open("wb") as target:
            copyfileobj(source, target)
        try:
            with ZipFile(original) as archive:
                version = read_manifest(archive)["archive_version"]
        except (BadZipFile, EOFError, KeyError, RuntimeError, ValueError, zlib.error) as exc:
            raise ValueError("The selected ZIP couldn't be read. Choose the file again.") from exc
        if not 0 < version < ARCHIVE_VERSION or str(version) != expected_version:
            raise ValueError("The project version changed. Choose the file again.")
        result = subprocess.run(
            [sys.executable, "-I", "-B", str(CONVERTER), str(original), str(converted)],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        if result.returncode or not converted.is_file():
            raise ValueError("The upgrade failed. Check the original ZIP and available disk space. Your original is unchanged.")
        histories = {}
        project = import_project(converted, histories=histories)
        return project, histories
