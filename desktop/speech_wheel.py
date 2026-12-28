"""Adapt the pinned MIT Faster Whisper wheel for array-only desktop inference."""
import base64
import csv
import hashlib
from io import StringIO
import re
import zipfile


def rewrite(original, adapted):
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
