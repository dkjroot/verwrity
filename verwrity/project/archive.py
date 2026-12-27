"""Portable project archive format.

Human-authored source files are kept as ordinary readable files inside the ZIP;
derived indexes can be added later without becoming the only copy of the story.
"""

from __future__ import annotations

from dataclasses import asdict
from hashlib import sha256
import io
import json
import re
import zipfile
import zlib
from uuid import UUID

from verwrity.domain.chapters import read_chapters
from verwrity.domain.planning import read_plans
from verwrity.domain.story import (
    ManuscriptComment, Scene, SceneRevision, SceneRevisionComment, StoryboardColumn,
    StoryProject, WikiPage, WikiRevision,
)
from verwrity.domain.dialogue import read_dialogue
from verwrity.domain.scene_operations import SceneChange
from verwrity.domain.scene_metadata import SceneMetadata
from verwrity.domain.project_features import ProjectFeatures
from verwrity.domain.fingal_studio import FingalStudio
from verwrity.domain.wiki_provenance import read_annotations
from verwrity.domain.study import read_study
from verwrity.project.sources import package_sources, unpack_sources


ARCHIVE_VERSION = 12
REQUIRED_MEMBERS = {
    "manifest.json", "manuscript.txt", "project_features.json", "fingal_studio.json", "scenes.json",
    "scene_changes.json", "wiki.json", "storyboard.json", "spelling_dictionary.json", "project_words.json",
    "study.json",
}
OPTIONAL_MEMBERS = {"wiki_portraits.json", "writing-history.json"}
SCENE_NOTE_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
SPELLING_WORD = re.compile(r"[^\W\d_]+(?:['’\-][^\W\d_]+)*", re.UNICODE)


def safe_filename(title: str) -> str:
    """Return a filesystem-friendly project filename stem."""
    cleaned = re.sub(r"[^A-Za-z0-9._ -]+", "", title).strip(" .")
    return cleaned or "untitled-story"


def export_project(project: StoryProject, *, compresslevel=None) -> tuple[str, bytes]:
    """Compact snapshot used by the local library and recovery."""
    output = io.BytesIO()
    filename = write_project(project, output, compresslevel=compresslevel)
    return filename, output.getvalue()


