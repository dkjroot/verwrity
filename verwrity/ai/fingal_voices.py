"""Local voice card discovery, validated audio and optional offline synthesis."""

from hashlib import sha256
from importlib.util import find_spec
from io import BytesIO
import os
from pathlib import Path
import re
import stat
from struct import unpack_from
from tempfile import NamedTemporaryFile
from threading import Lock, RLock
import wave

from verwrity.ai.tts import KokoroLocalProvider, SynthesisOptions, TTSConfigurationError
from verwrity.project.files import checked_local_directory, is_link_or_junction


POCKET_PRESETS = frozenset({"alba", "marius", "javert", "jean", "fantine", "cosette", "eponine", "azelma"})
KOKORO_VOICES = ("bm_fable", "bm_george", "bm_lewis", "bm_daniel", "bf_emma", "bf_lily", "am_michael", "af_heart")
MAX_VOICE_BYTES = 5 * 1024 * 1024
VOICE_NAME = re.compile(r"[a-z0-9][a-z0-9_.-]*\.wav", re.ASCII | re.I)
_POCKET_LOCK = Lock()
_VOICE_FILES_LOCK = RLock()
_pocket_model = None


def voice_filename(value):
    if (not isinstance(value, str) or len(value) > 120 or ".." in value
            or value.casefold() == "dave_test.wav" or not VOICE_NAME.fullmatch(value)
            or re.fullmatch(r"(?i:con|prn|aux|nul|com[0-9]|lpt[0-9])", value.split(".")[0])):
        raise ValueError("Choose a safe .wav voice filename.")
    return value


def _regular_file(path):
    info = path.lstat()
    if is_link_or_junction(info) or not stat.S_ISREG(info.st_mode):
        raise ValueError("Voice files must be regular files without symbolic links or junctions.")
    return info


def _metadata(root):
    path = root / "VCTK_ATTRIBUTION.md"
    try:
        if _regular_file(path).st_size > 100_000:
            return {}
        text = path.read_text(encoding="utf-8")
    except (OSError, ValueError):
        return {}
    cards = {}
    for line in text.splitlines():
        fields = [part.strip().strip(chr(96)) for part in line.strip().strip("|").split("|")]
        if len(fields) != 7:
            continue
        name, accent, region, sex, age, speaker, _ = fields
        if re.fullmatch(r"vctk_[a-z0-9_.-]+\.wav", name, re.I) and re.fullmatch(r"p\d+", speaker):
            cards[name.casefold()] = {"accent": accent[:80], "region": region[:80], "sex": sex[:24], "age": age[:24],
                                      "vctk_id": speaker, "license": "CC BY 4.0"}
    return cards


def list_voice_library(library_dir, project_voices_dir):
    cards = {}
    for directory, source in ((project_voices_dir, "project"), (library_dir, "library")):
        if directory is None:
            continue
        try:
            root = checked_local_directory(directory)
        except FileNotFoundError:
            continue
        metadata = _metadata(root)
        for path in sorted(root.iterdir(), key=lambda item: item.name.casefold()):
            try:
                name = voice_filename(path.name)
                if _regular_file(path).st_size > MAX_VOICE_BYTES:
                    continue
            except (ValueError, OSError):
                continue
            cards.setdefault(name.casefold(), {"filename": name, "source": source,
                "label": path.stem.replace("_", " "), **metadata.get(name.casefold(), {})})
    return list(cards.values())


def _voice_path(filename, library_dir, project_voices_dir):
    name = voice_filename(filename)
    for folder in (project_voices_dir, library_dir):
        if folder is None:
            continue
        try:
            path = checked_local_directory(folder) / name
            if _regular_file(path).st_size > MAX_VOICE_BYTES:
                raise ValueError("This voice sample exceeds 5 MiB.")
        except FileNotFoundError:
            continue
        return path
    raise FileNotFoundError("This voice sample is unavailable.")


