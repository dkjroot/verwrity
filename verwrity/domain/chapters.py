"""Chapter boundaries in current scene order. Historical scenes occupy no slot."""

from dataclasses import dataclass, replace


@dataclass(frozen=True, slots=True)
class Chapter:
    title: str
    first: int
    last: int


def read_chapters(data, scene_count):
    """Validate inclusive, zero-based ranges in manuscript order. Gaps are allowed."""
    if not isinstance(data, list):
        raise ValueError("Expected a list of chapters.")
    chapters = []
    for item in data:
        if not isinstance(item, dict) or set(item) != {"title", "first", "last"}:
            raise ValueError("Invalid chapter.")
        chapter = Chapter(**item)
        if (not isinstance(chapter.title, str) or not chapter.title.strip()
                or len(chapter.title) > 240 or len(chapter.title.splitlines()) != 1
                or any(ord(c) < 32 for c in chapter.title)):
            raise ValueError("Give each chapter a title of up to 240 characters.")
        if (type(chapter.first) is not int or type(chapter.last) is not int
                or not 0 <= chapter.first <= chapter.last < scene_count
                or chapters and chapter.first <= chapters[-1].last):
            raise ValueError("Chapters must cover one or more consecutive scenes without overlapping.")
        chapters.append(replace(chapter, title=chapter.title.strip()))
    return chapters


def remove_slot(project, scene):
    index = project.current_scenes().index(scene)
    project.chapters = [
        replace(c, first=c.first - (index < c.first), last=c.last - (index <= c.last))
        for c in project.chapters if not c.first == index == c.last
    ]


def insert_slot(project, scene, *, split=False):
    """A split continues the original chapter. A restore inside a chapter rejoins it."""
    index = project.current_scenes().index(scene)
    project.chapters = [
        replace(c, first=c.first + (index <= c.first), last=c.last + (index <= c.last + int(split)))
        for c in project.chapters
    ]
