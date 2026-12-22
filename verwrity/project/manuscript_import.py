"""Import existing manuscript prose into a new, ordinary writer's project."""

from pathlib import PurePosixPath
import re
from uuid import uuid4
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile

from verwrity.domain.chapters import Chapter
from verwrity.domain.fingal_studio import FingalChapter, FingalStudio, checked_text
from verwrity.domain.story import Scene, StoryProject
from verwrity.project.manuscript_readers import (
    MAX_ARCHIVE_EXPANDED, MAX_ARCHIVE_MEMBERS, manuscript_package, read_docx, read_epub, read_odt,
)


MAX_IMPORT_BYTES = 25 * 1024 * 1024
MAX_IMPORTED_SCENES = 500
SCENE_BREAK_RE = re.compile(r"^(?:[-–—―]{3,}|(?:\*\s*){3,}\*?)$")
CHAPTER_RE = re.compile(
    r"^(?:(?:CHAPTER|BOOK|PART|ACT)\s+(?:[IVXLCDM]+|\d+|[A-Z][a-z-]+)(?:[.:—–\-\s]+.*)?|(?:PROLOGUE|EPILOGUE)\b.*)$", re.I)
GUTENBERG_MARK = re.compile(
    r"^[ \t]*\*{3}\s*(START|END)\s+OF\s+(?:THE|THIS)\s+PROJECT\s+GUTENBERG\s+EBOOK\b[ \t]*(.*?)\s*\*{3}[ \t]*$", re.I)
CONTENTS_RE = re.compile(r"^(?:table\s+of\s+)?contents$", re.I)
CONTENTS_ENTRY_RE = re.compile(r"^(?:[IVXLCDM]+|\d+)[.:—–\-\s]+\S", re.I)
SPLIT_MODES = {"chapters_and_scenes", "chapters", "none"}
PACKAGE_READERS = {".odt": read_odt, ".docx": read_docx, ".epub": read_epub}


def _lf(text):
    return text.replace("\r\n", "\n").replace("\r", "\n")


def _gutenberg_text(text):
    lines = text.split("\n")
    start = end = None
    title = ""
    for index, line in enumerate(lines):
        mark = GUTENBERG_MARK.fullmatch(line)
        if not mark:
            continue
        if mark[1].upper() == "START" and start is None:
            start = index
            title = next((item[6:].strip() for item in lines[:index] if item.lower().startswith("title:") and item[6:].strip()), mark[2].strip())
        elif mark[1].upper() == "END":
            end = index
            break
    return "\n".join(lines[0 if start is None else start + 1:end]), (start is not None or end is not None), title


def _plain_blocks(data, suffix, unwrap_lines):
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252")
    if "\0" in text:
        raise ValueError("The manuscript contains binary data rather than readable text.")
    text, gutenberg, title = _gutenberg_text(_lf(text))
    lines = text.split("\n")
    markdown = suffix == ".md"
    heading_level = 1 if any(re.match(r"^#\s+\S", line) for line in lines) else 2
    unwrap = unwrap_lines or (gutenberg and not markdown)
    blocks, paragraph = [], []

    def flush():
        if paragraph:
            text = paragraph[0].rstrip() + "".join(" " + line.strip() for line in paragraph[1:]) if unwrap else "\n".join(paragraph)
            if text.strip():
                blocks.append(("para", text))
            paragraph.clear()

    for index, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            flush()
            continue
        match = re.match(r"^" + "#" * heading_level + r"\s+(.+?)\s*#*\s*$", line) if markdown else None
        padded = (index == 0 or not lines[index - 1].strip()) and (index + 1 == len(lines) or not lines[index + 1].strip())
        near_heading = gutenberg and (
            (index > 0 and CHAPTER_RE.fullmatch(lines[index - 1].strip()))
            or (index + 1 < len(lines) and CHAPTER_RE.fullmatch(lines[index + 1].strip())))
        if match or (not markdown and (padded or near_heading) and CHAPTER_RE.fullmatch(stripped)):
            flush()
            blocks.append(("heading", match[1].strip() if match else stripped))
        elif SCENE_BREAK_RE.fullmatch(stripped):
            flush()
            blocks.append(("para", line))
        else:
            paragraph.append(line)
    flush()
    return title, _drop_toc(blocks) if gutenberg or any(CONTENTS_RE.fullmatch(text.strip()) for _, text in blocks[:10]) else blocks


def _chapter_key(title):
    match = re.match(r"^(CHAPTER|BOOK|PART|ACT)\s+([IVXLCDM]+|\d+|[A-Z][a-z-]+)(?=\W|$)", title, re.I)
    return " ".join(match.groups()).casefold() if match else title.strip().casefold()


def _drop_toc(blocks):
    """Remove early lists of chapter headings repeated in the body of the book."""
    entries = [(index, _chapter_key(text)) for index, (kind, text) in enumerate(blocks) if kind == "heading"]
    for index, (_, text) in enumerate(blocks[:12]):
        if not CONTENTS_RE.fullmatch(text.strip()):
            continue
        body = next((position for position, _ in entries if position > index), None)
        if body is not None:
            lines = [line.strip() for _, text in blocks[index + 1:body] for line in text.splitlines() if line.strip()]
            # Gutenberg contents pages often use roman numerals without "Chapter".
            if len(lines) >= 2 and all(CONTENTS_ENTRY_RE.match(line) or CHAPTER_RE.fullmatch(line) for line in lines):
                return blocks[:index] + blocks[body:]
        break
    if len(entries) < 3:
        return blocks
    first = 1 if CONTENTS_RE.fullmatch(blocks[entries[0][0]][1].strip()) else 0
    if first >= len(entries):
        return blocks
    start, key = entries[first]
    keys = set()
    for position in range(first, len(entries)):
        index, heading = entries[position]
        if heading == key and len(keys) >= 2:
            # Preserve any opening prose before the contents, even without its own heading.
            removal = entries[0][0] if first else start
            while removal > 0 and CONTENTS_RE.fullmatch(blocks[removal - 1][1].strip()):
                removal -= 1
            return blocks[:removal] + blocks[index:]
        if heading in keys:
            break
        keys.add(heading)
        if position + 1 < len(entries):
            next_index = entries[position + 1][0]
            if sum(len(text) for _, text in blocks[index + 1:next_index]) >= 200:
                break
    return blocks