def write_project(project, output, *, compresslevel=None, originals=None, omit=False, histories=None):
    manifest = {"archive_version": ARCHIVE_VERSION, "title": project.title, "project_id": str(project.project_id),
                "originals": "omitted" if omit else "included" if originals is not None else "local"}
    scenes = [
        {
            "id": str(scene.id), "title": scene.title, "summary": scene.summary,
            "text": scene.text, "historical": scene.historical,
            "note_color": scene.note_color,
            "metadata": scene.metadata.as_dict(),
            "dialogue": [item.as_dict() for item in scene.dialogue],
            "comments": [comment.as_dict() for comment in scene.comments],
            "revisions": [revision.as_dict() for revision in scene.revisions],
        }
        for scene in project.scenes
    ]
    # Revisions often share the same thumbnail. Store the bytes only once.
    portraits = {}

    def portrait_ref(page):
        if not page.portrait:
            return {}
        key = sha256(page.portrait.encode()).hexdigest()
        portraits[key] = page.portrait
        return {"portrait_id": key}

    wiki_pages = [
        {
            "id": str(page.id), "title": page.title, "body": page.body,
            "tags": list(page.tags),
            "aliases": list(page.aliases),
            **page.provenance_dict(), **portrait_ref(page),
            "revisions": [
                {"id": str(revision.id), "title": revision.title, "body": revision.body,
                 "tags": list(revision.tags), "saved_at": revision.saved_at,
                 "aliases": list(revision.aliases), "purpose": revision.purpose,
                 "annotations": [item.as_dict() for item in revision.annotations], **portrait_ref(revision)}
                for revision in page.revisions
            ],
        }
        for page in project.wiki_pages
    ]
    storyboard = {
        "plans": project.plans,
        "chapters": [asdict(chapter) for chapter in project.chapters],
        "columns": [{"id": str(column.id), "title": column.title} for column in project.storyboard_columns],
        "cells": [
            {"scene_id": str(scene_id), "column_id": str(column_id), "value": value}
            for (scene_id, column_id), value in project.storyboard_cells.items()
        ],
    }
    spelling_dictionary = sorted({word.replace("’", "'").casefold() for word in project.spelling_dictionary}, key=str.casefold)
    manuscript = "\n\n".join(f"# {scene.title}\n\n{scene.text}" for scene in project.current_scenes())
    members = {
        "manifest.json": json.dumps(manifest, indent=2) + "\n",
        "project_features.json": json.dumps(project.features.as_dict(), indent=2) + "\n",
        "fingal_studio.json": json.dumps(project.fingal_studio.as_dict(), ensure_ascii=False, indent=2) + "\n",
        "manuscript.txt": manuscript,
        "scenes.json": json.dumps(scenes, indent=2) + "\n",
        "scene_changes.json": json.dumps([item.as_dict() for item in project.scene_changes], indent=2) + "\n",
        "wiki.json": json.dumps(wiki_pages, indent=2) + "\n",
        "storyboard.json": json.dumps(storyboard, indent=2) + "\n",
        "spelling_dictionary.json": json.dumps(spelling_dictionary, ensure_ascii=False, indent=2) + "\n",
        "project_words.json": json.dumps(list(project.project_words), ensure_ascii=False, indent=2) + "\n",
    }
    if portraits:
        members["wiki_portraits.json"] = json.dumps(portraits)
    if histories is not None:
        members["writing-history.json"] = json.dumps(histories, separators=(",", ":"))
    members["study.json"] = json.dumps(read_study(project.study), ensure_ascii=False)
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED, allowZip64=True,
                         compresslevel=compresslevel) as archive:
        for name, value in members.items():
            archive.writestr(name, value)
        if originals is not None and not omit:
            package_sources(archive, project.study, originals)
    output.seek(0)
    import_project(output)
    output.seek(0)
    return f"{safe_filename(project.title)}.verwrity.zip"


def _objects(value):
    if not isinstance(value, list) or any(not isinstance(item, dict) for item in value):
        raise ValueError("Expected a list of records")
    return value


def _text(item, key, default=""):
    value = item.get(key, default)
    if not isinstance(value, str):
        raise ValueError("Expected text")
    return value


def _flag(item, key):
    value = item.get(key, False)
    if not isinstance(value, bool):
        raise ValueError("Expected a boolean")
    return value


def _strings(item, key):
    value = item.get(key, [])
    if not isinstance(value, list) or any(not isinstance(entry, str) for entry in value):
        raise ValueError("Expected text list")
    return tuple(value)


def _identity(item, seen):
    identity = UUID(_text(item, "id"))
    if identity in seen:
        raise ValueError("Duplicate identity")
    seen.add(identity)
    return identity


def _comments(items, text, revision=False):
    result, seen = [], set()
    for item in _objects(items):
        identity = _identity(item, seen)
        quote, body = _text(item, "quote"), _text(item, "body")
        start, end = item.get("start"), item.get("end")
        detached = _flag(item, "detached")
        if any(value is not None and (not isinstance(value, int) or isinstance(value, bool)) for value in (start, end)):
            raise ValueError("Invalid comment position")
        valid = (isinstance(start, int) and isinstance(end, int)
                 and 0 <= start < end <= len(text) and text[start:end] == quote)
        # Older saves can contain stale or collapsed anchors. Preserve the
        # human comment as detached instead of discarding it or guessing a match.
        detached = detached or not valid
        comment_type = SceneRevisionComment if revision else ManuscriptComment
        result.append(comment_type(
            identity, None if detached else start, None if detached else end, quote, body,
            _flag(item, "resolved"), _flag(item, "added_to_todo"), detached,
            _text(item, "original_quote", quote), _text(item, "prefix"), _text(item, "suffix"),
        ))
    return result


