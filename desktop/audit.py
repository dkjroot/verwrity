"""Inventory an unpacked runtime. Write review evidence outside the application."""
import argparse
from collections import Counter, defaultdict
import hashlib
from importlib.metadata import distributions
import json
import lzma
from pathlib import Path
import re
import tarfile
import shutil
from tempfile import TemporaryFile

GPU = re.compile(r"^(?:nvidia(?:-|$)|onnxruntime-gpu|triton$|cuda-|cupy|torch-tensorrt)")
GPU_LIB = re.compile(r"^(?:lib)?(?:cuda|cudnn|cublas|cufft|curand|cusparse|torch_cuda|onnxruntime_providers_cuda|nvrtc)")
NATIVE = re.compile(r"\.(?:so(?:\.\d+)*|dylib|pyd|dll|exe)$")
MEDIA_LIB = re.compile(r"^(?:lib)?(?:_avif|avif|avcodec|avformat|avdevice|avutil|avfilter|swscale|swresample|"
                       r"ffmpeg|ffprobe|x264|x265|dav1d|aom|svtav1|sndfile|mp3lame|mpg123)")
PRIVATE = {".git", ".venv", "user_files", "node_modules", "agent_docs", ".drafts",
           "ai_models.json", "agents.md", "development.md", ".env", "id_rsa"}
MODELS = (".safetensors", ".gguf", ".pt", ".onnx", ".ckpt", ".pth.tar", ".bin")
VAD = "faster_whisper/assets/silero_vad_v6.onnx"
SUPPLEMENT = {"ctranslate2": "CTranslate2.txt", "espeakng-loader": "espeakng-loader.txt",
              "kernels": "kernels.txt", "tokenizers": "tokenizers.txt",
              "faster-whisper": "silero-vad.txt", "citeproc-py": "CSL-schema.txt"}


def document_kind(path):
    """Recognise complete notice trees, including files named for their authors or licence."""
    path = str(path).replace("\\", "/").lower()
    if path.endswith((".py", ".pyi", ".pyc", ".pyo")):
        return None
    if ".dist-info/sboms/" in path:
        return "sboms"
    if re.search(r"licen[cs]e|copying|notice|copyright|third.party|(?:^|/)(?:authors|patents|contributors)\b", path):
        return "notices"
    return None


def package_documents(dist, site):
    documents = {"notices": [], "sboms": []}
    for item in dist.files or ():
        kind = document_kind(item)
        if kind:
            path = Path(dist.locate_file(item))
            if path.is_file():
                documents[kind].append(path.resolve().relative_to(site).as_posix())
    return documents


def references(package, site):
    refs = {site + name for name in package["notices"]}
    if "supplement" in package:
        refs.add(package["supplement"])
    return refs


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def native_header(header):
    # Also catch ELF executables and Mach-O binaries with no library suffix.
    return header.startswith((b"MZ", b"\x7fELF", b"\xcf\xfa\xed\xfe", b"\xfe\xed\xfa\xcf",
                              b"\xca\xfe\xba\xbe", b"\xca\xfe\xba\xbf"))


def solid_size(files):
    with TemporaryFile() as raw:
        with lzma.LZMAFile(raw, "w", preset=5) as compressed:
            with tarfile.open(fileobj=compressed, mode="w|") as archive:
                for index, path in enumerate(sorted(files)):
                    archive.add(path, arcname=f"{index}/{path.name}")
        return raw.tell()


def trim_staging(packages):
    """Only for a fresh, disposable pip --target directory."""
    for folder in ("bin", "torch/test", "torch/include", "torch/share/cmake", "numpy/tests",
                   "sympy/benchmarks", "networkx/tests"):
        path = packages / folder
        if path.is_dir():
            shutil.rmtree(path)
    # The app uses JPEG, PNG and WebP. Pillow treats AVIF as optional.
    for pattern in ("faster_whisper-*.dist-info/direct_url.json", "PIL/_avif.*", "PIL/.dylibs/libavif*", "pillow.libs/libavif*",
                    "torchvision/python312.dll", "ctranslate2/cudnn64_9.dll", "torch/bin/protoc*", "torch/bin/test_*", "torch/bin/*StoreTest*",
                    "onnxruntime/datasets/*.onnx"):
        for path in packages.glob(pattern):
            path.unlink()


