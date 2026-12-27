"""Project library, archive, and draft routes."""

from copy import deepcopy
from io import BytesIO
from uuid import UUID, uuid4

from flask import Blueprint, current_app, flash, jsonify, redirect, render_template, request, send_file, session, url_for

from verwrity.domain.story import Scene, StoryProject
from verwrity.domain.dialogue import characters
from verwrity.domain.project_features import ProjectFeatures
from verwrity.project.archive import ARCHIVE_VERSION, ArchiveVersionError, archive_identity, import_project
from verwrity.project.files import PROJECT_LOCK
from verwrity.project.drafts import DraftConflict
from verwrity.project.exercises import ExerciseShelf, exercise_scene
from verwrity.web.services.project_upgrade import upgraded_copy
from verwrity.web.routes.study import portable, root
from verwrity.web.routes.writing_history import repository as writing_history
from verwrity.domain.study import attachments
from verwrity.project.sources import source_path
from verwrity.project.writing_history import documents
from verwrity.project.manuscript_import import MAX_IMPORT_BYTES, import_manuscript
from verwrity.web.services.workspace import active_store, draft_repository, sync_active_scene, workspace_context


project_blueprint = Blueprint("projects", __name__)


@project_blueprint.get("/project/gym/cast")
def exercise_cast():
    """Explicit, read-only lookup. No scene prose, wiki bodies or inferred cast."""
    project = active_store().get()
    if request.headers.get("X-Verwrity-Project-Id") != str(project.project_id):
        raise DraftConflict("The desk changed. Type names or leave them blank.")
    scene_id = request.headers.get("X-Verwrity-Scene-Id")
    scene = next((s for s in project.current_scenes() if str(s.id) == scene_id), None)
    response = jsonify(
        pages=characters(project),
        viewpoint=scene.metadata.pov_character if scene else "",
        narrator=scene.metadata.narrator if scene else "",
    )
    response.headers["Cache-Control"] = "no-store"
    return response


@project_blueprint.route("/project/gym/loved", methods=["GET", "POST"])
def loved_exercises():
    config = current_app.config
    user = config["USER_ID"]
    shelf = ExerciseShelf(config["PROJECT_LIBRARY"], draft_repository(), user)
    active = active_store().get().project_id
    if request.headers.get("X-Verwrity-Project-Id") != str(active):
        raise DraftConflict("The desk changed in another tab. Copy your writing before reopening.")
    if request.method == "POST":
        scene = exercise_scene(request.get_json(silent=True))
        elsewhere = any(owner == user and store.get().project_id == shelf.identity
                        for (owner, _), store in config["PROJECT_STORES"].items())
        shelf.keep(scene, active, elsewhere)
        response = jsonify(id=str(scene.id))
    else:
        try:
            response = jsonify(entries=shelf.loved())
        except OSError:
            return jsonify(error="Could not read Writing Exercises."), 503
    response.headers["Cache-Control"] = "no-store"
    return response


@project_blueprint.route("/project/features", methods=["GET", "POST"])
def project_features():
    store = active_store()
    project = store.get()
    changed = False
    if request.method == "POST":
        if request.headers.get("X-Verwrity-Project-Id") != str(project.project_id):
            raise DraftConflict("The active project changed. Reopen project features before saving.")
        data = request.get_json(silent=True)
        if not isinstance(data, dict) or set(data) != {"features", "expected_features"}:
            raise ValueError("Expected project features and their previous values")
        features = ProjectFeatures.from_dict(data["features"])
        expected = ProjectFeatures.from_dict(data["expected_features"])
        if expected != project.features:
            raise DraftConflict("Project features changed elsewhere. Reopen settings to review them.")
        changed = features != project.features
        if changed:
            # This mutation never synchronizes or replaces the editor's prose buffer.
            project.features = features
            store.commit()
    response = jsonify(project_id=str(project.project_id), features=project.features.as_dict(), changed=changed)
    response.headers["Cache-Control"] = "no-store"
    return response


@project_blueprint.post("/project/library-save")
def library_save_project():
    current_app.logger.info("Project: synchronizing editor and saving named archive")
    store = active_store()
    project = store.get()
    sync_active_scene(project)
    project.title = request.form.get("project_title", "").strip() or "Untitled story"
    store.commit()
    destination = current_app.config["PROJECT_LIBRARY"].save(current_app.config["USER_ID"], project)
    store.acknowledge_recovery()
    session.pop("recovered_project_needs_named_save", None)
    session["has_chosen_project"] = True
    flash(f"Project saved as {destination.name}.", "success")
    if request.accept_mimetypes.best == "application/json":
        return jsonify({"redirect": url_for("workspace.index"), "filename": destination.name})
    return redirect(url_for("workspace.index"))


