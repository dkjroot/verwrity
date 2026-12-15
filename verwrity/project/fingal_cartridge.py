"""Project prose and author-approved setup as a Fingal 2.0 cartridge."""

from io import BytesIO
import json
from itertools import islice
import os
from pathlib import Path
import re
import stat
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from verwrity.domain.fingal_studio import FingalChapter, FingalStudio, slug
from verwrity.domain.story import StoryProject


DEFAULT_INVITATION = ('Hold Space to speak when you’re ready. Say what you do or speak in character. '
                      'Start with “GM” if you want to ask a private question.')
DEFAULT_PREP_NOTES = """# GM rehearsal notes

Use the manuscript as canon for the opening setup and character knowledge.
At the handover, let the player decide what the protagonist says and does.
Keep unseen events and revelations private until the player discovers them.
"""
PARAGRAPH_BREAK = re.compile(r"(?:\r\n|\r(?!\n)|\n)[ \t]*(?:\r\n|\r(?!\n)|\n)(?:[ \t]*(?:\r\n|\r(?!\n)|\n))*")
SENTENCE_END = re.compile(r"""[.!?…]+[”’"')\]]*(?=\s|$)""")


def chapter_projection(project: StoryProject) -> tuple[FingalChapter, ...]:
    return tuple(FingalChapter(f"act_{index}", f"Chapter {index}", (scene.id,))
                 for index, scene in enumerate((scene for scene in project.current_scenes() if scene.text.strip()), 1))


def chapter_scenes(project: StoryProject, studio: FingalStudio):
    current = {scene.id: (index, scene) for index, scene in enumerate(project.current_scenes())}
    previous = -1
    for chapter in studio.chapters or chapter_projection(project):
        scenes = []
        for scene_id in chapter.scene_ids:
            entry = current.get(scene_id)
            if entry is None or entry[0] <= previous:
                raise ValueError("Review the chapter grouping. Its scenes must be current and in manuscript order.")
            previous, scene = entry
            if scene.text.strip():
                scenes.append(scene)
        if scenes:
            yield chapter, scenes


def handover_options(text: str) -> tuple[int, ...]:
    ends = {match.end() for match in SENTENCE_END.finditer(text)}
    for match in PARAGRAPH_BREAK.finditer(text):
        end = match.start()
        while end and text[end - 1].isspace():
            end -= 1
        ends.add(end)
    ends.add(len(text.rstrip()))
    return tuple(sorted(end for end in ends if end > 0))


def default_handover(text: str) -> int:
    for match in PARAGRAPH_BREAK.finditer(text):
        if text[:match.start()].strip():
            return len(text[:match.start()].rstrip())
    return len(text.rstrip())


def opening_lines(text: str, offset: int | None) -> list[str]:
    if offset is None:
        offset = default_handover(text)
    elif offset not in handover_options(text):
        raise ValueError("The manuscript changed at the handover. Choose an opening line again.")
    prefix = text[:offset]
    first_prose = len(prefix) - len(prefix.lstrip())
    breaks = (match.start() for match in PARAGRAPH_BREAK.finditer(prefix) if match.start() > first_prose)
    boundaries = [0, *islice(breaks, 3), offset]
    return [text[start:end] for start, end in zip(boundaries, boundaries[1:]) if text[start:end].strip()]


def json_file(value) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def lf(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def build_cartridge_files(project: StoryProject) -> dict[str, bytes]:
    studio = FingalStudio.from_dict(project.fingal_studio.as_dict())
    chapters = list(chapter_scenes(project, studio))
    if not chapters:
        raise ValueError("Write some manuscript prose before exporting a cartridge.")
    chapter, scenes = chapters[0]
    name = studio.protagonist_name.strip()
    if not all(value.strip() for value in (project.title, studio.author, studio.summary, name, studio.protagonist_role)):
        raise ValueError("Enter the title, author, title-screen summary, protagonist name and role before exporting.")
    manifest = {
        "format_version": "2.0", "story_id": studio.story_id or slug(project.title, "story"),
        "title": project.title, "author": studio.author, "version": studio.version, "summary": studio.summary,
        "protagonist": {"id": studio.protagonist_id or slug(name, "protagonist"), "name": name, "role": studio.protagonist_role},
        "starting_act": chapter.act_id, "starting_location": studio.starting_location,
    }
    opening = {
        "invitation": studio.opening_invitation.strip() or DEFAULT_INVITATION,
        "scene": {"place": studio.opening_place, "time": studio.opening_time},
        "cast": studio.as_dict()["opening_cast"],
        "beats": [{"type": "line", "speaker": "Narrator", "text": lf(line)}
                  for line in opening_lines(scenes[0].text, studio.opening_handover_chars)],
    }
    novel = "\n\n".join(
        f"# {chapter.heading.strip()} <!-- act: {chapter.act_id} -->\n\n"
        + "\n\n".join(lf(scene.text) for scene in scenes)
        for chapter, scenes in chapters
    )
    return {
        "manifest.json": json_file(manifest),
        "bible/novel.md": (novel + "\n").encode("utf-8"),
        "bible/prep_notes.md": (studio.prep_notes if studio.prep_notes.strip() else DEFAULT_PREP_NOTES).encode("utf-8"),
        "opening.json": json_file(opening),
        "audio/casting.json": json_file(studio.casting),
    }


def _folder_name(files: dict[str, bytes]) -> str:
    return json.loads(files["manifest.json"])["story_id"] + ".fingal"


def export_cartridge_zip(project: StoryProject) -> tuple[str, bytes]:
    files = build_cartridge_files(project)
    folder = _folder_name(files)
    output = BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for relative, data in files.items():
            archive.writestr(f"{folder}/{relative}", data)
    return f"{folder}.zip", output.getvalue()


def _checked_parent(path: Path) -> Path:
    if ".." in path.parts or path.drive.startswith(("\\\\", "//")):
        raise ValueError("Choose a local cartridges folder without parent traversal.")
    path = Path(os.path.abspath(path))
    for part in (*reversed(path.parents), path):
        info = part.lstat()
        if (stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
                or not stat.S_ISDIR(info.st_mode)):
            raise ValueError("Choose an existing directory whose path contains no symbolic links or junctions.")
    return path


def write_cartridge_directory(project: StoryProject, parent_dir: Path) -> Path:
    files = build_cartridge_files(project)
    parent = _checked_parent(parent_dir)
    destination = parent / _folder_name(files)
    if os.path.lexists(destination):
        raise ValueError("That cartridge already exists. Choose another folder or story ID.")
    with TemporaryDirectory(prefix=".fingal-export-", dir=parent) as temporary:
        staging = Path(temporary) / "cartridge"
        for relative, data in files.items():
            path = staging / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        _checked_parent(parent)
        if os.path.lexists(destination):
            raise ValueError("That cartridge already exists. Choose another folder or story ID.")
        staging.rename(destination)
    return destination
