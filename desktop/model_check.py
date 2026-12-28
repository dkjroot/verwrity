"""CI-only preparation for the offline test. Never called by the launcher."""
from pathlib import Path
import os
import subprocess
import sys
from tempfile import TemporaryDirectory


def check():
    from verwrity.ai.models import KokoroModelInstaller
    from verwrity.ai.ocr_models import install
    from verwrity.ai.stt import download_whisper_model
    with TemporaryDirectory() as folder:
        root = Path(folder)
        os.environ.update(HF_HOME=str(root / "hf"), HF_HUB_DISABLE_TELEMETRY="1", HF_HUB_DISABLE_XET="1")
        voice = KokoroModelInstaller(root / "voice")
        voice.install()
        notice = (root / "voice/LICENSE-INFO.txt").read_text(encoding="utf-8")
        assert all(a.url in notice and a.sha256 in notice for a in voice.assets)
        speech = download_whisper_model("base.en", root / "speech")
        script = Path(__file__).resolve().with_name("inference.py")
        command = [sys.executable, "-I", "-B", "-X", "utf8", script]
        subprocess.run([*command, "--kokoro", root / "voice", "--whisper", speech],
                       cwd=root, check=True, timeout=240)
        model = install(root, "fixture", "paddleocr")
        subprocess.run([*command, "--paddle", model], cwd=root, check=True, timeout=720)


if __name__ == "__main__":
    check()