def _strip_ebook_boilerplate(blocks):
    start, end = 0, len(blocks)
    for index, (_, text) in enumerate(blocks):
        marker = GUTENBERG_MARK.fullmatch(text.strip())
        if marker and marker[1].upper() == "START":
            start = index + 1
        elif (marker and marker[1].upper() == "END"
              or re.match(r"^(?:The\s+Full\s+)?Project Gutenberg(?:™|’s|'s)?\s+(?:Full\s+)?License\b", text.strip(), re.I)):
            end = index
            break
    return _drop_toc(blocks[start:end])


def _make_project(title, blocks, split_mode):
    if not any(kind == "para" and text.strip() and not SCENE_BREAK_RE.fullmatch(text.strip())
               for kind, text in blocks):
        raise ValueError("There is no manuscript prose to import.")
    project = StoryProject(title)
    if split_mode == "none":
        project.scenes.append(Scene(uuid4(), "Scene 1", text="\n\n".join(text for _, text in blocks)))
        return project

    chapter_title, chapter_texts, paragraphs = None, [], []
    has_chapters = any(kind == "heading" for kind, _ in blocks)
    grouped = []

    def finish_scene():
        if paragraphs:
            chapter_texts.append("\n\n".join(paragraphs))
            paragraphs.clear()

    def finish_chapter():
        finish_scene()
        if not chapter_texts:
            return
        scene_ids = []
        for index, prose in enumerate(chapter_texts, 1):
            if len(project.scenes) >= MAX_IMPORTED_SCENES:
                raise ValueError("The manuscript would create more than 500 scenes. Choose a simpler split option.")
            if chapter_title is None:
                scene_title = f"Scene {len(project.scenes) + 1}"
            else:
                scene_title = chapter_title if len(chapter_texts) == 1 else f"{chapter_title} · {index}"
            scene = Scene(uuid4(), scene_title, text=prose)
            project.scenes.append(scene)
            scene_ids.append(scene.id)
        if has_chapters:
            end = len(project.scenes)
            project.chapters.append(Chapter(chapter_title or "Opening", end - len(scene_ids), end - 1))
            grouped.append(FingalChapter(f"act_{len(grouped) + 1}", chapter_title or "Opening", tuple(scene_ids)))
        chapter_texts.clear()

    for kind, text in blocks:
        if kind == "heading":
            finish_chapter()
            chapter_title = checked_text(" ".join(text.split()), "chapter heading", 240, required=True)
        elif split_mode == "chapters_and_scenes":
            parts = re.split(r"(?m)(^[ \t]*(?:[-–—―]{3,}|(?:\*[ \t]*){3,}\*?)[ \t]*$)", text)
            if len(parts) == 1:
                paragraphs.append(text)
                continue
            for index, part in enumerate(parts):
                if index % 2:
                    finish_scene()
                elif part.strip():
                    paragraphs.append(part.strip("\n"))
        elif text.strip():
            paragraphs.append(text)
    finish_chapter()
    if not project.scenes:
        raise ValueError("There is no manuscript prose to import.")
    project.fingal_studio = FingalStudio(chapters=tuple(grouped))
    return project


def import_manuscript(data: bytes, filename: str, *, split_mode="chapters_and_scenes",
                      unwrap_lines=False, project_title="") -> StoryProject:
    if len(data) > MAX_IMPORT_BYTES:
        raise ValueError("The manuscript exceeds the 25 MiB import limit.")
    if split_mode not in SPLIT_MODES:
        raise ValueError("Choose a supported manuscript split option.")
    file = PurePosixPath(filename.replace("\\", "/"))
    suffix = file.suffix.lower()
    try:
        if suffix in PACKAGE_READERS:
            with manuscript_package(data) as archive:
                if suffix == ".docx" and "word/document.xml" not in archive.namelist():
                    raise ValueError("Choose a readable, unencrypted Word .docx manuscript.")
                title, blocks = PACKAGE_READERS[suffix](archive)
            if suffix == ".epub":
                blocks = _strip_ebook_boilerplate(blocks)
        elif suffix in {".txt", ".md"}:
            title, blocks = _plain_blocks(data, suffix, unwrap_lines)
        else:
            raise ValueError("Choose an ODT, DOCX, EPUB, TXT or Markdown manuscript.")
    except (BadZipFile, ParseError, UnicodeError, KeyError, RuntimeError, NotImplementedError, RecursionError, OSError) as exc:
        if suffix == ".docx":
            raise ValueError("Choose a readable, unencrypted Word .docx manuscript.") from exc
        raise ValueError("The manuscript file could not be read. Check that it is a supported, unencrypted file.") from exc
    title = " ".join((project_title.strip() or title or file.stem).split()) or "Untitled story"
    checked_text(title, "project name", 500, required=True)
    return _make_project(title, blocks, split_mode)
