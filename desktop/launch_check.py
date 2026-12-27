"""Exercise the real window, local server and second launch with a fresh library."""
import os
from pathlib import Path
import tempfile
import tkinter
from unittest.mock import Mock, patch
from urllib.request import build_opener, ProxyHandler
from verwrity import desktop
import socket


def run():
    # An existing source installation may own the normal recovery address.
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        desktop.PORT = probe.getsockname()[1]
    desktop.URL = f"http://127.0.0.1:{desktop.PORT}"
    root = tkinter.Tk()
    root.withdraw()
    with tempfile.TemporaryDirectory() as tmp, patch("webbrowser.open") as opened:
        home = Path(tmp) / "New library β"
        dialogs = Mock()
        dialogs.askyesnocancel.return_value = False
        previous = Path.cwd()
        os.chdir(tmp)
        errors = []
        def exercise():
            try:
                if not opened.call_count:
                    root.after(200, exercise)
                    return
                opened.assert_called_once_with(desktop.URL)
                desktop.launch(root, home, dialogs, None)
                assert opened.call_count == 2
                with build_opener(ProxyHandler({})).open(desktop.URL, timeout=5) as response:
                    assert b"editor.bundle.js" in response.read()
            except BaseException as error:
                errors.append(error)
            finally:
                if errors or opened.call_count:
                    root.quit()
        try:
            root.after(1200, exercise)
            desktop.launch(root, home, dialogs, None)
            if errors:
                raise errors[0]
            assert not (home / "instance.key").exists()
            assert (home / "library/local-user").is_dir()
            print("Desktop controls, health, second launch and shutdown passed.")
        finally:
            os.chdir(previous)
            root.destroy()


if __name__ == "__main__":
    run()