class ArchiveVersionError(ValueError):
    """An intact manifest names a different file format."""

    def __init__(self, version):
        self.version = version
        hint = ("Convert a copy with scripts/convert_project.py first." if 0 < version < ARCHIVE_VERSION
                else "Check the file and your version of Verwrity.")
        super().__init__(f"This is a version {version} project. {hint}")


def read_manifest(archive):
    """Check the ZIP directory before reading any project data."""
    names = set(archive.namelist())
    if len(archive.infolist()) != len(names) or any(
            not re.fullmatch(r"(?:[A-Za-z0-9_-]+\.(?:json|txt)|sources/[0-9a-f]{64})", m.filename)
            or (m.external_attr >> 16) & 0o170000 == 0o120000 for m in archive.infolist()):
        raise ValueError("Invalid or duplicate archive members.")
    if not {"manifest.json", "manuscript.txt"} <= names:
        raise ValueError("Missing required source files")
    manifest = json.loads(archive.read("manifest.json"))
    if not isinstance(manifest, dict) or type(manifest.get("archive_version")) is not int:
        raise ValueError("Invalid project manifest")
    return manifest


def archive_identity(source):
    """Read only the manifest, including for a library awaiting an upgrade."""
    try:
        with zipfile.ZipFile(source) as archive:
            manifest = read_manifest(archive)
            return UUID(_text(manifest, "project_id", None))
    except (KeyError, ValueError, zipfile.BadZipFile, RuntimeError, OverflowError, EOFError, zlib.error) as exc:
        raise ValueError("Invalid Verwrity project archive") from exc


