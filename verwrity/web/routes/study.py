"""Project-scoped study workspace, attachment storage and portable downloads."""
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryFile
from shutil import disk_usage
from uuid import uuid4

from flask import Blueprint, abort, current_app, request, send_file

from verwrity.domain.study import attachments, read_study, study_base
from verwrity.ai.llm import _is_loopback, LLMRequestError, LLMConfigurationError
from verwrity.ai.study import prompt_for, response_for
from verwrity.project.archive import write_project
from verwrity.project.study_reader import read_page, search_pages
from verwrity.project.drafts import DraftConflict
from verwrity.project.files import PROJECT_LOCK
from verwrity.project.sources import store_original, source_path
from verwrity.web.services.workspace import active_store
from verwrity.project.writing_history import research_changes
from verwrity.web.routes.writing_history import record_activity

study = Blueprint("study", __name__)


def root():
    cfg = current_app.config
    return cfg["PROJECT_LIBRARY"]._user_dir(cfg["USER_ID"]) / ".study-files"


@study.route("/study/tutor", methods=["GET", "POST"])
def tutor():
    with PROJECT_LOCK:
        project = workspace()
        if not project.features.study_mode or project.study.get("settings",{}).get("noAI"):
            return {"error":"Tutor switched off in Today."}, 403
    settings = current_app.extensions["ai_settings"].load(current_app.config["USER_ID"])["llm"]
    remote = not _is_loopback(settings["endpoint"])
    if request.method == "GET":
        return {"remote": remote, "endpoint": settings["endpoint"], "model": settings["model"]}
    data = request.get_json()
    if not isinstance(data, dict) or not settings["model"]:
        return {"error": "Choose a language model in Settings → AI Models first."}, 400
    if data.get("endpoint") != settings["endpoint"] or data.get("model") != settings["model"]:
        return {"error": "Model settings changed. Review the destination again."}, 409
    if remote and (settings["remote_consent_endpoint"] != settings["endpoint"]
                   or data.get("consent") is not True):
        return {"error": "Confirm this exact endpoint in AI Models and before this request."}, 403
    try:
        material = data.get("material")
        prompt = prompt_for(data.get("mode"), data.get("question"), material)
        client = current_app.extensions["llm_registry"].get(settings["standard"])
        raw = client.complete(settings["endpoint"], settings["model"], settings["token"], prompt)
        return response_for(raw, material)
    except (ValueError, LLMRequestError, LLMConfigurationError) as error:
        return {"error": str(error)}, 400


def workspace():
    project = active_store().get()
    expected = request.headers.get("X-Verwrity-Project-Id") or request.args.get("project")
    if expected != str(project.project_id):
        raise DraftConflict("The project changed. Reopen the project.")
    return project


def source_record(identity):
    source = next((s for s in workspace().study.get("sources", []) if s["id"] == str(identity)), None)
    if not source or not source.get("hash"):
        abort(404)
    return source, source_path(root(), source["hash"])


@study.get("/study")
def read():
    with PROJECT_LOCK:
        data = deepcopy(workspace().study)
    missing = [key for key in attachments(data) if not source_path(root(), key).exists()]
    return {"data": data, "base": study_base(data), "missing": missing,
            "free": disk_usage(root().parent).free}, {"Cache-Control": "no-store"}


@study.post("/study/save")
def save():
    project = workspace()
    req = request.get_json()
    if not isinstance(req, dict):
        raise ValueError("Invalid study changes.")
    data = read_study(req.get("data"))
    if data != project.study:
        if req.get("base") != study_base(project.study):
            raise DraftConflict("Study changed in another tab. Save a copy of your edits before reloading.")
        existing = attachments(project.study)
        for key, size in attachments(data).items():
            if existing.get(key) != size and source_path(root(), key).stat().st_size != size:
                raise ValueError("Reattach the original file.")
        changes = research_changes(project.study, data)
        project.study = data
        active_store().commit()
        record_activity(project, changes)
    return {"base": study_base(data)}


