"""Describe the application, publisher downloads and optional inputs separately."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tomllib
from urllib.parse import quote
from uuid import uuid5, NAMESPACE_URL

if __package__:
    from .build import ROOT, PYTHON, read_lock
    from .review import check_reports, read, save, REVIEWED
else:
    from build import ROOT, PYTHON, read_lock
    from review import check_reports, read, save, REVIEWED

sys.path.insert(0, str(ROOT))
from verwrity.ai.model_terms import MODELS, MANIFEST, KOKORO_ASSETS

REPO = "https://github.com/dkjroot/verwrity"
BUNDLED = "installer"
SETUP = "publisher download"
OPTIONAL = "optional"


def component(ref, name, version, origin, licence=None, *, kind="library", url=None, sha=None, **props):
    item = {"bom-ref": ref, "type": kind, "name": name,
            "scope": "optional" if origin == OPTIONAL else "required",
            "properties": [{"name": "verwrity:" + k, "value": str(v)}
                           for k, v in {"delivery": origin, **props}.items()]}
    if version:
        item["version"] = version
    if licence:
        item["licenses"] = [{"expression": licence}]
    if ref.startswith("pkg:"):
        item["purl"] = ref
    if url:
        item["externalReferences"] = [{"type": "distribution", "url": url}]
    if sha:
        item["hashes"] = [{"alg": "SHA-256", "content": sha}]
    return item


def inventory_bom(candidate, inventory):
    target, revision = candidate["target"], candidate["revision"]
    lock = read_lock(target)
    licences = read(REVIEWED / "licences.json")
    version = tomllib.loads((ROOT / "pyproject.toml").read_text())["project"]["version"]
    app = component("verwrity", "Verwrity", version, BUNDLED, "GPL-3.0-only", kind="application",
                    url=f"{REPO}/tree/{revision}", revision=revision, platform=target)
    installer, = candidate["hashes"].items()
    app["hashes"] = [{"alg": "SHA-256", "content": installer[1]}]
    app["properties"].append({"name": "verwrity:installer", "value": installer[0]})
    parts = []
    for key, info in read(ROOT / "package-lock.json")["packages"].items():
        if not key or info.get("dev"):
            continue
        name = key.split("node_modules/")[-1]
        version = info["version"]
        ref = f"pkg:npm/{quote(name, safe='/')}@{version}"
        # This reviewed editor/Three.js set is MIT. Changes to the lock require review.
        part = component(ref, name, version, BUNDLED, "MIT", url=info["resolved"], form="browser bundle input")
        part["hashes"] = [{"alg": "SHA-512", "content": base64.b64decode(info["integrity"].split("-", 1)[1]).hex()}]
        parts.append(part)
    if len(parts) != 44:
        raise ValueError("Review browser licences before changing the SBOM.")
    for file, name, licence in (("english_words.txt", "SCOWL spelling list", "SCOWL"),
                                ("th_en_US_v2.dat", "WordNet thesaurus", "WordNet")):
        path = ROOT / "verwrity/analysis/data" / file
        part = component(file, name, None, BUNDLED, kind="data", sha=hashlib.sha256(path.read_bytes()).hexdigest())
        part["licenses"] = [{"license": {"name": licence + " (see original notices)"}}]
        parts.append(part)
    if target == "windows":
        inno = component("inno", "Inno Setup", candidate["installer_tool"], BUNDLED)
        inno["licenses"] = [{"license": {"name": "Inno Setup License", "url": f"{REPO}/blob/{revision}/desktop/notices/terms/InnoSetup.txt"}}]
        parts.append(inno)
    parts.append(component("python", "CPython (Astral python-build-standalone)", PYTHON, SETUP, "PSF-2.0",
                           kind="platform", url=lock["python"]["url"], sha=lock["python"]["sha256"]))
    for name, info in sorted(lock["packages"].items()):
        version = inventory["packages"][name]["version"]
        ref = f"pkg:pypi/{name}@{quote(version)}"
        part = component(ref, name, version, SETUP, licences[name], url=info["url"], sha=info["sha256"],
                         hash_scope="publisher archive")
        if name == "faster-whisper":
            part["modified"] = True
            part["description"] = "Adapted locally by desktop/speech_wheel.py for decoded arrays without PyAV."
        parts.append(part)
    parts += [
        component("espeak-ng", "eSpeak NG", "1.52.0", SETUP, "GPL-3.0-or-later", via="espeakng-loader"),
        component("csl", "Citation styles and locales", None, SETUP, "CC-BY-SA-3.0", kind="data",
                  via="citeproc-py and citeproc-py-styles"),
        component("silero", "Silero VAD", "6.0", SETUP, "MIT", kind="machine-learning-model",
                  via="faster-whisper", sha=next(v["sha256"] for k,v in inventory["files"].items()
                                               if k.endswith("/faster_whisper/assets/silero_vad_v6.onnx"))),
    ]
    for path in sorted(inventory["native"]):
        parts.append(component("native:" + path, path, None, SETUP, kind="file",
                               sha=inventory["files"][path]["sha256"], hash_scope="installed file"))
    for key, model in MODELS.items():
        part = component("model:" + key, model["title"], model["release"], OPTIONAL,
                         "MIT" if model["licence"] == "MIT" else "Apache-2.0", kind="machine-learning-model",
                         url=model.get("conversion", model["card"]), publisher=model["publisher"])
        if key == "kokoro":
            files = {a.filename: {"sha256": a.sha256} for a in KOKORO_ASSETS}
        else:
            repo = model["card"].split("huggingface.co/")[1].split("/blob/")[0]
            files = MANIFEST[repo]["files"]
        part["components"] = [component(f"asset:{key}:{name}", name, None, OPTIONAL, kind="file", sha=data["sha256"])
                              for name, data in files.items()]
        parts.append(part)
    parts.append(component("external:ffmpeg", "FFmpeg", None, OPTIONAL, kind="application",
                           url="https://ffmpeg.org/download.html", terms="Depend on the user's own build"))
    identity = f"{REPO}/{revision}/{target}/{next(iter(candidate['hashes'].values()))}"
    return {"bomFormat": "CycloneDX", "specVersion": "1.6", "version": 1,
            "serialNumber": uuid5(NAMESPACE_URL, identity).urn,
            "metadata": {"component": app}, "components": parts}


def generate(reports):
    target = read(reports / "candidate.json")["target"]
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    candidate, inventory = check_reports(reports, target, revision)
    bom = inventory_bom(candidate, inventory)
    save(reports / f"Verwrity-{target}.cdx.json", bom)
    print(f"{target}: {len(bom['components'])} components and files")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reports", type=Path)
    generate(parser.parse_args().reports)
