"""Fingal Studio workspace, review-only AI suggestions and cartridge export."""

from copy import deepcopy
from dataclasses import replace
from hashlib import sha256
from io import BytesIO
from ipaddress import ip_address
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request, send_file

from verwrity.ai.fingal_dramaturg import compile_prep_notes, suggest_questions
from verwrity.ai.fingal_setup import suggest_setup
from verwrity.ai.llm import LLMRequestError, LLMTimeoutError, _is_loopback
from verwrity.ai.fingal_voices import (
    KOKORO_VOICES, MAX_VOICE_BYTES, POCKET_PRESETS, audition_speech, audition_tts_available,
    list_voice_library, read_voice_sample, save_project_voice,
)
from verwrity.project.fingal_casting import discover_cast, suggest_casting
from verwrity.domain.fingal_studio import FingalStudio, checked_text, slug
from verwrity.project.drafts import DraftConflict
from verwrity.project.files import PROJECT_LOCK, checked_local_directory
from verwrity.project.fingal_cartridge import (
    DEFAULT_INVITATION, DEFAULT_PREP_NOTES, chapter_projection, chapter_scenes, chapter_source_hash, default_handover,
    export_cartridge_zip, handover_options, json_file, write_cartridge_directory,
)
from verwrity.web.services.workspace import active_store


fingal_blueprint = Blueprint("fingal_studio", __name__, url_prefix="/project/fingal-studio")


def _checked_project(store):
    store.ensure_current()
    project = store.get()
    if request.headers.get("X-Verwrity-Project-Id") != str(project.project_id):
        raise DraftConflict("The active project changed. Reopen Fingal Studio.")
    return project


def _revision(project):
    return sha256(json_file([project.title, project.fingal_studio.as_dict(),
        [[str(scene.id), scene.title, scene.text] for scene in project.current_scenes()]])).hexdigest()


def _llm_settings():
    return current_app.extensions["ai_settings"].load(current_app.config["USER_ID"])["llm"]


def _local_request():
    try:
        return ip_address(request.remote_addr or "").is_loopback and _is_loopback(request.host_url)
    except ValueError:
        return False


def _review_chapters(saved, defaults):
    """Retain saved headings and ordered groups when the manuscript's scene list changes."""
    by_scene = {key: chapter for chapter in saved for key in chapter.scene_ids}
    used_ids = {chapter.act_id for chapter in saved}
    chapters, retained = [], set()
    previous = None
    for default in defaults:
        key = default.scene_ids[0]
        source = by_scene.get(key)
        if source is not None and source == previous:
            chapters[-1]["scene_ids"].append(str(key))
        elif source is not None and source.act_id not in retained:
            chapters.append({**source.as_dict(), "scene_ids": [str(key)]})
            retained.add(source.act_id)
        else:
            chapter = default.as_dict()
            if default.act_id in used_ids:
                chapter["act_id"] = f"act_{key.hex}"
            chapters.append(chapter)
        previous = source
    return chapters


def _studio_response(project):
    studio = project.fingal_studio
    scenes = [scene for scene in project.current_scenes() if scene.text.strip()]
    defaults = chapter_projection(project)
    scene_ids = [str(scene.id) for scene in scenes]
    saved_ids = [str(key) for chapter in studio.chapters for key in chapter.scene_ids]
    grouping_changed = bool(studio.chapters) and saved_ids != scene_ids
    chapters = _review_chapters(studio.chapters, defaults) if grouping_changed else [
        chapter.as_dict() for chapter in studio.chapters or defaults]
    opening = scenes[0] if scenes else None
    text = opening.text if opening else ""
    settings = studio.as_dict()
    if grouping_changed and saved_ids and scene_ids and saved_ids[0] != scene_ids[0]:
        settings["opening_handover_chars"] = None
    options = handover_options(text)
    ends = (0, *options)
    default_dir = Path.cwd().parent / "Fingal2" / "cartridges"
    local = _local_request()
    return jsonify(
        revision=_revision(project), title=project.title, story_id_hint=slug(project.title, "story"),
        studio=settings, chapters=chapters, grouping_changed=grouping_changed,
        chapter_status=_chapter_status(project, chapters),
        scenes=[{"id": str(scene.id), "title": scene.title} for scene in scenes],
        handover_blocks=[{"end": end, "text": text[start:end]} for start, end in zip(ends, options)],
        default_handover=default_handover(text), default_invitation=DEFAULT_INVITATION, default_notes=DEFAULT_PREP_NOTES,
        local_export=local, default_dir=str(default_dir) if local and default_dir.is_dir() else "",
        ai_remote=not _is_loopback(_llm_settings()["endpoint"]),
    )


