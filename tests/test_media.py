"""Desktop media policy, speech fidelity and the optional decoder boundary."""
from io import BytesIO
import importlib.util
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from unittest import TestCase, skipUnless
from unittest.mock import patch
import wave

from verwrity.ai.media import FFMPEG_ENV, MediaError, audio_blocks
from verwrity.ai.ocr import OCRError
from verwrity.ai.ocr_capture import capture_video
from verwrity.ai.pcm import decode, speech_wav
from verwrity.ai.stt import AudioInput, STTRequestError, _decode_audio
from verwrity.desktop import load_ffmpeg, set_ffmpeg


class ExternalMediaTest(TestCase):
    def test_only_explicit_absolute_program_is_used_and_can_be_forgotten(self):
        with TemporaryDirectory() as tmp, patch.dict(os.environ, {FFMPEG_ENV: ""}), \
                patch("subprocess.run") as run:
            home = Path(tmp)
            program = home / "FFmpeg β" / "ffmpeg.exe"
            program.parent.mkdir()
            program.touch(mode=0o700)
            with self.assertRaises(MediaError):
                set_ffmpeg(home, "ffmpeg")
            run.assert_not_called()
            run.return_value = subprocess.CompletedProcess([], 0, b"Input:\n  pipe\nOutput:\n  fd\n")
            with self.assertRaisesRegex(MediaError, "fd input"):
                set_ffmpeg(home, program)
            self.assertFalse(os.environ[FFMPEG_ENV])
            run.return_value = subprocess.CompletedProcess([], 0, b"Input:\n  fd\nOutput:\n  pipe\n")
            set_ffmpeg(home, program)
            self.assertEqual(run.call_args.args[0], [str(program), "-hide_banner", "-protocols"])
            del os.environ[FFMPEG_ENV]
            load_ffmpeg(home)
            self.assertEqual(os.environ[FFMPEG_ENV], str(program))
            set_ffmpeg(home, None)
            load_ffmpeg(home)
            self.assertNotIn(FFMPEG_ENV, os.environ)

    def test_video_explains_setup_without_running_a_command(self):
        with patch.dict(os.environ, {FFMPEG_ENV: ""}), patch("subprocess.Popen") as run:
            with self.assertRaisesRegex(OCRError, "Import photos.*VERWRITY_FFMPEG"):
                list(capture_video(BytesIO(b"movie")))
            run.assert_not_called()

    def test_cancelling_closes_child_and_only_fd_input_allowed(self):
        with patch.dict(os.environ, {FFMPEG_ENV: "/program"}), patch("verwrity.ai.media.executable",
                return_value="/program"), patch("subprocess.Popen") as spawn:
            child = spawn.return_value
            child.poll.return_value = None
            child.stdout = BytesIO(bytes(65536))
            blocks = audio_blocks(BytesIO(b"private content"), 16000)
            self.assertEqual(len(next(blocks)), 32768)
            blocks.close()
            args = spawn.call_args.args[0]
            self.assertEqual(args[args.index("-protocol_whitelist") + 1], "fd")
            self.assertEqual(args[args.index("-i") + 1], "fd:")
            self.assertNotIn("concat", args[args.index("-format_whitelist") + 1])
            self.assertFalse(spawn.call_args.kwargs.get("shell"))
            child.kill.assert_called_once()
            child.wait.assert_called_once()
            self.assertTrue(child.stdout.closed)

    @skipUnless(os.environ.get(FFMPEG_ENV), "Set VERWRITY_FFMPEG to test installed executable")
    def test_real_program_accepts_probe_and_rejects_playlists(self):
        with TemporaryDirectory() as tmp, patch.dict(os.environ):
            set_ffmpeg(Path(tmp), os.environ[FFMPEG_ENV])
            with self.assertRaises(MediaError):
                list(audio_blocks(BytesIO(b"ffconcat version 1.0\nfile 'private.wav'\n"), 16000))


@skipUnless(importlib.util.find_spec("numpy"), "audio-import extra")
class PCMTest(TestCase):
    def test_integer_widths_and_stereo_downmix(self):
        for width, raw in [(1, "0080ff80"), (2, "00800000007f0000"),
                           (3, "00008000000000007f000000"), (4, "00000080000000000000007f00000000")]:
            with self.subTest(width=width):
                data = BytesIO()
                with wave.open(data, "wb") as audio:
                    audio.setparams((2, width, 16000, 0, "NONE", "not compressed"))
                    audio.writeframes(bytes.fromhex(raw))
                self.assertEqual(b"".join(decode(data)), bytes.fromhex("00c0 803f"))

    def test_resampling_preserves_speech_band_and_rejects_aliasing(self):
        import numpy as np
        for rate in (22050, 44100, 48000):
            time = np.arange(rate) / rate
            signal = .4 * np.sin(2*np.pi*1000*time) + .4 * np.sin(2*np.pi*10000*time)
            result = _decode_audio(AudioInput(speech_wav(signal, rate), "audio/wav"))
            self.assertEqual(len(result), 16000)
            expected = .4 * np.sin(2*np.pi*1000*np.arange(16000)/16000)
            self.assertLess(np.max(np.abs(result - expected)[64:-64]), .001)

    def test_clipping_and_short_recording_limit(self):
        with patch.dict(os.environ, {FFMPEG_ENV: ""}), patch("subprocess.Popen") as run:
            audio = speech_wav([-1.1, -0.1, 0., 1., 1.2], 16000)
            self.assertEqual(b"".join(decode(BytesIO(audio))), bytes.fromhex("0080 33f3 0000 ff7f ff7f"))
            with self.assertRaisesRegex(STTRequestError, "five minutes"):
                from verwrity.ai.pcm import wav
                _decode_audio(AudioInput(wav(bytes(2 * 16000 * 301)), "audio/wav"))
            with self.assertRaisesRegex(STTRequestError, "FFmpeg"):
                _decode_audio(AudioInput(b"compressed", "audio/webm"))
            run.assert_not_called()
