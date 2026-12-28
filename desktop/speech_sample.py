"""Regenerate the audio fixture with espeakng-loader 0.2.4 (eSpeak NG 1.52)."""
import ctypes as c
import os
from pathlib import Path
import sys
import wave

import espeakng_loader

TEXT = b"This is a speech recognition test. The quick brown fox jumps over the lazy dog."


def generate(output):
    if sys.byteorder != "little":
        raise RuntimeError("This fixture builder expects a little-endian machine.")
    engine = espeakng_loader.load_library()
    # AUDIO_OUTPUT_SYNCHRONOUS returns samples through the callback, without playback.
    rate = engine.espeak_Initialize(2, 0, os.fsencode(espeakng_loader.get_data_path()), 0)
    if rate <= 0 or engine.espeak_SetVoiceByName(b"en-us") or engine.espeak_SetParameter(1, 155, 0):
        raise RuntimeError("Cannot initialise the US English voice.")
    audio = bytearray()

    @c.CFUNCTYPE(c.c_int, c.c_void_p, c.c_int, c.c_void_p)
    def collect(samples, count, _events):
        if samples and count > 0:
            audio.extend(c.string_at(samples, count * 2))
        return 0

    engine.espeak_SetSynthCallback(collect)
    if engine.espeak_Synth(TEXT, c.c_size_t(len(TEXT) + 1), 0, 1, 0, 1, None, None) or not audio:
        raise RuntimeError("Could not generate speech.")
    engine.espeak_Terminate()
    with wave.open(str(output), "wb") as dest:
        dest.setparams((1, 2, rate, 0, "NONE", "uncompressed"))
        dest.writeframes(audio)


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
