"""Streaming local audio-file conversion, without inference or persistent files."""

from array import array
from dataclasses import dataclass
from contextlib import closing
import sys

from verwrity.ai.media import MediaError
from verwrity.ai.pcm import RATE as IMPORT_RATE, decode, wav

IMPORT_PROTOCOL = "wav-sections-v2"
MAX_SECTIONS = 500
MAX_SECTION_SECONDS = 45


class AudioImportError(ValueError):
    pass


@dataclass(frozen=True)
class AudioSection:
    audio: bytes
    start: float
    end: float
    quiet: bool


def _sections(blocks):
    # Match the microphone's 4096-sample quiet/maximum-duration boundaries.
    pending, partial = bytearray(), bytearray()
    total, start, silence, speech, emitted = 0, 0, 0, False, 0
    def section():
        nonlocal start, silence, speech, emitted
        emitted += 1
        if emitted > MAX_SECTIONS:
            raise AudioImportError("This dictation reached 500 sections. Completed sections are retained; start a fresh dictation for the remainder.")
        result = AudioSection(wav(pending), start / IMPORT_RATE, total / IMPORT_RATE, not speech)
        pending.clear()
        start, silence, speech = total, 0, False
        return result
    def push(block):
        nonlocal total, silence, speech
        values = array("h", block)
        if sys.byteorder != "little": values.byteswap()
        total += len(values)
        pending.extend(block)
        if sum(value * value for value in values) / len(values) > (.003 * 32768) ** 2:
            silence, speech = 0, True
        else:
            silence += len(values)
    for data in blocks:
        partial.extend(data)
        while len(partial) >= 8192:
            block = partial[:8192]
            del partial[:8192]
            push(block)
            if (total - start >= IMPORT_RATE * MAX_SECTION_SECONDS or
                    total - start >= IMPORT_RATE * 8 and silence >= IMPORT_RATE * 1.2):
                yield section()
    if partial: push(partial)
    if pending: yield section()


def prepare_audio(encoded_audio):
    """Decode a seekable audio file into independent WAV sections."""
    try:
        with closing(decode(encoded_audio)) as blocks:
            found = False
            for section in _sections(blocks):
                found = True
                yield section
            if not found:
                raise AudioImportError("The file contains no decodable audio.")
    except MediaError as error:
        raise AudioImportError(str(error)) from None
    except AudioImportError:
        raise
    except Exception:
        raise AudioImportError("This file could not be decoded as audio. Try exporting it as PCM WAV.") from None
