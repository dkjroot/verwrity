"""Publisher information shared by the download prompt and the server."""
import hashlib
import json
from pathlib import Path

from verwrity.ai.models import KOKORO_ASSETS

MANIFEST = json.loads(Path(__file__).with_name("model_manifest.json").read_bytes())
LICENCES = {
    "apache-2.0": ("Apache 2.0", "https://www.apache.org/licenses/LICENSE-2.0"),
    "mit": ("MIT", "https://github.com/openai/whisper/blob/main/LICENSE"),
}
KOKORO_REVISION = "f3ff3571791e39611d31c381e3a41a3af07b4987"


def _entry(title, publisher, card, licence, release, files, **extra):
    label, url = LICENCES[licence]
    data = dict(title=title, publisher=publisher, card=card, licence=label, terms=url,
                release=release, mb=round(sum(item["bytes"] for item in files.values()) / 1_000_000),
                **extra)
    # Reject a stale prompt if the model, files or terms have changed.
    data["ack"] = hashlib.sha256(json.dumps([data, files], sort_keys=True).encode()).hexdigest()
    return data


def catalogue():
    models = {"kokoro": _entry(
        "Kokoro 82M and 54 voices", "Hexgrad", f"https://huggingface.co/hexgrad/Kokoro-82M/tree/{KOKORO_REVISION}",
        "apache-2.0", "model-files-v1.0",
        {a.filename: {"bytes": a.size, "sha256": a.sha256, "url": a.url} for a in KOKORO_ASSETS},
        voices=f"https://huggingface.co/hexgrad/Kokoro-82M/blob/{KOKORO_REVISION}/VOICES.md",
        conversion="https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0")}
    for repo, info in MANIFEST.items():
        if repo.startswith("Systran/faster-whisper-"):
            key = repo.removeprefix("Systran/faster-whisper-")
            title, publisher = f"Whisper {key}", "OpenAI, converted by SYSTRAN"
        else:
            key, title, publisher = {
                "allenai/olmOCR-2-7B-1025": ("olmocr", "olmOCR 2", "Allen Institute for AI"),
                "PaddlePaddle/PaddleOCR-VL-1.6": ("paddleocr", "PaddleOCR-VL 1.6", "PaddlePaddle"),
            }[repo]
        revision = info["revision"]
        models[key] = _entry(title, publisher, f"https://huggingface.co/{repo}/blob/{revision}/README.md",
                             info["licence"], revision, info["files"])
    return models


MODELS = catalogue()


def acknowledged(data, key):
    return (isinstance(data, dict) and key in MODELS
            and data.get("acknowledge_licence") == MODELS[key]["ack"])


def kokoro_notice(assets):
    """Keep the provenance of the two downloads alongside the verified files."""
    model = MODELS["kokoro"]
    lines = [
        f"{model['title']} by {model['publisher']}", model["card"], "",
        f"The publisher lists the model under {model['licence']} (Apache-2.0).",
        model["terms"], "",
        "See the publisher's voice list for the individual voices and usage notes.",
        model["voices"], "",
        "Verwrity uses the ONNX conversion and voice pack from this release.",
        model["conversion"], "", "Verified downloads and SHA-256 checksums", "",
    ]
    for asset in assets:
        lines.extend([asset.filename, asset.url, asset.sha256, ""])
    return "\n".join(lines)
