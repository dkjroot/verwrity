"""Adapt the pinned MIT Faster Whisper wheel for array-only desktop inference."""
import base64
import csv
import hashlib
from io import StringIO
import re
import subprocess
import zipfile


def _rewrite(original, adapted):
    # Keep the upstream notice, VAD and inference code. Verwrity always passes
    # mono float32 arrays. Fail closed on upstream packaging/API changes.
    records = StringIO(newline="")
    writer = csv.writer(records)
    with zipfile.ZipFile(original) as source, zipfile.ZipFile(adapted, "w") as dest:
        record, = [n for n in source.namelist() if n.endswith(".dist-info/RECORD")]
        metadata = record.removesuffix("RECORD") + "METADATA"
        audio = "faster_whisper/audio.py"
        for entry in source.infolist():
            name = entry.filename
            if name == record:
                continue
            data = source.read(entry)
            if name == metadata:
                data, removed = re.subn(rb"(?im)^Requires-Dist: av>=11\r?\n", b"", data)
                if removed != 1:
                    raise ValueError("Review Faster Whisper's media dependency")
            if name == audio:
                _, tail = data.split(b"def pad_or_trim(")
                data = (b'# Verwrity desktop adaptation of SYSTRAN Faster Whisper 1.2.1 (MIT).\n'
                        b'import numpy as np\n\n'
                        b'def decode_audio(*args, **kwargs):\n'
                        b'    raise ValueError("Verwrity supplies decoded PCM arrays.")\n\n'
                        b'def pad_or_trim(' + tail)
            dest.writestr(entry, data)
            digest = base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b"=").decode()
            writer.writerow([name, "sha256=" + digest, len(data)])
        writer.writerow([record, "", ""])
        dest.writestr(source.getinfo(record), records.getvalue().encode())


def desktop_requirements(python, lock, work):
    """Verify upstream first, then install the adapted local wheel with pip's
    normal hash and dependency checks still enabled for the whole environment.
    """
    text = lock.read_text(encoding="utf-8")
    requirement, = re.findall(r"(?m)^faster-whisper==1\.2\.1 \\\n +--hash=sha256:[a-f0-9]{64}$", text)
    original = work / "upstream"
    original.mkdir()
    pin = original / "speech.txt"
    pin.write_text(requirement + "\n", encoding="utf-8")
    subprocess.run([python, "-I", "-m", "pip", "download", "--no-deps", "--only-binary=:all:",
                    "--require-hashes", "-r", pin, "-d", original], check=True)
    wheel, = original.glob("faster_whisper-*.whl")
    adapted = work / wheel.name
    _rewrite(wheel, adapted)
    digest = hashlib.sha256(adapted.read_bytes()).hexdigest()
    result = work / "desktop.txt"
    result.write_text(text.replace(requirement, f"{adapted.as_uri()} --hash=sha256:{digest}"), encoding="utf-8")
    return result