def import_project(data, *, originals=None, histories=None) -> StoryProject:
    """Read the current format from a stream, path or recovery snapshot."""
    try:
        with zipfile.ZipFile(io.BytesIO(data) if isinstance(data, (bytes, bytearray)) else data) as archive:
            manifest = read_manifest(archive)
            version = manifest["archive_version"]
            if version != ARCHIVE_VERSION:
                raise ArchiveVersionError(version)
            names = set(archive.namelist())
            if not REQUIRED_MEMBERS <= names or any(
                    not n.startswith("sources/") for n in names - REQUIRED_MEMBERS - OPTIONAL_MEMBERS):
                raise ValueError("Missing or unexpected project member.")
            project_id = UUID(_text(manifest, "project_id", None))
            features = ProjectFeatures.from_dict(json.loads(archive.read("project_features.json")))
            scenes_data = _objects(json.loads(archive.read("scenes.json")))
            wiki_data = _objects(json.loads(archive.read("wiki.json")))
            storyboard = json.loads(archive.read("storyboard.json"))
            words = json.loads(archive.read("spelling_dictionary.json"))
            if not isinstance(storyboard, dict):
                raise ValueError("Invalid storyboard structure")
            if (not isinstance(words, list) or len(words) > 10_000
                    or any(not isinstance(word, str) or len(word) > 80 or not SPELLING_WORD.fullmatch(word) for word in words)):
                raise ValueError("Invalid spelling dictionary")
            scenes, scene_ids = [], set()
            for item in scenes_data:
                identity = _identity(item, scene_ids)
                text = _text(item, "text")
                revisions, revision_ids, previous = [], set(), 0
                for record in _objects(item.get("revisions", [])):
                    revision_id = _identity(record, revision_ids)
                    number = record.get("number")
                    if type(number) is not int or number <= previous:
                        raise ValueError("Invalid scene revision number")
                    previous = number
                    revision_text = _text(record, "text")
                    revisions.append(SceneRevision(revision_id, number, revision_text,
                        _text(record, "recorded_at"), tuple(_comments(record.get("comments", []), revision_text, True)),
                        tuple(read_dialogue(record.get("dialogue", []), revision_text))))
                color = item.get("note_color")
                if color is not None and (not isinstance(color, str) or not SCENE_NOTE_COLOR.fullmatch(color)):
                    raise ValueError("Invalid scene colour")
                scenes.append(Scene(identity, _text(item, "title", None), _text(item, "summary"), text,
                    _flag(item, "historical"), color.lower() if color else None,
                    _comments(item.get("comments", []), text), revisions,
                    SceneMetadata.from_dict(item.get("metadata", {})), read_dialogue(item.get("dialogue", []), text)))
            portraits = json.loads(archive.read("wiki_portraits.json")) if "wiki_portraits.json" in names else {}
            if not isinstance(portraits, dict):
                raise ValueError("Invalid wiki portraits")

            def portrait(record):
                return portraits[_text(record, "portrait_id")] if "portrait_id" in record else ""

            pages, page_ids = [], set()
            for item in wiki_data:
                identity = _identity(item, page_ids)
                revisions, revision_ids = [], set()
                for record in _objects(item.get("revisions", [])):
                    revisions.append(WikiRevision(_identity(record, revision_ids), _text(record, "title", None),
                        _text(record, "body"), _strings(record, "tags"), _text(record, "saved_at"), _strings(record, "aliases"),
                        _text(record, "purpose"), read_annotations(record.get("annotations", []), _text(record, "body")), portrait(record)))
                pages.append(WikiPage(identity, _text(item, "title", None), _text(item, "body"),
                    _strings(item, "tags"), tuple(revisions), _strings(item, "aliases"),
                    _text(item, "purpose"), read_annotations(item.get("annotations", []), _text(item, "body")), portrait(item)))
            columns, column_ids = [], set()
            for item in _objects(storyboard.get("columns", [])):
                columns.append(StoryboardColumn(_identity(item, column_ids), _text(item, "title")))
            cells = {}
            for item in _objects(storyboard.get("cells", [])):
                key = (UUID(_text(item, "scene_id")), UUID(_text(item, "column_id")))
                if key[0] not in scene_ids or key[1] not in column_ids or key in cells:
                    raise ValueError("Invalid storyboard cell reference")
                cells[key] = _text(item, "value")
            project = StoryProject(_text(manifest, "title", None), project_id, scenes, pages, columns, cells,
                {word.replace("’", "'").casefold() for word in words}, features)
            project.chapters = read_chapters(storyboard.get("chapters", []), len(project.current_scenes()))
            project.plans = read_plans(storyboard.get("plans", []))
            from verwrity.domain.project_words import checked_project_words
            project.project_words = checked_project_words(json.loads(archive.read("project_words.json")))
            project.scene_changes = [SceneChange.from_dict(item) for item in _objects(json.loads(archive.read("scene_changes.json")))]
            if len({item.id for item in project.scene_changes}) != len(project.scene_changes):
                raise ValueError("Duplicate scene change identity")
            for scene in scenes:
                for records in [scene.dialogue, *(revision.dialogue for revision in scene.revisions)]:
                    if any(item.speaker_id is not None and item.speaker_id not in page_ids for item in records):
                        raise ValueError("Missing dialogue speaker wiki page")
            project.fingal_studio = FingalStudio.from_dict(json.loads(archive.read("fingal_studio.json")))
            project.study = read_study(json.loads(archive.read("study.json")))
            unpack_sources(archive, project.study, manifest["originals"], originals)
            if histories is not None and "writing-history.json" in names:
                records = json.loads(archive.read("writing-history.json"))
                if not isinstance(records, dict):
                    raise ValueError("Invalid writing history.")
                histories.update(records)
            return project
    except ArchiveVersionError:
        raise
    except (KeyError, ValueError, TypeError, UnicodeDecodeError, zipfile.BadZipFile,
            RuntimeError, NotImplementedError, RecursionError, OverflowError, EOFError, zlib.error) as exc:
        raise ValueError("Invalid Verwrity project archive") from exc
