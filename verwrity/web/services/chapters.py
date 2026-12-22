"""Shared scene order and chapter edits for the sidebar and both storyboards."""

from dataclasses import asdict
from hashlib import sha256
import json

from flask import request

from verwrity.domain.chapters import read_chapters
from verwrity.project.drafts import DraftConflict


def chapter_base(project):
    state = [str(project.project_id), [str(scene.id) for scene in project.current_scenes()],
             [asdict(chapter) for chapter in project.chapters]]
    return sha256(json.dumps(state).encode()).hexdigest()


def apply_board_order(project, ordered):
    """Call only after checking the order is a permutation of current scenes."""
    if "chapters" in request.form:
        if request.form.get("chapter_base") != chapter_base(project):
            raise DraftConflict("Chapter boundaries or scene order changed. Reopen the storyboard.")
        project.chapters = read_chapters(json.loads(request.form["chapters"]), len(ordered))
    reordered = iter(ordered)
    project.scenes = [next(reordered) if not scene.historical else scene for scene in project.scenes]