def checked_wav(data):
    if not 44 <= len(data) <= MAX_VOICE_BYTES or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise ValueError("Use a PCM or float WAV file up to 5 MiB and between 1 and 30 seconds.")
    end = unpack_from("<I", data, 4)[0] + 8
    offset, audio_size, format_info = 12, 0, None
    while offset + 8 <= end <= len(data):
        chunk, size = unpack_from("<4sI", data, offset)
        offset += 8
        if offset + size > end:
            raise ValueError("The WAV file contains a truncated audio chunk.")
        if chunk == b"fmt " and size >= 16:
            format_info = unpack_from("<HHIIHH", data, offset)
            if format_info[0] == 0xfffe and size >= 40:
                guid = data[offset + 24:offset + 40]
                if guid[2:] == bytes.fromhex("000000001000800000aa00389b71"):
                    format_info = (unpack_from("<H", guid)[0], *format_info[1:])
        if chunk == b"data":
            audio_size = size
        offset += size + size % 2
    if format_info is not None:
        codec, channels, rate, byte_rate, align, bits = format_info
        if (offset >= end and 1 <= channels <= 8 and 8000 <= rate <= 192000
                and ((codec == 1 and bits in {8, 16, 24, 32}) or (codec == 3 and bits in {32, 64}))
                and align == channels * (bits // 8) and byte_rate == align * rate
                and audio_size % align == 0 and byte_rate <= audio_size <= 30 * byte_rate):
            return data
    raise ValueError("Use a valid PCM or float WAV file between 1 and 30 seconds.")


def _ensure_folder(folder):
    if ".." in folder.parts:
        raise ValueError("Choose a folder without parent traversal.")
    folder = folder.absolute()
    for parent in (*reversed(folder.parents), folder):
        try:
            checked_local_directory(parent)
        except FileNotFoundError:
            parent.mkdir(exist_ok=True)
            checked_local_directory(parent)
    return folder


def save_project_voice(upload_bytes, filename, project_voices_dir):
    name = voice_filename(filename)
    checked_wav(upload_bytes)
    root = _ensure_folder(project_voices_dir)
    target = root / name
    with _VOICE_FILES_LOCK:
        try:
            handle = target.open("xb")
        except FileExistsError as exc:
            _regular_file(target)
            if read_voice_sample(name, None, root)[0] == upload_bytes:
                return target
            raise ValueError("A different project sample already uses this filename. Rename your WAV first.") from exc
        try:
            with handle:
                handle.write(upload_bytes)
                handle.flush()
                os.fsync(handle.fileno())
        except BaseException:
            # Only remove a file successfully created exclusively by this call.
            target.unlink(missing_ok=True)
            raise
    return target


def read_voice_sample(filename, library_dir, project_voices_dir):
    with _VOICE_FILES_LOCK:
        path = _voice_path(filename, library_dir, project_voices_dir)
        with path.open("rb") as handle:
            return checked_wav(handle.read(MAX_VOICE_BYTES + 1)), "audio/wav"


def _kokoro_ready(settings):
    return (settings.get("provider") == "kokoro_local" and
            all(Path(str(settings.get(key, ""))).is_file() for key in ("model_path", "voices_path")))


def audition_tts_available(settings):
    if find_spec("pocket_tts") is not None:
        return "pocket_tts"
    return "kokoro" if _kokoro_ready(settings) else "samples_only"


def _pocket_speech(text, voice, cache_dir):
    global _pocket_model
    import numpy as np
    from pocket_tts import TTSModel, export_model_state

    with _POCKET_LOCK:
        if _pocket_model is None:
            _pocket_model = TTSModel.load_model()
        model = _pocket_model
        source = voice
        target = None
        if isinstance(voice, Path):
            if getattr(model, "has_voice_cloning", True) is False:
                raise TTSConfigurationError("The installed Pocket TTS weights do not support voice cloning.")
            digest = sha256(voice.read_bytes()).hexdigest()[:16]
            target = _ensure_folder(cache_dir) / f"{voice.stem}-{digest}.safetensors"
            try:
                _regular_file(target)
            except FileNotFoundError:
                pass
            else:
                source = target
        state = model.get_state_for_audio_prompt(source)
        if target is not None and source != target:
            with NamedTemporaryFile(dir=target.parent, suffix=".safetensors", delete=False) as handle:
                temp = Path(handle.name)
            try:
                export_model_state(state, temp)
                temp.replace(target)
            finally:
                temp.unlink(missing_ok=True)
        samples = np.asarray(model.generate_audio(state, text), dtype=np.float32).reshape(-1)
        samples = (np.clip(samples, -1, 1) * 32767).astype("<i2")
        output = BytesIO()
        with wave.open(output, "wb") as wav:
            wav.setparams((1, 2, int(model.sample_rate), 0, "NONE", "not compressed"))
            wav.writeframes(samples.tobytes())
        return output.getvalue(), "audio/wav"


def audition_speech(text, clone_voice, kokoro_voice, *, library_dir, project_voices_dir, cache_dir, tts_settings):
    if not isinstance(text, str) or not 1 <= len(text.strip()) <= 600 or len(text) > 600:
        raise ValueError("Enter 1–600 characters for the local audition.")
    if not isinstance(clone_voice, str) or not isinstance(kokoro_voice, str) or kokoro_voice not in KOKORO_VOICES:
        raise ValueError("Choose a valid audition voice.")
    if clone_voice:
        source = clone_voice
        if clone_voice not in POCKET_PRESETS:
            try:
                source = _voice_path(clone_voice, library_dir, project_voices_dir)
                read_voice_sample(clone_voice, library_dir, project_voices_dir)
            except FileNotFoundError:
                if not _kokoro_ready(tts_settings):
                    raise
                source = None
        if source is not None and find_spec("pocket_tts") is not None:
            try:
                return _pocket_speech(text, source, cache_dir)
            except (ImportError, OSError, RuntimeError, ValueError):
                pass
    if _kokoro_ready(tts_settings):
        provider = KokoroLocalProvider()
        options, configuration = provider.prepare(tts_settings)
        language = "en-gb" if kokoro_voice.startswith("b") else "en-us"
        return provider.synthesize(text, SynthesisOptions(kokoro_voice, options.speed, language), configuration), provider.media_type
    raise TTSConfigurationError("Play sample works without a speech model. Install optional Pocket TTS with local weights or configure local Kokoro in AI Models to audition a line.")
