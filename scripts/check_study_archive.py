"""Opt-in ZIP64 exercise for a disposable library. Uses about 13 GiB of disk."""
from hashlib import sha256
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
from time import perf_counter
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from verwrity.domain.story import StoryProject
from verwrity.project.archive import export_project, import_project, write_project


def check():
    runtime = ROOT / ".test-runtime"
    runtime.mkdir(exist_ok=True)
    if shutil.disk_usage(runtime).free < 15 * 1024**3:
        raise RuntimeError("The synthetic check needs 15 GiB of temporary free space.")
    with TemporaryDirectory(dir=runtime) as folder:
        library = Path(folder)
        originals = library / "originals"
        originals.mkdir()
        project = StoryProject.demo()
        sources = []
        block = b"x" * 1024**2
        start = perf_counter()
        for i in range(101):
            path = originals / "incoming"
            digest = sha256()
            with path.open("wb") as f:
                for _ in range(4097 if not i else 1):
                    f.write(block)
                    digest.update(block)
                f.write(str(i).encode())
                digest.update(str(i).encode())
            key = digest.hexdigest()
            sources.append(dict(id=str(uuid4()), title=str(i), hash=key, size=path.stat().st_size,
                                file="lecture.bin"))
            path.rename(originals / key)
        project.study = {"sources":sources}
        before = perf_counter()
        _, thin = export_project(project)
        elapsed = perf_counter() - before
        assert len(thin) < 100000
        backup = library / "transfer.zip"
        with backup.open("w+b") as stream:
            write_project(project,stream,originals=originals)
        assert backup.stat().st_size > 2**32
        restored = import_project(backup,originals=library / "second")
        assert restored.study == project.study
        assert len(list((library / "second").iterdir())) == len(sources)
        print(f"PASS: {backup.stat().st_size:,} bytes, {len(sources)} files, "
              f"{len(thin):,} byte draft in {elapsed:.3f}s, total {perf_counter()-start:.2f}s.")


if __name__ == "__main__":
    check()
