"""Local, opt-in FFmpeg. Never take a program name or flags from an upload."""
from contextlib import contextmanager
import os
from pathlib import Path
import queue
import re
import shutil
import subprocess
from tempfile import TemporaryFile
from threading import Thread

FFMPEG_ENV = "VERWRITY_FFMPEG"
# Explicitly exclude playlists, concatenation scripts and image sequences.
FORMATS = "wav,mp3,mov,mp4,m4a,3gp,3g2,mj2,aac,flac,ogg,matroska,webm,aiff,asf,amr,avi"


class MediaError(ValueError):
    pass


def executable(value):
    path = Path(value)
    if (not path.is_absolute() or not path.is_file() or not os.access(path, os.X_OK)
            or (os.name == "nt" and path.suffix.lower() != ".exe")):
        raise MediaError("Choose the FFmpeg program itself, using its full path. Check that it can run.")
    return str(path)


@contextmanager
def _input(source):
    # fd: on a regular file supports seeking (including MP4 indexes at EOF).
    # Only small in-memory speech tests and fixtures need an extra copy.
    # A buffered seek to zero can leave the OS descriptor past the header
    # after wave.open() probed it. Discard that read buffer before spawning.
    source.seek(0, os.SEEK_END)
    source.seek(0)
    try:
        source.fileno()
    except (AttributeError, OSError):
        with TemporaryFile() as spool:
            shutil.copyfileobj(source, spool)
            spool.seek(0)
            yield spool
    else:
        yield source


@contextmanager
def _decode(source, output, *, pixels=None):
    binary = os.environ.get(FFMPEG_ENV)
    if not binary:
        alternative = "Import photos" if pixels else "Use an uncompressed PCM WAV file"
        raise MediaError(f"{alternative} or set up FFmpeg. Click Choose FFmpeg in the desktop window, "
                         f"or set {FFMPEG_ENV} before starting from source.")
    args = [executable(binary), "-nostdin", "-hide_banner", "-nostats", "-loglevel",
            "info" if pixels else "error", "-xerror", "-protocol_whitelist", "fd",
            "-format_whitelist", FORMATS]
    if pixels:
        args += ["-max_pixels", str(pixels)]
    args += ["-i", "fd:", *output, "pipe:1"]
    with _input(source) as stream:
        try:
            process = subprocess.Popen(args, stdin=stream, stdout=subprocess.PIPE,
                stderr=subprocess.PIPE if pixels else subprocess.DEVNULL,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except OSError:
            raise MediaError("Could not start FFmpeg. Check the program you chose.") from None
        try:
            yield process
            if process.wait(timeout=10):
                raise MediaError("FFmpeg couldn't read this file. Check the format and use a current FFmpeg build with fd support.")
        finally:
            if process.poll() is None:
                process.kill()
            process.wait()
            process.stdout.close()
            if process.stderr:
                process.stderr.close()


def audio_blocks(source, rate):
    args = ["-map", "0:a:0", "-vn", "-sn", "-dn", "-ac", "1", "-ar", str(rate),
            "-c:a", "pcm_s16le", "-f", "s16le"]
    with _decode(source, args) as process:
        while block := process.stdout.read(32768):
            yield block


def _timings(stream, timings):
    # Drain diagnostics concurrently. Only pass selected frame times and the
    # original frame interval to the caller. Discard private file metadata.
    step = 1 / 30
    try:
        while line := stream.readline(4096):
            if not line.startswith(b"[Parsed_showinfo_"):
                continue
            if match := re.search(rb"frame_rate:\s*(\d+)/(\d+)", line):
                num, den = map(int, match.groups())
                if num and den:
                    step = den / num
            if match := re.search(rb"\bn:\s*\d+\s+pts:.*?pts_time:([0-9.eE+-]+)", line):
                timings.put_nowait((float(match[1]), step))
    except (ValueError, queue.Full):
        # Invalid diagnostic output must not block the child on a full pipe.
        while stream.read(4096):
            pass


def video_frames(source, interval, pixels):
    # Select before RGB conversion. FFmpeg applies the phone's display matrix.
    filters = f"select='isnan(prev_selected_t)+gte(t-prev_selected_t,{interval})',showinfo"
    args = ["-map", "0:V:0", "-an", "-sn", "-dn", "-vf", filters, "-fps_mode", "passthrough",
            "-threads", "1", "-pix_fmt", "rgb24", "-c:v", "ppm", "-f", "image2pipe"]
    with _decode(source, args, pixels=pixels) as process:
        timings = queue.Queue(maxsize=128)
        reader = Thread(target=_timings, args=(process.stderr, timings), daemon=True)
        reader.start()
        try:
            frames = process.stdout
            while magic := frames.readline(8):
                width, height = map(int, frames.readline(64).split())
                if (magic != b"P6\n" or frames.readline(8) != b"255\n"
                        or min(width, height) < 1 or width * height > pixels):
                    raise MediaError("Invalid video frame or more than 48 million pixels.")
                data = frames.read(width * height * 3)
                if len(data) != width * height * 3:
                    raise MediaError("FFmpeg returned an incomplete video frame.")
                try:
                    timestamp, step = timings.get(timeout=5)
                except queue.Empty:
                    raise MediaError("Couldn't read video timestamps. Check your FFmpeg version.") from None
                yield (width, height), data, timestamp, step
        except BaseException:
            process.kill()
            raise
        finally:
            reader.join(timeout=2)
