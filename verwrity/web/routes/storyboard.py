"""Persistence routes for the editable storyboard grid."""

from uuid import UUID, uuid4

from flask import Blueprint, redirect, request, url_for

from verwrity.domain.story import StoryboardColumn
from verwrity.domain.planning import planning_base, read_plans
from verwrity.project.drafts import DraftConflict
from verwrity.web.services.chapters import apply_board_order
from verwrity.web.services.workspace import active_store
from verwrity.web.routes.writing_history import record_activity


storyboard_blueprint = Blueprint("storyboard", __name__)


@storyboard_blueprint.post("/planning/save")
def save_plans():
    store = active_store()
    project = store.get()
    data = request.get_json()
    if not isinstance(data, dict) or not request.headers.get("X-Verwrity-Project-Id"):
        raise ValueError("Missing planning data or project.")
    plans = read_plans(data.get("plans"))
    # A lost response can cause a retry of an already committed revision.
    if plans != project.plans:
        if data.get("base") != planning_base(project.plans):
            raise DraftConflict("Plans changed in another tab. Copy your changes before reloading.")
        project.plans = plans
        store.commit()
        record_activity(project, ["Planning board saved"])
    return {"base": planning_base(project.plans)}


@storyboard_blueprint.post("/storyboard/chapters")
def save_chapters():
    store = active_store()
    project = store.get()
    current = {str(scene.id): scene for scene in project.current_scenes()}
    order = request.form.getlist("scene_id")
    if (not request.form.get("chapter_base") or not request.form.get("chapters")
            or len(order) != len(current) or set(order) != current.keys()):
        raise ValueError("Reopen the storyboard before changing chapters.")
    apply_board_order(project, [current[key] for key in order])
    store.commit()
    return redirect(url_for("workspace.index"))


@storyboard_blueprint.post("/storyboard/grid/save")
def save_grid():
    store = active_store()
    project = store.get()
    scenes = project.current_scenes()
    columns = project.storyboard_columns
    try:
        scene_ids = [UUID(value) for value in request.form.getlist("scene_id")]
        column_ids = [UUID(value) for value in request.form.getlist("column_id")]
    except ValueError:
        scene_ids, column_ids = [], []

    valid_scenes = len(scene_ids) == len(scenes) and set(scene_ids) == {scene.id for scene in scenes}
    valid_columns = len(column_ids) == len(columns) and set(column_ids) == {column.id for column in columns}
    if valid_scenes and valid_columns:
        by_id = {scene.id: scene for scene in scenes}
        apply_board_order(project, [by_id[key] for key in scene_ids])
        for scene in scenes:
            title = request.form.get(f"scene_title_{scene.id}", scene.title).strip()
            scene.title = title or scene.title
            scene.summary = request.form.get(f"scene_summary_{scene.id}", scene.summary).strip()
            for column in columns:
                project.set_storyboard_value(
                    scene.id,
                    column.id,
                    request.form.get(f"cell_{scene.id}_{column.id}", "").strip(),
                )
        for column in columns:
            title = request.form.get(f"column_title_{column.id}", column.title).strip()
            column.title = title or column.title

        intent = request.form.get("intent", "return")
        if intent == "add_column":
            title = request.form.get("new_column_title", "").strip()
            if title:
                project.storyboard_columns.append(StoryboardColumn(uuid4(), title))
        elif intent == "delete_column":
            try:
                column_id = UUID(request.form.get("delete_column_id", ""))
            except ValueError:
                column_id = None
            if column_id and any(column.id == column_id for column in columns):
                project.storyboard_columns = [column for column in columns if column.id != column_id]
                project.storyboard_cells = {
                    key: value for key, value in project.storyboard_cells.items()
                    if key[1] != column_id
                }
        store.commit()

        if intent == "view_notes":
            return redirect(url_for("workspace.storyboard", view="notes"))
        if intent != "return":
            return redirect(url_for("workspace.storyboard", view="grid"))
    return redirect(url_for("workspace.index"))