@project_blueprint.post("/project/duplicate")
def duplicate_project():
    current_app.logger.info("Project: creating a separate archive and identity")
    project = active_store().get()
    sync_active_scene(project)
    title = request.form.get("duplicate_title", "").strip() or f"Copy of {project.title}"
    destination = current_app.config["PROJECT_LIBRARY"].duplicate(current_app.config["USER_ID"], project, title)
    flash(f"Project duplicated as {destination.name}.", "success")
    return redirect(url_for("workspace.index"))


def archive_error(exc):
    if request.accept_mimetypes.best == "application/json":
        if isinstance(exc, ArchiveVersionError) and 0 < exc.version < ARCHIVE_VERSION:
            return jsonify(upgrade=exc.version, current=ARCHIVE_VERSION,
                           url=url_for("projects.upgrade_project")), 409
        return jsonify(error=str(exc)), 400
    return render_template("workspace.html", **workspace_context(), error=str(exc)), 400


def opened_project():
    session.pop("recovered_project_needs_named_save", None)
    session["has_chosen_project"] = True
    if request.accept_mimetypes.best == "application/json":
        return jsonify(redirect=url_for("workspace.index"))
    return redirect(url_for("workspace.index"))


@project_blueprint.post("/project/library-open")
def library_open_project():
    current_app.logger.info("Project: loading named archive")
    filename = request.form.get("project_filename", "")
    try:
        project = current_app.config["PROJECT_LIBRARY"].load(current_app.config["USER_ID"], filename)
    except ArchiveVersionError as exc:
        return archive_error(exc)
    except (ValueError, OSError) as error:
        current_app.logger.warning("Project: named archive could not be loaded (%s)", type(error).__name__)
        if request.accept_mimetypes.best == "application/json":
            return jsonify(error="Choose a readable project from the library."), 400
        return redirect(url_for("workspace.index"))
    active_store().open(project)
    return opened_project()


def open_independent_copy(project, histories, *, upgraded=False):
    """Publish a new named project with its own drafts and private history."""
    config = current_app.config
    project.project_id = uuid4()
    project.title = project.title + " - upgraded" if upgraded else "Copy of " + project.title
    with writing_history(project.project_id).restoring(project, histories) as restored:
        destination = config["PROJECT_LIBRARY"].save(config["USER_ID"], project)
    active_store().open(project)
    session["project_id"] = str(project.project_id)
    session.pop("active_scene_id", None)
    message = f"Saved as {destination.name}. The original is unchanged."
    if restored:
        message += " Private writing history was restored with recording paused."
    flash(message, "success")
    return opened_project()


@project_blueprint.post("/project/upgrade")
def upgrade_project():
    """Open a new library copy. Never replace the backup's newer working draft."""
    expected = request.headers.get("X-Verwrity-Project-Id")
    store = active_store()
    if expected != str(store.get().project_id):
        raise DraftConflict("The active project changed. Choose the file again.")
    library, user = current_app.config["PROJECT_LIBRARY"], current_app.config["USER_ID"]
    try:
        version = request.form.get("upgrade_version")
        upload = request.files.get("project_file")
        if upload is not None:
            project, histories = upgraded_copy(upload.stream, version)
        else:
            path = library.project_path(user, request.form.get("project_filename", ""))
            with path.open("rb") as source:
                project, histories = upgraded_copy(source, version)
        with PROJECT_LOCK:
            if expected != str(store.get().project_id):
                raise DraftConflict("The active project changed during conversion. Choose the file again.")
            return open_independent_copy(project, histories, upgraded=True)
    except DraftConflict:
        raise
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    except OSError:
        return jsonify(error="Could not create the upgraded copy. Check free space and the library folder."), 503


@project_blueprint.post("/project/recovery/open")
def open_recovery_project():
    try:
        project_id = UUID(request.form.get("project_id", ""))
    except ValueError:
        return redirect(url_for("workspace.index"))
    recovery = draft_repository().latest(project_id)
    if recovery:
        store = active_store()
        store.open(recovery.project)
        store.recovered_from_disk = True
        session.pop("active_scene_id", None)
    return redirect(url_for("workspace.index"))


