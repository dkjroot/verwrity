"""Run with the staged interpreter, isolated from the checkout and user site."""
from io import BytesIO
import json
import multiprocessing
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from uuid import uuid4
from zipfile import ZipFile


def fixture(incoming, outgoing):
    incoming.get()
    outgoing.put({"stage": "Recognizing", "tokens": 1})
    outgoing.put({"result": {"text": "Hello"}})


def check():
    root = Path(sys.prefix)
    assert (root / "licences/index.html").is_file()
    assert b"GNU GENERAL PUBLIC LICENSE" in (root / "licences/Verwrity/license.txt").read_bytes()
    if sys.platform == "win32":
        import hashlib
        assert hashlib.sha256((root / "LICENSE.txt").read_bytes()).hexdigest() == (
            "886a0ead2d89030ee62dbff52b04e47ab91998341295bb9c56fb952b4e081c7a")
        assert not (root / "Lib/site-packages/torchvision/python312.dll").exists()
    if sys.platform.startswith("linux"):
        assert not list(root.glob("lib/python*/lib-dynload/_dbm.*"))
    import tkinter
    from PIL import Image
    import pypdfium2
    from docx import Document
    import verwrity
    from verwrity.web.app import create_app
    from verwrity.ai.ocr_worker import OCRWorker
    from verwrity.domain.story import StoryProject
    from verwrity.project.archive import export_project
    from verwrity.project.references import format_citations
    from verwrity.web.services.project_upgrade import upgraded_copy

    assert Path(verwrity.__file__).is_relative_to(sys.prefix)
    assert tkinter.Tcl().eval("info patchlevel")
    from verwrity.web.services.licences import DOCUMENTS
    client = create_app(cpu_only=True).test_client()
    help_page = client.get("/help").get_data(as_text=True)
    assert json.loads((root / "SOURCE.json").read_bytes())["filename"] in help_page
    assert "Princeton University" in help_page and "Kevin Atkinson" in help_page
    for key, (_, name) in DOCUMENTS.items():
        response = client.get("/help/licences/" + key)
        assert response.status_code == 200 and response.data == (root / "licences/Verwrity" / name).read_bytes(), key
    assert client.get("/health").json["status"] == "ok"
    assert b"editor.bundle.js" in client.get("/").data
    for asset in ("gym.js", "editor.bundle.js", "study.js", "speech-test.wav"):
        assert client.get("/static/"+asset).status_code == 200
    image = BytesIO()
    Image.new("RGB", (32, 32), "white").save(image, "PDF")
    with pypdfium2.PdfDocument(image.getvalue()) as pdf:
        assert pdf[0].render().width == 32
    Document().save(BytesIO())
    record = dict(id=str(uuid4()), author="Writer, Alice", title="Sample", year="2026")
    result = format_citations(dict(style="nature-digest", records=[record], groups=[[dict(id=record["id"])]]))
    assert result["bibliography"]
    project = StoryProject.demo()
    old = BytesIO()
    with ZipFile(BytesIO(export_project(project)[1])) as current, ZipFile(old, "w") as archive:
        manifest = json.loads(current.read("manifest.json"))
        manifest.pop("originals")
        manifest["archive_version"] = 11
        archive.writestr("manifest.json", json.dumps(manifest))
        for name in set(current.namelist()) - {"manifest.json", "study.json"}:
            archive.writestr(name, current.read(name))
    old.seek(0)
    assert upgraded_copy(old, "11")[0].project_id == project.project_id
    worker = OCRWorker(target=fixture)
    settings = {"provider": "fixture", "device": "cpu"}
    try:
        stream = worker.run(None, settings)
        next(stream)
        assert next(stream)["stage"] == "Recognizing"
        stream.close()
        assert worker.process is None
        assert list(worker.run(None, settings))[-1]["result"]["text"] == "Hello"
    finally:
        worker.stop()
    print("Editor, PDF, DOCX, dependent citation, v11 upgrade, worker cancellation and restart passed.", flush=True)
    from importlib.util import find_spec
    assert all(find_spec(name) is None for name in ("edge_tts", "edge_playback", "av", "soundfile", "PIL._avif"))
    from verwrity.ai.pcm import decode, speech_wav
    assert b"".join(decode(BytesIO(speech_wav([-1., 0., 1.], 16000)))) == bytes.fromhex("0080 0000 ff7f")
    from verwrity.ai.ocr_capture import read_image
    for fmt in ("JPEG", "PNG", "WEBP"):
        photo = BytesIO()
        Image.new("RGB", (96, 64), "white").save(photo, format=fmt)
        assert read_image(photo.getvalue()).size == (96, 64)
    import onnxruntime, torch, torchvision, accelerate
    from torchvision.io import decode_png
    png = BytesIO()
    Image.new("RGB", (17, 23), "blue").save(png, format="PNG")
    assert tuple(decode_png(torch.frombuffer(png.getbuffer(), dtype=torch.uint8)).shape) == (3, 23, 17)
    from transformers import AutoProcessor, AutoModelForImageTextToText
    import ctranslate2
    assert "int8" in ctranslate2.get_supported_compute_types("cpu")
    from faster_whisper import WhisperModel
    from kokoro_onnx import Kokoro
    from kokoro_onnx.trim import trim
    assert torch.version.cuda is None and "CUDAExecutionProvider" not in onnxruntime.get_available_providers()
    print("CPU imports passed", torch.__version__, onnxruntime.get_available_providers())


if __name__ == "__main__":
    multiprocessing.freeze_support()
    with TemporaryDirectory() as directory:
        original = Path.cwd()
        try:
            os.chdir(directory)
            os.environ.update(HF_HUB_OFFLINE="1", HF_HOME=directory)
            check()
        finally:
            os.chdir(original)
