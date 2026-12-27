"""Refresh the per-platform CPU locks with uv, outside the installer build."""
from pathlib import Path
import subprocess
import tempfile
import os
import tomllib

HERE = Path(__file__).resolve().parent
TARGETS = {
    "mac": ("aarch64-apple-darwin", None),
    "windows": ("x86_64-pc-windows-msvc", "win_amd64"),
    "linux": ("x86_64-manylinux_2_28", "manylinux_2_28_x86_64"),
}


def resolve(name):
    platform, tag = TARGETS[name]
    project = tomllib.loads((HERE.parent / "pyproject.toml").read_text())["project"]
    requirements = list(project["dependencies"])
    for feature in ("local-tts", "remote-tts", "local-stt", "audio-import", "local-ocr"):
        requirements.extend(project["optional-dependencies"][feature])
    requirements.append("faster-whisper==1.2.1")  # See speech_wheel.py
    for package, version in (("torch", "2.12.1"), ("torchvision", "0.27.1")):
        if tag:
            url = f"https://download-r2.pytorch.org/whl/cpu/{package}-{version}%2Bcpu-cp312-cp312-{tag}.whl"
            requirements.append(f"{package} @ {url}")
        else:
            requirements.append(f"{package}=={version}")
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "requirements.in"
        source.write_text("\n".join(requirements)+"\n")
        subprocess.run([os.environ.get("UV", "uv"), "pip", "compile", str(source),
                        "--python-version", "3.12", "--python-platform", platform,
                        "--no-emit-package", "av", "--no-header", "--no-annotate", "--generate-hashes",
                        "--output-file", str(HERE / "locks" / f"{name}.txt")], check=True,
                       env={**os.environ, "MACOSX_DEPLOYMENT_TARGET": "14.0"})


if __name__ == "__main__":
    for target in TARGETS:
        resolve(target)
