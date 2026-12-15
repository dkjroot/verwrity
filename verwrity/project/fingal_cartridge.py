"""Project prose and author-approved setup as a Fingal 2.0 cartridge."""

from hashlib import sha256
from io import BytesIO
import json
from itertools import islice
import os
from pathlib import Path
import re
import shutil
import stat
from tempfile import mkdtemp
from threading import Lock
from zipfile import ZIP_DEFLATED, ZipFile

from verwrity.ai.fingal_voices import MAX_VOICE_BYTES, POCKET_PRESETS, list_voice_library, read_voice_sample, voice_filename
from verwrity.project.files import checked_local_directory, is_link_or_junction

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


ABBREVIATIONS = frozenset("mr mrs ms miss messrs mme mlle dr prof rev hon esq st rd ave sq capt col gen lt maj sgt insp jr sr vs etc".split())
PERIOD_WORD = re.compile(r"(?<![\w.])([A-Za-z]+(?:\.[A-Za-z]+)*)\.$")
INITIALS = re.compile(r"[A-Z](?:\.[A-Z])*")


def _abbreviation(text, match):
    if match.group() != ".":
        return False
    word = PERIOD_WORD.search(text[max(0, match.end() - 32):match.end()])
    if not word:
        return False
    token = word[1]
    return (token.lower() in ABBREVIATIONS or bool(INITIALS.fullmatch(token))
            or (token.lower() == "no" and bool(re.match(r"\s+\d", text[match.end():match.end() + 32]))))


def handover_options(text: str) -> tuple[int, ...]:
    ends = {match.end() for match in SENTENCE_END.finditer(text) if not _abbreviation(text, match)}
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


def chapter_source_hash(scenes) -> str:
    prose = "\n\n".join(lf(scene.text) for scene in scenes if scene.text.strip())
    return sha256(prose.encode("utf-8")).hexdigest()[:16]


def build_cartridge_files(project: StoryProject, *, project_voices_dir=None, library_dir=None) -> dict[str, bytes]:
    from verwrity.project.fingal_casting import export_casting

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
    casting = export_casting(project, studio)
    files = {
        "manifest.json": json_file(manifest),
        "bible/novel.md": (novel + "\n").encode("utf-8"),
        "bible/prep_notes.md": (studio.prep_notes if studio.prep_notes.strip() else DEFAULT_PREP_NOTES).encode("utf-8"),
        "opening.json": json_file(opening),
        "audio/casting.json": json_file(casting),
    }
    files.update(_cartridge_voices(casting, project_voices_dir, library_dir))
    return files


def _cartridge_voices(casting, project_voices_dir, library_dir):
    references = {item for item in [casting["default_clone"], *casting["clones"].values()] if item}
    if not references:
        return {}
    configured = project_voices_dir is not None or library_dir is not None
    cards = list_voice_library(library_dir, project_voices_dir) if configured else []
    metadata = {card["filename"].casefold(): card for card in cards}
    files, credits, size = {}, [], 0
    for reference in sorted(references - POCKET_PRESETS, key=str.casefold):
        name = voice_filename(reference)
        card = metadata.get(name.casefold(), {})
        if configured:
            try:
                audio, _ = read_voice_sample(name, library_dir, project_voices_dir)
            except FileNotFoundError as exc:
                raise ValueError(f"Voice sample {name} is missing. Choose its library folder or update the cast.") from exc
            size += len(audio)
            if size > 12 * MAX_VOICE_BYTES:
                raise ValueError("The selected voice files exceed the 60 MiB cartridge audio limit.")
            files["audio/voices/" + name] = audio
        if name.casefold().startswith("vctk_") or card.get("vctk_id"):
            speaker = card.get("vctk_id")
            if not speaker:
                match = re.search(r"[_-](p[0-9]+)\.wav$", name, re.I)
                speaker = match[1] if match else None
            credits.append(f"- {speaker} ({chr(96)}{name}{chr(96)})" if speaker else f"- {chr(96)}{name}{chr(96)}")
    if credits:
        credit = ("# Audio credits\n\nChristophe Veaux, Junichi Yamagishi, Kirsten MacDonald (2019). "
                  "*CSTR VCTK Corpus: English Multi-speaker Corpus for CSTR Voice Cloning Toolkit (version 0.92).* "
                  "University of Edinburgh, CSTR. https://doi.org/10.7488/ds/2645. "
                  "Licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)]"
                  "(https://creativecommons.org/licenses/by/4.0/).\n\n")
        files["AUDIO_CREDITS.md"] = (credit + "\n".join(credits) + "\n").encode("utf-8")
    return files


def _folder_name(files: dict[str, bytes]) -> str:
    return json.loads(files["manifest.json"])["story_id"] + ".fingal"


def export_cartridge_zip(project: StoryProject, *, project_voices_dir=None, library_dir=None) -> tuple[str, bytes]:
    files = build_cartridge_files(project, project_voices_dir=project_voices_dir, library_dir=library_dir)
    folder = _folder_name(files)
    output = BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for relative, data in files.items():
            archive.writestr(f"{folder}/{relative}", data)
    return f"{folder}.zip", output.getvalue()


def _verify_destination(destination: Path, story_id: str):
    error = "That folder already exists and is not an exported Fingal 2.0 cartridge for this story ID."
    info = destination.lstat()
    if is_link_or_junction(info) or not stat.S_ISDIR(info.st_mode):
        raise ValueError(error)

    def rethrow(error):
        raise error

    for folder, directories, files in os.walk(destination, followlinks=False, onerror=rethrow):
        for name in directories + files:
            info = (Path(folder) / name).lstat()
            if is_link_or_junction(info) or not (stat.S_ISDIR(info.st_mode) or stat.S_ISREG(info.st_mode)):
                raise ValueError("Cartridge folder contains a symbolic link, junction or special file.")
    try:
        with (destination / "manifest.json").open("rb") as source:
            content = source.read(65_537)
        manifest = json.loads(content.decode("utf-8")) if len(content) <= 65_536 else None
    except (OSError, ValueError, RecursionError) as exc:
        raise ValueError(error) from exc
    if (not isinstance(manifest, dict) or manifest.get("format_version") != "2.0"
            or manifest.get("story_id") != story_id):
        raise ValueError(error)


_EXPORT_LOCK = Lock()


def write_cartridge_directory(project: StoryProject, parent_dir: Path, *, project_voices_dir=None, library_dir=None) -> Path:
    files = build_cartridge_files(project, project_voices_dir=project_voices_dir, library_dir=library_dir)
    parent = checked_local_directory(parent_dir)
    destination = parent / _folder_name(files)
    with _EXPORT_LOCK:
        temporary = Path(mkdtemp(prefix=".fingal-export-", dir=parent))
        staging, backup = temporary / "cartridge", temporary / "previous"
        retain_backup = False
        try:
            for relative, data in files.items():
                path = staging / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
            checked_local_directory(parent)
            if os.path.lexists(destination):
                _verify_destination(destination, json.loads(files["manifest.json"])["story_id"])
                destination.rename(backup)
            try:
                staging.rename(destination)
            except OSError:
                if backup.exists():
                    try:
                        backup.rename(destination)
                    except OSError as exc:
                        retain_backup = True
                        raise ValueError(f"Could not restore the previous cartridge. It is preserved at {backup}.") from exc
                raise
        finally:
            if not retain_backup:
                shutil.rmtree(temporary)
    return destination