@fingal_blueprint.route("", methods=["GET", "POST"])
def studio_settings():
    store = active_store()
    project = _checked_project(store)
    if not project.features.fingal_mode:
        return jsonify(error="Enable Fingal mode for this project first."), 403
    if request.method == "GET":
        response = _studio_response(project)
        response.headers["Cache-Control"] = "no-store"
        return response
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.keys() != {"revision", "title", "studio"}:
        raise ValueError("Provide the title and studio settings.")
    if data["revision"] != _revision(project):
        raise DraftConflict("The manuscript or setup changed. Reopen Fingal Studio to review the latest version.")
    studio = FingalStudio.from_dict(data["studio"])
    title = checked_text(data["title"], "book title", 500, required=True).strip()
    groups = list(chapter_scenes(project, studio))
    if studio.opening_handover_chars is not None and (
            not groups or studio.opening_handover_chars not in handover_options(groups[0][1][0].text)):
        raise ValueError("Choose a handover at the end of an opening sentence or paragraph.")
    if studio != project.fingal_studio or title != project.title:
        project.fingal_studio, project.title = studio, title
        store.commit()
    return _studio_response(project)


def _snapshot():
    with PROJECT_LOCK:
        project = _checked_project(active_store())
        return deepcopy(project) if project.features.fingal_mode else None


@fingal_blueprint.post("/suggest")
def suggest():
    project = _snapshot()
    if project is None:
        return jsonify(error="Enable Fingal mode for this project first."), 403
    settings = _llm_settings()
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Provide the current studio revision."), 400
    if data.get("revision") != _revision(project):
        raise DraftConflict("The manuscript or setup changed. Reopen Fingal Studio before asking for suggestions.")
    if not _is_loopback(settings["endpoint"]) and (
            settings["remote_consent_endpoint"] != settings["endpoint"] or data.get("remote_consent") is not True):
        return jsonify(error="Acknowledge this endpoint in AI Models and confirm the transfer in Fingal Studio."), 403
    try:
        opening = next((scene.text for scene in project.current_scenes() if scene.text.strip()), "")
        client = current_app.extensions["llm_registry"].get(settings["standard"])
        return jsonify(suggestions=suggest_setup(project, opening, client, settings))
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except LLMRequestError as error:
        return jsonify(error=str(error)), 502


@fingal_blueprint.get("/download")
def download():
    project = _snapshot()
    if project is None:
        return jsonify(error="Enable Fingal mode for this project first."), 403
    if request.args.get("revision") != _revision(project):
        raise DraftConflict("The manuscript or setup changed. Reopen Fingal Studio before exporting.")
    try:
        dirs = _voice_dirs(project)
        filename, data = export_cartridge_zip(project, project_voices_dir=dirs["project_voices_dir"],
                                              library_dir=dirs["library_dir"] if _local_request() else None)
    except ValueError as error:
        return jsonify(error=str(error)), 400
    return send_file(BytesIO(data), mimetype="application/zip", as_attachment=True, download_name=filename, max_age=0)


