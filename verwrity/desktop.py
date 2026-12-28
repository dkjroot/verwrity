"""Double-click launcher for the installed, loopback-only application."""
from contextlib import contextmanager
from http.client import HTTPConnection
import hmac
import json
import multiprocessing
import os
from pathlib import Path
import secrets
import subprocess
import sys
from threading import Thread
import webbrowser

from verwrity.ai.media import FFMPEG_ENV, MediaError, executable
from verwrity.desktop_library import copy_library, data_home, find_library, prepare
from verwrity.project.files import atomic_write

HOST = "127.0.0.1"
PORT = 8000
URL = f"http://{HOST}:{PORT}"


@contextmanager
def instance_lock(home):
    home.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (home / "instance.lock").open("a+b") as lock:
        try:
            if sys.platform == "win32":
                import msvcrt
                lock.seek(0)
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            yield False
        else:
            yield True


def verify(token, port=PORT):
    # Never send the shared secret to an unknown service occupying our port.
    connection = HTTPConnection(HOST, port, timeout=2)
    challenge = secrets.token_hex(24)
    try:
        connection.request("GET", "/health", headers={"X-Verwrity-Challenge": challenge})
        response = connection.getresponse()
        proof = hmac.digest(token, challenge.encode(), "sha256").hex()
        return (response.status == 200 and hmac.compare_digest(response.getheader("X-Verwrity-Proof", ""), proof)
                and json.loads(response.read(1024)) == {"status": "ok", "service": "verwrity"})
    finally:
        connection.close()


def create_desktop_app(home, token, port=PORT):
    from flask import request
    from werkzeug.wrappers import Response
    from verwrity.web.app import create_app
    private = home / "private"
    private.mkdir(mode=0o700, parents=True, exist_ok=True)
    key = private / "session.key"
    if not key.exists():
        atomic_write(key, secrets.token_bytes(32))
    app = create_app(library_root=home / "library", private_root=private, cpu_only=True)
    app.config.update(SECRET_KEY=key.read_bytes(), SESSION_COOKIE_SAMESITE="Strict",
                      SESSION_COOKIE_NAME="verwrity_desktop", DEBUG=False)
    authority = f"{HOST}:{port}"
    handler = app.wsgi_app

    def local(environ, start_response):
        # Check before Flask's project recovery hooks can read the request body.
        if (environ.get("HTTP_HOST") != authority or
                environ.get("HTTP_SEC_FETCH_SITE") in ("cross-site", "same-site") or
                environ.get("HTTP_ORIGIN", "http://"+authority) != "http://"+authority or
                (environ["REQUEST_METHOD"] not in ("GET", "HEAD") and "HTTP_ORIGIN" not in environ)):
            return Response("Open Verwrity from the desktop launcher.", 403)(environ, start_response)
        return handler(environ, start_response)
    app.wsgi_app = local

    @app.after_request
    def identify(response):
        if request.path == "/health" and (nonce := request.headers.get("X-Verwrity-Challenge")):
            response.headers["X-Verwrity-Proof"] = hmac.digest(token, nonce.encode(), "sha256").hex()
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "same-origin"
        return response
    return app


@contextmanager
def server():
    from werkzeug.serving import make_server, WSGIRequestHandler

    class Quiet(WSGIRequestHandler):
        timeout = 15
        def log(self, *args, **kwargs):
            pass

    def dispatch(environ, start_response):
        return httpd.application(environ, start_response)
    try:
        httpd = make_server(HOST, PORT, dispatch, threaded=True, request_handler=Quiet)
    except (OSError, SystemExit) as error:
        raise RuntimeError(
            "Verwrity couldn't open its local address. If you already have Verwrity open, "
            "save your work and quit that copy first. If you don't, please include this "
            f"address when asking for help\n\n{URL}") from error
    # ThreadingMixIn waits for outstanding writes on server_close.
    httpd.daemon_threads = False
    with httpd:
        yield httpd