@study.post("/study/original")
def upload():
    # A slow upload never holds the project lock. The later save owns publication.
    with PROJECT_LOCK:
        workspace()
    item = request.files.get("file")
    if not item or not item.filename:
        return {"error": "Choose a source."}, 400
    name = Path(item.filename.replace("\\", "/")).name
    try:
        key, size = store_original(root(), item.stream)
    except (OSError, ValueError):
        return {"error": "Could not keep the file. Check free space and the library folder."}, 400
    return {"id": str(uuid4()), "title": Path(name).stem or name, "file": name, "hash": key, "size": size}


@study.get("/study/page/<uuid:identity>/<int:index>")
def page(identity, index):
    record, path = source_record(identity)
    try:
        return read_page(record, path, index), {"Cache-Control": "no-store"}
    except Exception:
        return {"error": "Page unavailable. Check the original, format, password protection and reader dependencies."}, 400


def clipped_region(key):
    from base64 import b64decode
    from io import BytesIO
    from PIL import Image
    mark = next((m for m in workspace().study.get("marks",[]) if m["id"] == key), None)
    part = next((p for p in mark["parts"] if p.get("region") and p["rects"]),None) if mark else None
    if not part:
        abort(404)
    source,path = source_record(mark["source"])
    page = read_page(source,path,part["page"])
    x,y,w,h = part["rects"][0]
    result = BytesIO()
    with Image.open(BytesIO(b64decode(page["image"]))) as image:
        # Encode just the visible pixels. Do not embed the full page or original metadata.
        bounds = (round(max(0,x)*image.width),round(max(0,y)*image.height),
                  round(min(1,x+w)*image.width),round(min(1,y+h)*image.height))
        image.crop(bounds).save(result,format="PNG")
    result.seek(0)
    return result


@study.get("/study/figure/<uuid:identity>")
def figure(identity):
    return send_file(clipped_region(str(identity)),mimetype="image/png")


@study.post("/study/submission")
def submission():
    from verwrity.project.submission import word_document
    workspace()
    data = request.get_json()
    figures = {int(line):clipped_region(key) for line,key in data.get("figures",{}).items()}
    return send_file(word_document(data["title"],data["body"],data["notes"],data["references"],figures),
                     download_name="Submission.docx",as_attachment=True)


@study.post("/study/references")
def references():
    from verwrity.project import references as refs
    workspace()
    req = request.get_json()
    try:
        if req["action"] == "import":
            return {"records":refs.parse_records(req["format"],req["text"])}
        if req["action"] == "export":
            return {"text":refs.exchange(req["format"],req["records"])}
        return refs.format_citations(req)
    except Exception:
        return {"error":"Check the reference data, installed citation tools and CSL style ID."}, 400


@study.post("/study/search/<uuid:identity>/<int:index>")
def search(identity, index):
    record, path = source_record(identity)
    try:
        return search_pages(record, path, index, request.get_json()["words"])
    except Exception:
        return {"check": True, "hits": []}


@study.get("/study/original/<uuid:identity>")
def original(identity):
    record, path = source_record(identity)
    return send_file(path, download_name=record["file"], as_attachment=True,
                     mimetype="application/octet-stream", conditional=True)


def portable(project, omit=False, *, histories=None):
    output = TemporaryFile()
    try:
        filename = write_project(project, output, originals=root(), omit=omit, histories=histories)
        if histories is not None:
            filename = filename.removesuffix(".verwrity.zip") + " - PRIVATE.verwrity.zip"
        response = send_file(output, as_attachment=True, download_name=filename, mimetype="application/zip")
        response.headers["Cache-Control"] = "no-store"
        return response
    except Exception:
        output.close()
        raise


@study.get("/project/download/<uuid:identity>")
def download(identity):
    with PROJECT_LOCK:
        project = deepcopy(active_store().get())
        if project.project_id != identity:
            abort(409)
    try:
        return portable(project, request.args.get("omit") == "1")
    except (OSError, ValueError):
        return "The backup could not be written. Check storage and missing source files.", 503