@fingal_blueprint.post("/directory")
def export_directory():
    if not _local_request():
        return jsonify(error="Folder export is available from the local Verwrity server."), 403
    project = _snapshot()
    if project is None:
        return jsonify(error="Enable Fingal mode for this project first."), 403
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not isinstance(data.get("parent"), str) or not data["parent"].strip():
        return jsonify(error="Choose an existing cartridges folder."), 400
    if data.get("revision") != _revision(project):
        raise DraftConflict("The manuscript or setup changed. Reopen Fingal Studio before exporting.")
    try:
        target = write_cartridge_directory(project, Path(data["parent"].strip()), **_voice_dirs(project))
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except OSError:
        return jsonify(error="Could not write the cartridge. Check that the folder exists and is writable."), 400
    return jsonify(folder=str(target))


def _chapter_status(project, chapters):
    scenes = {str(scene.id): scene for scene in project.current_scenes()}
    result = {}
    for chapter in chapters:
        scene_ids = chapter["scene_ids"]
        current = chapter_source_hash([scenes[key] for key in scene_ids])
        saved = chapter["prep_source_hash"]
        result[chapter["act_id"]] = {"current_source_hash": current, "scene_ids": scene_ids,
                                     "manuscript_revised": bool(saved and saved != current)}
    return result


def _ai_settings_with_consent(data):
    settings = _llm_settings()
    if not _is_loopback(settings["endpoint"]) and (
            settings["remote_consent_endpoint"] != settings["endpoint"] or data.get("remote_consent") is not True):
        return None
    return settings


def _review_draft(project, data):
    if not isinstance(data, dict):
        raise ValueError("Provide the current studio revision.")
    if data.get("revision") != _revision(project):
        raise DraftConflict("The manuscript or setup changed. Reopen Fingal Studio to review the latest version.")
    if "studio" in data:
        project.fingal_studio = FingalStudio.from_dict(data["studio"])
    overrides = {}
    for key, json_key in (("prep_notes", "current_prep_notes"), ("dramaturg_answers", "answers")):
        if json_key in data:
            overrides[key] = getattr(FingalStudio.from_dict({key: data[json_key]}), key)
    if overrides:
        project.fingal_studio = replace(project.fingal_studio, **overrides)
    chapter = data.get("chapter_act_id")
    if chapter is not None and (not isinstance(chapter, str) or not any(
            entry.act_id == chapter for entry, _ in chapter_scenes(project, project.fingal_studio))):
        raise ValueError("Choose a current chapter.")
    return chapter


@fingal_blueprint.post("/dramaturg/<operation>")
def dramaturg(operation):
    if operation not in {"questions", "compile", "chapters"}:
        return jsonify(error="Unknown Dramaturg action."), 404
    project = _snapshot()
    if project is None:
        return jsonify(error="Enable Fingal mode for this project first."), 403
    data = request.get_json(silent=True)
    try:
        chapter = _review_draft(project, data)
        if operation == "chapters":
            return jsonify(stamped_hashes={entry.act_id: chapter_source_hash(scenes)
                for entry, scenes in chapter_scenes(project, project.fingal_studio)
                if chapter is None or entry.act_id == chapter})
        settings = _ai_settings_with_consent(data)
        if settings is None:
            return jsonify(error="Acknowledge this endpoint in AI Models and confirm the transfer in Fingal Studio."), 403
        client = current_app.extensions["llm_registry"].get(settings["standard"])
        if operation == "questions":
            return jsonify(questions=suggest_questions(project, client, settings, chapter_act_id=chapter))
        return jsonify(compile_prep_notes(project, client, settings,
                                         direction=data.get("direction", ""), chapter_act_id=chapter))
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except LLMTimeoutError:
        return jsonify(error="The Dramaturg timed out. Your answers and notes are still in the form. "
                             "Save the project before trying again."), 504
    except LLMRequestError as error:
        return jsonify(error=str(error)), 502