def open_folder(path):
    if sys.platform == "win32":
        os.startfile(path)
    else:
        subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", str(path)])


def load_ffmpeg(home):
    setting = home / "private/ffmpeg.txt"
    if setting.is_file():
        os.environ[FFMPEG_ENV] = setting.read_text(encoding="utf-8")
    else:
        # The desktop launcher uses only its own explicit selection.
        os.environ.pop(FFMPEG_ENV, None)


def set_ffmpeg(home, value):
    """Only the native launcher can change the program. Never trust a project path."""
    setting = home / "private/ffmpeg.txt"
    if not value:
        setting.unlink(missing_ok=True)
        os.environ.pop(FFMPEG_ENV, None)
        return
    path = executable(value)
    check = subprocess.run([path, "-hide_banner", "-protocols"], capture_output=True,
                           timeout=10, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if check.returncode or b"fd" not in check.stdout.partition(b"Output:")[0].split():
        raise MediaError("Choose a current FFmpeg build with the fd input protocol.")
    atomic_write(setting, path.encode("utf-8"))
    os.environ[FFMPEG_ENV] = path


def media_controls(panel, home, dialogs):
    from tkinter import filedialog, ttk

    def refresh():
        path = os.environ.get(FFMPEG_ENV)
        status.configure(text=f"FFmpeg\n{path}" if path else "FFmpeg is optional and hasn't been set up.")
        forget.configure(state="normal" if path else "disabled")

    def change(value):
        try:
            set_ffmpeg(home, value)
            refresh()
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            dialogs.showerror("Couldn't change FFmpeg", str(error))

    def select():
        path = filedialog.askopenfilename(title="Choose the ffmpeg program", parent=panel)
        if path and dialogs.askokcancel("Use FFmpeg?", f"Verwrity will run this program on your computer. "
                                      f"Only continue if you trust it.\n\n{path}"):
            change(path)

    status = ttk.Label(panel, wraplength=320, justify="center")
    status.pack(pady=4)
    ttk.Button(panel, text="Choose FFmpeg…", command=select).pack(fill="x", pady=4)
    forget = ttk.Button(panel, text="Forget FFmpeg", command=lambda: change(None))
    forget.pack(fill="x", pady=4)
    refresh()


def welcome(parent, destination, dialogs, choose):
    """Only offer a folder picker to someone bringing over an old library."""
    from tkinter import Toplevel, ttk
    window = Toplevel(parent)
    window.title("Welcome to Verwrity")
    window.resizable(False, False)
    panel = ttk.Frame(window, padding=24)
    panel.pack(fill="both")
    ready = False
    last = Path.home()

    def clear():
        for child in panel.winfo_children():
            child.destroy()

    def explain(text):
        ttk.Label(panel, text=text, wraplength=390, justify="left").pack(anchor="w", pady=(0, 12))

    def button(label, action):
        control = ttk.Button(panel, text=label, command=action)
        control.pack(fill="x", pady=4)
        control.bind("<Return>", lambda event: control.invoke())
        return control

    def finish(source=None):
        nonlocal ready
        try:
            if source is None:
                destination.mkdir(mode=0o700, parents=True)
            else:
                copy_library(source, destination)
        except (OSError, ValueError) as error:
            dialogs.showerror("Couldn't set up your library", str(error), parent=window)
            return
        ready = True
        window.destroy()

    def browse():
        nonlocal last
        selected = choose(parent=window, title="Choose your old Verwrity folder",
                          initialdir=str(last), mustexist=True)
        if not selected:
            return
        last = Path(selected)
        try:
            source = find_library(last)
        except (OSError, ValueError) as error:
            dialogs.showerror("Couldn't find a library", str(error), parent=window)
            return
        clear()
        explain(f"Verwrity found your library here\n\n{source}")
        explain("Your writing will be copied into a new library on this computer. "
                "Your originals will stay where they are. AI settings, keys and models stay behind.")
        button("Copy this library", lambda: finish(source))
        button("Choose another folder…", browse)
        button("Back", start)

    def bring_over():
        clear()
        launcher = "run.cmd" if sys.platform == "win32" else "run.command"
        explain(f"Choose the old Verwrity folder, the one containing {launcher}. "
                "It'll be wherever you saved or unpacked Verwrity. "
                "If you have a backup, you can choose the folder containing your project files instead.")
        explain("You'll see the library Verwrity found before anything is copied.")
        button("Choose folder…", browse).focus_set()
        button("Back", start)

    def start():
        clear()
        explain("New to Verwrity? We'll make a library on this computer for your writing. "
                "You can open an existing project ZIP in Verwrity later.")
        button("Start writing", finish).focus_set()
        ttk.Separator(panel).pack(fill="x", pady=16)
        explain("Already used Verwrity on another computer or run it from source?")
        button("Copy an existing library…", bring_over)

    start()
    window.bind("<Escape>", lambda event: window.destroy())
    window.wait_window()
    return ready


def launch(window, home, dialogs, choose):
    from tkinter import ttk
    identity = home / "instance.key"
    with instance_lock(home) as first:
        if not first:
            try:
                verified = verify(identity.read_bytes(), PORT)
            except (OSError, ValueError):
                verified = False
            if verified:
                webbrowser.open(URL)
            else:
                dialogs.showinfo("Verwrity is starting", "Check the other Verwrity window and try again.")
            return
        with server() as httpd:
            if not prepare(home, dialogs, lambda folder: welcome(window, folder, dialogs, choose)):
                return
            load_ffmpeg(home)
            token = secrets.token_bytes(32)
            atomic_write(identity, token)
            app = httpd.application = create_desktop_app(home, token, PORT)
            thread = Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            try:
                if not verify(token, PORT):
                    raise RuntimeError("The local server didn't answer. Please reopen Verwrity.")
                panel = ttk.Frame(window, padding=22)
                panel.pack()
                ttk.Label(panel, text=f"Verwrity is running at {URL}.\nClosing a browser tab leaves it running.").pack(pady=8)
                def quit_app():
                    if dialogs.askokcancel("Quit Verwrity", "Save your writing and close the browser tab first. Quit Verwrity now?"):
                        window.quit()
                for label, action in (("Open Verwrity", lambda: webbrowser.open(URL)),
                                      ("Open my library", lambda: open_folder(home / "library/local-user"))):
                    ttk.Button(panel, text=label, command=action).pack(fill="x", pady=4)
                licences = Path(sys.prefix) / "licences" / "index.html"
                if licences.is_file():
                    ttk.Button(panel, text="Licences and source",
                               command=lambda: webbrowser.open(licences.as_uri())).pack(fill="x", pady=4)
                media_controls(panel, home, dialogs)
                ttk.Button(panel, text="Quit", command=quit_app).pack(fill="x", pady=4)
                window.protocol("WM_DELETE_WINDOW", quit_app)
                window.deiconify()
                window.after(100, lambda: webbrowser.open(URL))
                window.mainloop()
            finally:
                httpd.shutdown()
                thread.join()
                worker = app.extensions["ocr_worker"]
                worker.interrupt()
                httpd.server_close()
                worker.stop()
                identity.unlink(missing_ok=True)


def main():
    from tkinter import Tk, filedialog, messagebox
    window = Tk()
    window.withdraw()
    window.title("Verwrity")
    try:
        home = data_home()
        home.mkdir(mode=0o700, parents=True, exist_ok=True)
        os.environ.update(HF_HUB_DISABLE_TELEMETRY="1", HF_HOME=str(home / "cache" / "huggingface"),
                          TORCH_HOME=str(home / "cache" / "torch"))
        os.chdir(home)
        launch(window, home, messagebox, filedialog.askdirectory)
    except Exception as error:
        messagebox.showerror("Verwrity couldn't start", str(error))
        return 1
    finally:
        window.destroy()
    return 0


if __name__ == "__main__":
    multiprocessing.freeze_support()
    raise SystemExit(main())
