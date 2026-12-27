"""Private, same-origin writing history for documents in the active project."""

from flask import Blueprint, current_app, jsonify, request
from uuid import uuid4

from verwrity.project.drafts import DraftConflict
from verwrity.project.files import PROJECT_LOCK
from verwrity.project.writing_history import WritingHistory, documents
from verwrity.web.services.workspace import active_store

history = Blueprint("writing_history", __name__)


def repository(project_id):
    config = current_app.config
    directory = config["PROJECT_LIBRARY"]._user_dir(config["USER_ID"])
    return WritingHistory(directory, project_id)


def record_activity(project, kinds):
    try:
        repository(project.project_id).record_activity(kinds)
    except OSError:
        # Never turn a successful draft save into a conflict on retry.
        current_app.logger.warning("Could not record project activity.", exc_info=True)


@history.route("/writing-history/overview", defaults={"kind": "overview"}, methods=["GET", "POST"])
@history.route("/writing-history/project", methods=["GET", "POST"])
@history.route("/writing-history/<kind>/<uuid:identity>", methods=["GET", "POST"])
def document(kind=None, identity=None):
    try:
        data = request.get_json(silent=True) if request.method == "POST" else None
        with PROJECT_LOCK:
            project = active_store().get()
            if request.headers.get("X-Verwrity-Project-Id") != str(project.project_id):
                raise DraftConflict("The project changed. Reopen your draft.")
            store = repository(project.project_id)
            if kind == "overview" and identity is None:
                if request.method == "POST":
                    if not isinstance(data, dict) or not isinstance(data.get("eraseActivity"), str):
                        raise ValueError("Missing project activity revision.")
                    store.update("activity", data["eraseActivity"], str(uuid4()), None)
                return jsonify(store.overview(project)), 200, {"Cache-Control": "no-store"}
            if kind is None:
                enabled = None
                if request.method == "POST":
                    if not isinstance(data, dict) or set(data) != {"enabled"} or type(data["enabled"]) is not bool:
                        raise ValueError("Choose whether to record this project.")
                    enabled = data["enabled"]
                return jsonify(enabled=store.project_recording(enabled)), 200, {"Cache-Control": "no-store"}
            doc = f"{kind}/{identity}"
            if doc not in documents(project):
                # A newly created assignment may still be waiting for its first autosave.
                if request.method == "GET" and kind == "essay":
                    return jsonify(head=None, events=[], project=store.project_recording()), 200, {"Cache-Control": "no-store"}
                raise DraftConflict("Save this document before recording its history.")
            if request.method == "GET":
                result = store.read(doc, full=request.args.get("head") != "1")
            else:
                if (not isinstance(data, dict) or set(data) - {"automatic"} != {"expected", "token", "events"}
                        or type(data.get("automatic", False)) is not bool):
                    raise ValueError("Invalid writing history request.")
                result = {"head": store.update(doc, **data)}
        return jsonify(result), 200, {"Cache-Control": "no-store"}
    except DraftConflict:
        raise
    except (ValueError, RecursionError):
        return jsonify(error="Invalid writing history. Your draft is separate."), 400
    except OSError:
        return jsonify(error="Can't access writing history. Check the project folder and free space."), 503