def _voice_dirs(project):
    preferences = current_app.extensions["user_preferences"]
    user_id = current_app.config["USER_ID"]
    user_root = preferences.root / user_id
    sibling = Path.cwd().parent / "Fingal2" / "voice_samples"
    saved = preferences.voice_library_folder(user_id)
    library = Path(saved) if saved else (sibling if sibling.is_dir() else user_root / "voice_samples")
    return {"library_dir": library, "project_voices_dir": user_root / "fingal_voices" / str(project.project_id)}


def _tts_settings():
    return current_app.extensions["ai_settings"].load(current_app.config["USER_ID"])["tts"]


def _voice_library_response(project):
    dirs = _voice_dirs(project)
    response = jsonify(voice_library=list_voice_library(**dirs), voice_library_dir=str(dirs["library_dir"]),
                   discovered_cast=discover_cast(project), audition_tts_available=audition_tts_available(_tts_settings()),
                   pocket_presets=sorted(POCKET_PRESETS), kokoro_voices=KOKORO_VOICES)
    response.headers["Cache-Control"] = "no-store"
    return response


def _voice_audio(audio, media_type):
    response = send_file(BytesIO(audio), mimetype=media_type, max_age=0)
    response.headers["Cache-Control"] = "no-store"
    return response


@fingal_blueprint.route("/voices", defaults={"operation": ""}, methods=["GET"])
@fingal_blueprint.route("/voices/<operation>", methods=["POST"])
@fingal_blueprint.route("/voices/sample/<filename>", defaults={"operation": "sample"}, methods=["GET"])
def voices(operation, filename=None):
    if not _local_request():
        return jsonify(error="Voice previews and your local library are available from the local Verwrity server."), 403
    project = _snapshot()
    if project is None:
        return jsonify(error="Enable Fingal mode for this project first."), 403
    dirs = _voice_dirs(project)
    data = request.get_json(silent=True) if request.is_json else None
    try:
        if operation == "":
            return _voice_library_response(project)
        if operation == "sample" and filename is not None:
            return _voice_audio(*read_voice_sample(filename, **dirs))
        if operation == "upload":
            audio = request.files.get("voice")
            if audio is None or not audio.filename:
                raise ValueError("Choose a .wav voice sample to upload.")
            save_project_voice(audio.stream.read(MAX_VOICE_BYTES + 1), audio.filename, dirs["project_voices_dir"])
            return _voice_library_response(project)
        if not isinstance(data, dict):
            raise ValueError("Provide the voice settings.")
        if operation == "library":
            folder = checked_text(data.get("folder"), "voice samples folder", 2048)
            if folder.strip():
                folder = str(checked_local_directory(Path(folder.strip())))
            current_app.extensions["user_preferences"].set_voice_library_folder(current_app.config["USER_ID"], folder)
            return _voice_library_response(project)
        if operation == "audition":
            cache = current_app.extensions["user_preferences"].root / ".pocket-tts-cache"
            return _voice_audio(*audition_speech(data.get("text"), data.get("clone_voice", ""),
                data.get("kokoro_voice", "bm_daniel"), **dirs, cache_dir=cache, tts_settings=_tts_settings()))
        if operation in {"suggest", "cast"}:
            _review_draft(project, data)
            discovered = discover_cast(project)
            if operation == "cast":
                return jsonify(discovered_cast=discovered)
            settings = _ai_settings_with_consent(data)
            if settings is None:
                return jsonify(error="Acknowledge this endpoint in AI Models and confirm the transfer in Fingal Studio."), 403
            available = list_voice_library(**dirs)
            client = current_app.extensions["llm_registry"].get(settings["standard"])
            return jsonify(suggest_casting(project, discovered, available, client, settings))
    except LLMTimeoutError:
        return jsonify(error="The Casting Director timed out. Your current cast is still in the form. "
                             "Save the project before trying again."), 504
    except FileNotFoundError:
        return jsonify(error="The voice sample or library folder is unavailable."), 404
    except OSError:
        return jsonify(error="The voice file or folder could not be accessed."), 400
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except LLMRequestError as error:
        return jsonify(error=str(error)), 502
    return jsonify(error="Unknown voice action."), 404
