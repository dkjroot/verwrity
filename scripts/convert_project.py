"""Convert an older Verwrity ZIP to a new file, or back up and upgrade a library.

Keep format upgrades here. When the format changes, add a step keyed by
the previous version, then test the full chain with an older fixture.
"""
import argparse
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
from uuid import uuid4
from zipfile import BadZipFile, ZipFile
import zlib

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from verwrity.domain.fingal_studio import FingalStudio
from verwrity.project.archive import ARCHIVE_VERSION, import_project, read_manifest, write_project
from verwrity.project.files import atomic_write
from verwrity.project.writing_history import documents, validate, validate_activity


def to_v12(manifest, files):
    """Supply missing members only when the old format allowed their absence."""
    version = manifest["archive_version"]
    for since, name, default in (
        (6, "project_features.json", b"{}"),
        (9, "scene_changes.json", b"[]"),
        (10, "project_words.json", b"[]"),
    ):
        if version < since:
            files.setdefault(name, default)
    if "scenes.json" not in files:
        text = files["manuscript.txt"].decode("utf-8")
        scenes = [{"id": str(uuid4()), "title": "Imported manuscript", "text": text}] if text else []
        files["scenes.json"] = json.dumps(scenes).encode()
    files.setdefault("storyboard.json", b"{}")
    files.setdefault("wiki.json", b"[]")
    files.setdefault("spelling_dictionary.json", b"[]")
    files.setdefault("fingal_studio.json", json.dumps(FingalStudio().as_dict()).encode())
    if "study.json" in files and json.loads(files["study.json"]) != {}:
        raise ValueError("Unexpected Study data in an old project.")
    files["study.json"] = b"{}"
    # Retired Fingal prototype files never formed part of the writing project.
    for name in ("world_maps.json", "fingal_source.json"):
        files.pop(name, None)
    if "project_features.json" in files:
        features = json.loads(files["project_features.json"])
        if not isinstance(features, dict):
            raise ValueError("Invalid project features.")
        for key in ("map_editor", "character_editor"):
            features.pop(key, None)
        files["project_features.json"] = json.dumps(features).encode()
    manifest.update(archive_version=12, originals="local")


UPGRADES = {version: to_v12 for version in range(1, 12)}


def convert(source):
    """Return verified current-format bytes for a file, stream or byte string."""
    try:
        with ZipFile(BytesIO(source) if isinstance(source, bytes) else source) as archive:
            manifest = read_manifest(archive)
            version = manifest["archive_version"]
            if version == ARCHIVE_VERSION:
                raise ValueError(f"Already version {version}. No conversion needed.")
            if version not in UPGRADES:
                raise ValueError(f"Unsupported project version {version}.")
            files = {name: archive.read(name) for name in archive.namelist() if name != "manifest.json"}
        while version != ARCHIVE_VERSION:
            UPGRADES[version](manifest, files)
            if manifest["archive_version"] <= version:
                raise ValueError("Conversion did not advance the format.")
            version = manifest["archive_version"]
        # Validate with the application's reader, then let the normal writer
        # regenerate the manuscript and canonical records from the scene data.
        converted = BytesIO()
        with ZipFile(converted, "w") as archive:
            archive.writestr("manifest.json", json.dumps(manifest))
            for name, content in files.items():
                archive.writestr(name, content)
        histories = {}
        project = import_project(converted, histories=histories)
        if not histories.keys() <= documents(project) | {"activity"}:
            raise ValueError("Unrecognised document in writing history.")
        for key, events in histories.items():
            if key == "activity":
                validate_activity(events)
            else:
                validate(events, replay=True)
        output = BytesIO()
        write_project(project, output, histories=histories if "writing-history.json" in files else None)
        return output.getvalue()
    except (KeyError, TypeError, BadZipFile, RuntimeError, EOFError, OverflowError, zlib.error) as exc:
        raise ValueError("Could not read the old project archive.") from exc


def convert_file(source, destination=None):
    source = Path(source)
    if destination is None:
        stem = source.name.removesuffix(".zip").removesuffix(".verwrity")
        destination = source.with_name(f"{stem}.v{ARCHIVE_VERSION}.verwrity.zip")
    destination = Path(destination)
    data = convert(source)
    with destination.open("xb") as out:
        out.write(data)
    return destination


def scan_library(library):
    """Read just the manifests of named projects and rotating recovery copies."""
    library = library.resolve()
    pending, skipped = [], []
    for path in sorted([*library.glob("*.verwrity.zip"), *library.glob("drafts/*/*.verwrity.zip")]):
        name = path.relative_to(library)
        try:
            if path.resolve() != path or not path.is_file():
                raise ValueError("Unexpected link or file.")
            with ZipFile(path) as archive:
                version = read_manifest(archive)["archive_version"]
            if version in UPGRADES:
                pending.append(name)
            elif version != ARCHIVE_VERSION:
                skipped.append((name, f"unsupported version {version}"))
        except (ValueError, OSError, BadZipFile, KeyError, RuntimeError, EOFError, zlib.error):
            skipped.append((name, "could not read the project manifest"))
    return pending, skipped


def upgrade_library(library, backup, pending):
    """With Verwrity stopped, stage and verify every file before publication."""
    library = Path(library).resolve(strict=True)
    backup = Path(backup).resolve()
    if not library.is_dir() or library in backup.parents or library == backup:
        raise ValueError("Choose a new backup folder outside the library.")
    if not pending:
        return 0
    backup.mkdir(mode=0o700)
    with TemporaryDirectory(dir=backup.parent) as stage:
        for name in pending:
            if (library / name).resolve() != library / name or not (library / name).is_relative_to(library):
                raise ValueError(f"Unexpected file path {name}")
            source = (library / name).read_bytes()
            atomic_write(backup / name, source)
            if (backup / name).read_bytes() != source:
                raise OSError(f"Could not verify the backup of {name}")
            try:
                atomic_write(Path(stage) / name, convert(source))
            except (ValueError, OSError) as exc:
                raise ValueError(f"Could not convert {name}. No projects were replaced. {exc}") from exc
        for name in pending:
            target = library / name
            if target.read_bytes() != (backup / name).read_bytes():
                raise ValueError(f"{name} changed during conversion. The original backup is at {backup}.")
            data = (Path(stage) / name).read_bytes()
            atomic_write(target, data)
            if target.read_bytes() != data:
                raise OSError(f"Could not verify {name}. The original backup is at {backup}.")
    return len(pending)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--library", action="store_true",
                        help="Upgrade named projects and recovery files in place. Stop Verwrity first.")
    parser.add_argument("source", type=Path, help="Old ZIP or, with --library, the user's library folder")
    parser.add_argument("destination", type=Path, nargs="?", help="New ZIP or, with --library, a new backup folder")
    args = parser.parse_args()
    try:
        if args.library:
            if not args.destination:
                parser.error("Specify a new backup folder outside the library.")
            pending, skipped = scan_library(args.source)
            for name, reason in skipped:
                print(f"Skipped {name} ({reason})")
            print("Upgraded files:", upgrade_library(args.source, args.destination, pending))
        else:
            print("Converted to", convert_file(args.source, args.destination))
    except (ValueError, OSError, BadZipFile) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