@project_blueprint.post("/project/new")
def new_project():
    current_app.logger.info("Project: creating named project with initial scene")
    title = request.form.get("project_title", "").strip() or "Untitled story"
    if len(title) > 500:
        raise ValueError("Enter a project name up to 500 characters")
    scene = Scene(uuid4(), "Scene 1", "", "")
    project = StoryProject(title, scenes=[scene])
    # Publish the named file before switching the active working copy. A failed
    # library write must leave the previous project selected and recoverable.
    current_app.config["PROJECT_LIBRARY"].save(current_app.config["USER_ID"], project)
    active_store().replace(project)
    session.pop("recovered_project_needs_named_save", None)
    session["active_scene_id"] = str(scene.id)
    flash("New project saved. Scene 1 is ready to write.", "success")
    session["has_chosen_project"] = True
    return redirect(url_for("workspace.index"))


@project_blueprint.post("/project/import-manuscript")
def import_manuscript_project():
    upload = request.files.get("manuscript_file")
    if upload is None or not upload.filename:
        raise ValueError("Choose a manuscript file to import.")
    try:
        project = import_manuscript(upload.stream.read(MAX_IMPORT_BYTES + 1), upload.filename,
            split_mode=request.form.get("split_mode", "chapters_and_scenes"),
            unwrap_lines="unwrap_lines" in request.form,
            project_title=request.form.get("project_title", ""))
        destination = current_app.config["PROJECT_LIBRARY"].save(current_app.config["USER_ID"], project)
    except ValueError as exc:
        if request.accept_mimetypes.best == "application/json":
            return jsonify(error=str(exc)), 400
        return render_template("workspace.html", **workspace_context(), error=str(exc)), 400
    active_store().replace(project)
    session.pop("recovered_project_needs_named_save", None)
    session["active_scene_id"] = str(project.scenes[0].id)
    session["has_chosen_project"] = True
    count = len(project.scenes)
    flash(f"Imported {count} {'scene' if count == 1 else 'scenes'} as {destination.name}.", "success")
    return redirect(url_for("workspace.index"))


@project_blueprint.post("/project/save")
def save_project():
    current_app.logger.info("Project: synchronizing editor and exporting portable archive")
    project = active_store().get()
    sync_active_scene(project)
    project.title = request.form.get("project_title", "").strip() or "Untitled story"
    omit = request.form.get("omit") == "1"
    if request.form.get("private_history") == "1":
        if request.headers.get("X-Verwrity-Project-Id") != str(project.project_id):
            raise DraftConflict("Reopen your project before backing up writing history.")
        return portable(project, omit, histories=writing_history(project.project_id).backup(project))
    if request.accept_mimetypes.best == "application/json":
        if not omit and any(not source_path(root(), key).exists() for key in attachments(project.study)):
            raise ValueError("Relink missing sources or choose an export without source files.")
        return jsonify(url=url_for("study.download", identity=project.project_id, omit=int(omit)))
    return portable(project, omit)


def known_project(identity):
    config = current_app.config
    user = config["USER_ID"]
    return (any(owner == user and store.get().project_id == identity
                for (owner, _), store in config["PROJECT_STORES"].items())
            or draft_repository().has_snapshots(identity)
            or writing_history(identity).path.exists()
            or config["PROJECT_LIBRARY"].contains_project(user, identity))


@project_blueprint.post("/project/open")
def open_project():
    current_app.logger.info("Project: validating imported archive")
    upload = request.files.get("project_file")
    if upload is None or not upload.filename:
        return redirect(url_for("workspace.index"))
    try:
        # Check before installing attached papers, writing history or rotating drafts.
        identity = archive_identity(upload.stream)
        action = request.form.get("import_action", "")
        active = active_store().get()
        if action and (action not in {"copy", "history"}
                       or request.form.get("backup_id") != str(identity)
                       or request.headers.get("X-Verwrity-Project-Id") != str(active.project_id)):
            raise DraftConflict("The project or backup changed. Choose the ZIP again.")
        conflict = not action and known_project(identity)
        histories = {}
        project = import_project(upload.stream, originals=None if conflict or action == "history" else root(),
                                 histories=histories)
        if conflict:
            return jsonify(conflict=True, backup_id=str(identity), title=project.title,
                           history_only=bool(histories) and identity == active.project_id,
                           error="This project already exists. Open the backup as a separate copy."), 409
        if action == "copy":
            return open_independent_copy(project, histories)
        if action == "history":
            if identity != active.project_id or not histories:
                raise DraftConflict("Choose a private backup of the open project.")
            available = documents(active) | {"activity"}
            matching = {key: events for key, events in histories.items() if key in available}
            with writing_history(identity).restoring(active, matching) as restored:
                flash(f"Restored {restored} missing histories with recording paused. "
                      "Your writing and existing histories are unchanged.", "success")
            return jsonify(redirect=url_for("workspace.index"))
        with writing_history(project.project_id).restoring(project, histories) as restored:
            active_store().replace(project)
        if histories:
            flash(f"Restored {restored} private histories, paused. Existing histories were kept.", "success")
    except DraftConflict:
        raise
    except ValueError as exc:
        current_app.logger.warning("Project: imported archive rejected (%s)", type(exc).__name__)
        return archive_error(exc)
    return opened_project()