def inventory(root, packages, measure=False):
    root = root.resolve()
    packages = packages.resolve()
    packages.relative_to(root)
    issues, deps, natives, notices, files = [], {}, [], [], {}
    sizes = Counter()
    groups = defaultdict(list)
    for dist in distributions(path=[str(packages)]):
        name = dist.name.lower().replace("_", "-")
        if name == "edge-tts":
            issues.append("Unexpected Edge client")
        if name in {"av", "soundfile", "imageio-ffmpeg"}:
            issues.append("Unexpected media package " + name)
        if GPU.match(name) or "+cu" in dist.version:
            issues.append("GPU package " + name)
        deps[name] = {"version": dist.version, "license": dist.metadata.get("License-Expression")
                      or (dist.metadata.get("License") or "").split("\n")[0][:120],
                      **package_documents(dist, packages)}
        if name in SUPPLEMENT:
            extra = "licences/" + SUPPLEMENT[name]
            if (root / extra).is_file():
                deps[name]["supplement"] = extra
            else:
                issues.append("Missing notice " + extra)
    for path in sorted(root.rglob("*")):
        rel = path.relative_to(root).as_posix()
        name = path.name.lower()
        if path.is_symlink():
            if path.readlink().is_absolute() or not path.resolve().is_relative_to(root) or not path.exists():
                issues.append("Unsafe link " + rel)
            files[rel] = {"link": str(path.readlink())}
            continue
        linux_dbm = name.startswith("_dbm.") and "linux" in name and name.endswith(".so")
        if rel.lower().endswith("torchvision/python312.dll") or linux_dbm:
            issues.append("Unexpected runtime component " + rel)
        if name in PRIVATE or name.endswith((".verwrity.zip", ".pem.key", ".sqlite", ".sqlite3", ".key")):
            issues.append("Private file " + rel)
        if not path.is_file():
            continue
        size = path.stat().st_size
        member = path.relative_to(packages) if path.is_relative_to(packages) else None
        sizes[member.parts[0] if member else "(runtime)"] += size
        with path.open("rb") as stream:
            header = stream.read(4)
            stream.seek(0)
            files[rel] = {"bytes": size, "sha256": hashlib.file_digest(stream, "sha256").hexdigest()}
        if name.endswith(MODELS) and (not member or member.as_posix() != VAD):
            issues.append("Unexpected model or data file " + rel)
        native = NATIVE.search(name) or native_header(header)
        if MEDIA_LIB.match(name) and (native or name in {"ffmpeg", "ffprobe"}):
            issues.append("Unexpected media binary " + rel)
        if native:
            natives.append(rel)
            if GPU_LIB.match(name):
                issues.append("GPU library " + rel)
        if document_kind(rel):
            notices.append(rel)
        if name.endswith(".csl") and member and member.parts[0] == "citeproc_styles":
            groups["styles"].append(path)
        elif name == "th_en_us_v2.dat":
            groups["thesaurus"].append(path)
        if set(path.parts) & {"tests", "test", "examples", "include"}:
            groups["development"].append(path)
    if len(groups["styles"]) != 10867:
        issues.append("Unexpected citation style count")
    if not (packages / VAD).is_file():
        issues.append("Missing speech detector")
    datasets = {key: {"count": len(paths), "bytes": sum(p.stat().st_size for p in paths),
                      "solid_xz": solid_size(paths) if measure and key != "development" else None}
                for key, paths in groups.items()}
    duplicates = defaultdict(list)
    for rel, info in files.items():
        if info.get("bytes", 0) >= 1_000_000:
            duplicates[info["sha256"]].append(rel)
    if (packages / VAD).is_file() and digest(packages / VAD) != (
            "4cbf549b8326f60f80f2536d9eefeb450a9abe83365a098031c89719f1be17d2"):
        issues.append("Speech detector changed")
    return {"issues": issues, "bytes": sum(sizes.values()), "sizes": dict(sizes.most_common()),
            "duplicates": [v for v in duplicates.values() if len(v)>1], "datasets": datasets,
            "packages": deps, "missing_notices": sorted(k for k, v in deps.items()
                                                       if not v["notices"] and not v.get("supplement")),
            "native": natives, "notices": notices, "files": files}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("packages", type=Path)
    parser.add_argument("report", type=Path)
    parser.add_argument("--measure", action="store_true")
    args = parser.parse_args()
    report = inventory(args.root, args.packages, args.measure)
    args.report.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(report["bytes"], "bytes", report["datasets"], report["issues"][:12])
    raise SystemExit(int(bool(report["issues"])))
