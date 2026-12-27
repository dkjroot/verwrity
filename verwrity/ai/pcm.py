"""Streaming PCM WAV input and mono 16-bit output for speech."""
from contextlib import closing
from io import BytesIO
import math
import wave

from verwrity.ai.media import MediaError, audio_blocks

RATE = 16000


def wav(data, rate=RATE):
    output = BytesIO()
    with wave.open(output, "wb") as result:
        result.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        result.writeframes(data)
    return output.getvalue()


def speech_wav(samples, rate):
    import numpy as np
    pcm = np.floor(np.asarray(samples) * 32768.0).clip(-32768, 32767)
    return wav(pcm.astype("<i2").tobytes(), rate)


def _read(audio, count):
    raw = audio.readframes(count)
    if len(raw) != count * audio.getnchannels() * audio.getsampwidth():
        raise MediaError("This WAV recording ends early. Try exporting it again.")
    return raw


def _mono(audio, count):
    import numpy as np
    width, channels = audio.getsampwidth(), audio.getnchannels()
    raw = _read(audio, count)
    if width == 1:
        values = (np.frombuffer(raw, "u1").astype(np.float64) - 128) * 256
    elif width == 3:
        low, mid, high = np.frombuffer(raw, "u1").reshape(-1, 3).T
        values = high.view("i1").astype(np.float64) * 256 + mid + low / 256
    else:
        values = np.frombuffer(raw, f"<i{width}").astype(np.float64)
        if width == 4:
            values /= 65536
    return values.reshape(-1, channels).mean(axis=1) if channels > 1 else values


def _resample(audio):
    """Windowed sinc with a low-pass cutoff for downsampling.

    Each output block uses absolute sample positions and reads the overlap
    on both sides, so there's no cumulative drift or seam between blocks.
    """
    import numpy as np
    rate, frames = audio.getframerate(), audio.getnframes()
    cutoff = min(1, RATE / rate) * .95
    radius = math.ceil(24 / cutoff)
    offsets = np.arange(-radius + 1, radius + 1)
    total = (frames * RATE + rate // 2) // rate
    # Standard rates have very few distinct fractional sample positions.
    divisor = math.gcd(rate, RATE)
    phases = RATE // divisor
    def kernel(fractions):
        x = offsets - fractions[:, None]
        window = .42 + .5 * np.cos(np.pi * x / radius) + .08 * np.cos(2 * np.pi * x / radius)
        weights = np.sinc(cutoff * x) * window
        return weights / weights.sum(axis=1, keepdims=True)
    table = kernel(np.arange(phases) / phases) if phases <= 512 else None
    batch = min(8192, 512_000 // len(offsets))
    for start in range(0, total, batch):
        centers, fractions = np.divmod(np.arange(start, min(total, start + batch)) * rate, RATE)
        left = max(0, centers[0] - radius + 1)
        right = min(frames, centers[-1] + radius + 1)
        audio.setpos(int(left))
        samples = _mono(audio, int(right - left))
        indices = (centers[:, None] + offsets - left).clip(0, len(samples) - 1)
        weights = table[fractions // divisor] if table is not None else kernel(fractions / RATE)
        yield np.einsum("ij,ij->i", samples[indices], weights)


def _pcm(audio):
    if audio.getframerate() != RATE:
        yield from _resample(audio)
    else:
        while remaining := audio.getnframes() - audio.tell():
            yield _mono(audio, min(remaining, 16384))


def decode(source):
    """Yield mono PCM blocks. Only delegate files outside the built-in subset."""
    source.seek(0)
    try:
        audio = wave.open(source, "rb")
    except (wave.Error, EOFError, RuntimeError):
        audio = None
    if audio:
        with audio:
            # Most microphone recordings are already in the target format.
            if (audio.getframerate(), audio.getnchannels(), audio.getsampwidth()) == (RATE, 1, 2):
                while remaining := audio.getnframes() - audio.tell():
                    yield _read(audio, min(remaining, 16384))
                return
            if (audio.getsampwidth() in (1, 2, 3, 4) and audio.getnchannels() in (1, 2)
                    and 1000 <= audio.getframerate() <= 192000):
                try:
                    for samples in _pcm(audio):
                        yield samples.round().clip(-32768, 32767).astype("<i2").tobytes()
                except ImportError:
                    raise MediaError("Install the audio-import extra and restart Verwrity to import WAV files.") from None
                return
    with closing(audio_blocks(source, RATE)) as blocks:
        yield from blocks