@project_blueprint.post("/project/recovery/continue")
def continue_recovered_project():
    current_app.logger.info("Project: continuing recovered draft")
    store = active_store()
    store.acknowledge_recovery()
    session["recovered_project_needs_named_save"] = True
    session["has_chosen_project"] = True
    return redirect(url_for("workspace.index"))


@project_blueprint.post("/project/recovery/discard")
def discard_recovered_project():
    current_app.logger.info("Project: restoring saved project or blank project after discarding draft")
    filename = request.form.get("saved_project_filename", "")
    project = StoryProject("Untitled story")
    if filename:
        try:
            project = current_app.config["PROJECT_LIBRARY"].load(current_app.config["USER_ID"], filename)
        except (ValueError, OSError) as error:
            current_app.logger.warning("Project: saved archive could not be restored; recovered draft retained (%s)", type(error).__name__)
            flash("The saved project could not be opened; the recovered draft is still available.", "error")
            return redirect(url_for("workspace.index"))
    store = active_store()
    recovered_id = store.get().project_id
    store.replace(project)
    # Publish a readable replacement before removing discarded recovery files.
    if store.drafts:
        store.drafts.discard(recovered_id, keep_current=project.project_id == recovered_id)
    session.pop("recovered_project_needs_named_save", None)
    session.pop("active_scene_id", None)
    session["has_chosen_project"] = True
    flash("Recovered changes discarded." if filename else "Recovered draft discarded; a blank project is ready.", "success")
    return redirect(url_for("workspace.index"))


@project_blueprint.post("/project/manuscript.txt")
def download_manuscript():
    from verwrity.project.manuscript_export import plain_manuscript
    from verwrity.project.archive import safe_filename
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValueError("Expected a manuscript snapshot")
    include_scene_details = data.get("include_scene_details", True)
    if not isinstance(include_scene_details, bool):
        raise ValueError("Choose whether to include scene titles and descriptions")
    project, _ = _manuscript_snapshot(data)
    response = send_file(BytesIO(plain_manuscript(project, include_scene_details=include_scene_details).encode("utf-8")), mimetype="text/plain",
                         as_attachment=True, download_name=safe_filename(project.title) + ".txt")
    response.headers["Cache-Control"] = "no-store"
    return response


@project_blueprint.post("/project/print-snapshot")
def print_snapshot():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.get("scope") not in ("scene", "manuscript"):
        raise ValueError("Choose a scene or the whole manuscript to print.")
    project, scene = _manuscript_snapshot(data)
    if data["scope"] == "scene":
        if scene is None:
            raise ValueError("Choose a scene to print.")
        scenes = [scene]
    else:
        scenes = project.current_scenes()
    if not any(item.text.strip() for item in scenes):
        raise ValueError("There is no manuscript text to print.")
    response = jsonify(title=project.title, scenes=[{"title": item.title, "text": item.text} for item in scenes])
    response.headers["Cache-Control"] = "no-store"
    return response


def _manuscript_snapshot(data):
    """Overlay the current editor buffer on a disposable copy for output."""
    from verwrity.web.services.workspace import scene_source_hash

    project = deepcopy(active_store().get())
    if request.headers.get("X-Verwrity-Project-Id") != str(project.project_id):
        raise DraftConflict("The active project changed. Reopen the manuscript.")
    scene = None
    scene_id = data.get("scene_id")
    if scene_id:
        scene = project.scene(UUID(scene_id))
        if (scene is None or scene.historical or data.get("source_hash") != scene_source_hash(scene)
                or not isinstance(data.get("text"), str)):
            raise DraftConflict("The source scene changed. Your editor buffer is kept here")
        scene.text = data["text"]
    return project, scene
