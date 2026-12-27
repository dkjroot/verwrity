"""Check the local library before starting Verwrity. The server never converts files."""

from datetime import datetime
from pathlib import Path
import socket
import errno

from scripts.convert_project import ARCHIVE_VERSION, scan_library, upgrade_library


def prepare_library(library):
    pending, skipped = scan_library(library)
    for name, reason in skipped:
        print(f"Leaving {name} alone ({reason}).")
    if not pending:
        return True

    projects = sum(len(name.parts) == 1 for name in pending)
    drafts = len(pending) - projects
    stamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
    backup = library.parent / f"backup-before-v{ARCHIVE_VERSION}-{stamp}"
    print("Some of your writing is saved in an older Verwrity format.")
    print(f"  {projects} saved {'project' if projects == 1 else 'projects'}")
    print(f"  {drafts} recovery {'copy' if drafts == 1 else 'copies'}")
    print(f"Before upgrading to version {ARCHIVE_VERSION}, Verwrity will save the originals in")
    print(f"  {backup.resolve()}")
    print("Your projects will keep their names. If you skip this, you can still upgrade a copy when you open a project.")
    while True:
        try:
            choice = input("Back up and upgrade now? [Y]es, [N]ot now or [Q]uit: ").strip().lower()
        except (EOFError, KeyboardInterrupt):
            print("\nNo files changed.")
            return False
        if choice in ("q", "quit"):
            return False
        if choice in ("n", "no"):
            print("Starting without upgrading. I'll ask again next time.")
            return True
        if choice in ("y", "yes"):
            break
    count = upgrade_library(library, backup, pending)
    print(f"Upgraded {count} files. Keep your backup at {backup.resolve()}")
    return True


def main():
    # A second launcher mustn't upgrade files under a running server.
    try:
        with socket.socket() as check:
            if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                check.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            else:
                check.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            check.bind(("127.0.0.1", 8000))
            check.listen(1)
            if not prepare_library(Path("user_files/local-user")):
                return 0
    except (OSError, ValueError) as exc:
        if isinstance(exc, OSError) and exc.errno == errno.EADDRINUSE:
            print("Port 8000 is already in use. If Verwrity is running, open http://127.0.0.1:8000 instead.")
        else:
            print(f"Verwrity couldn't start. {exc}")
        return 1
    from verwrity.web.app import main as serve
    print("Starting Verwrity. Open http://127.0.0.1:8000 in your browser.")
    print("Press Ctrl-C to stop the server.")
    serve()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
