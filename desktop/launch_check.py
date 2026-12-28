"""Exercise the real window, local server and second launch with a fresh library."""
import os
from pathlib import Path
import tempfile
import tkinter
from tkinter import ttk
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
        def press(label):
            def find_button(widget):
                if isinstance(widget, ttk.Button) and widget.cget("text") == label:
                    return widget
                for child in widget.winfo_children():
                    if found := find_button(child):
                        return found
            control = find_button(root)
            if control is None:
                errors.append(AssertionError(f"Missing first-run control {label}"))
                for child in root.winfo_children():
                    if isinstance(child, tkinter.Toplevel):
                        child.destroy()
                return
            control.invoke()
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
            # Exercise the actual first-run controls without opening a native picker.
            old = Path(tmp) / "Old Verwrity"
            source = old / "user_files/local-user"
            source.mkdir(parents=True)
            (source / "Example.verwrity.zip").write_bytes(b"fixture")
            target = Path(tmp) / "Copied/library/local-user"
            def copy_existing():
                press("Copy an existing library…")
                press("Choose folder…")
                press("Copy this library")
            root.after(100, copy_existing)
            assert desktop.welcome(root, target, dialogs, Mock(return_value=str(old)))
            assert (target / "Example.verwrity.zip").read_bytes() == b"fixture"
            assert (source / "Example.verwrity.zip").read_bytes() == b"fixture"
            choose = Mock(return_value="")
            def cancel_import():
                press("Copy an existing library…")
                press("Choose folder…")
                press("Back")
                press("Start writing")
            root.after(100, cancel_import)
            root.after(1200, exercise)
            desktop.launch(root, home, dialogs, choose)
            choose.assert_called_once()
            dialogs.askyesnocancel.assert_not_called()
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
