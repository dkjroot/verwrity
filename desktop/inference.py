"""Optional offline check using separately prepared models and synthetic input."""
import argparse
from pathlib import Path
import os
import time
import sys

os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")


def timed(name, action):
    started = time.perf_counter()
    result = action()
    print(name, round(time.perf_counter()-started, 2), "seconds", flush=True)
    return result


def speech(kokoro, whisper):
    from verwrity.ai.tts import KokoroLocalProvider
    from verwrity.ai.stt import AudioInput, FasterWhisperProvider
    from verwrity.ai.settings import DEFAULT_AI_SETTINGS
    voice = KokoroLocalProvider()
    options, config = voice.prepare(dict(DEFAULT_AI_SETTINGS["tts"], model_path=kokoro/"kokoro-v1.0.onnx",
                                         voices_path=kokoro/"voices-v1.0.bin"))
    recognizer = FasterWhisperProvider()
    settings = dict(DEFAULT_AI_SETTINGS["stt"], model_path=str(whisper))
    for _ in range(2):
        audio = timed("Kokoro", lambda: voice.synthesize("The quick brown fox jumps over the lazy dog.", options, config))
        text = timed("Whisper", lambda: recognizer.transcribe(AudioInput(audio, "audio/wav"), settings))
        print(text, flush=True)
        assert "fox" in text.lower() and "dog" in text.lower()


def ocr(paddle):
    from PIL import ImageEnhance
    from verwrity.ai.ocr import OCRRequest, TransformersOCR
    from verwrity.web.routes.ocr import sample_jpeg, read_image, SAMPLE_TEXT
    engine = TransformersOCR("paddleocr")
    image = read_image(sample_jpeg())
    print("Expected", SAMPLE_TEXT, flush=True)
    for label, page in (("Cold", image), ("Warm", image), ("Faint", ImageEnhance.Contrast(image).enhance(.18))):
        job = OCRRequest("fixture", page, lambda *args: None, max_tokens=128)
        result = timed(label, lambda: engine.recognize(job, {"model_path": str(paddle), "device": "cpu"}))
        print(repr(result.text), flush=True)
        if label != "Faint":
            assert " ".join(result.text.split()) == " ".join(SAMPLE_TEXT.split())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kokoro", type=Path)
    parser.add_argument("--whisper", type=Path)
    parser.add_argument("--paddle", type=Path)
    args = parser.parse_args()
    if args.kokoro and args.whisper:
        speech(args.kokoro, args.whisper)
    if args.paddle:
        ocr(args.paddle)
    if sys.platform != "win32":
        import resource
        print("Peak RSS (bytes on Mac, KiB on Linux)", resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
