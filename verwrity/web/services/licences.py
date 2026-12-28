"""Offline Help documents, limited to the notices shipped with Verwrity."""
from importlib.metadata import distribution
import json
from pathlib import Path
import sys


PACKAGE = Path(__file__).resolve().parents[2]
DATA = PACKAGE / "analysis/data"
DOCUMENTS = {
    "gpl": ("GNU GPL version 3", "license.txt"),
    "licensing": ("Licensing notes", "LICENSING.md"),
    "credits": ("Third-party credits", "THIRD_PARTY_NOTICES.txt"),
    "editor": ("Editor libraries", "third_party/browser-editor-licenses.txt"),
    "tiptap": ("Tiptap PM", "third_party/tiptap-pm.txt"),
    "three": ("Three.js", "third_party/three-LICENSE.txt"),
    "bibtex": ("BibTeX parser", "third_party/bibtexparser.txt"),
}


def document(key):
    """Use the checkout when running from source and the wheel metadata after installation."""
    _, name = DOCUMENTS[key]
    if (PACKAGE.parent / "pyproject.toml").is_file():
        return (PACKAGE.parent / name).read_bytes()
    dist = distribution("verwrity")
    for item in dist.files or ():
        if item.as_posix().endswith(".dist-info/licenses/" + name):
            return dist.locate_file(item).read_bytes()
    raise FileNotFoundError(name)


def help_credits(desktop):
    source = None
    info = Path(sys.prefix) / "SOURCE.json"
    if desktop and info.is_file():
        record = json.loads(info.read_bytes())
        if record["url"].startswith("https://github.com/dkjroot/verwrity/releases"):
            source = record
    return {
        "documents": {key: title for key, (title, _) in DOCUMENTS.items()},
        "wordnet": (DATA / "WordNet_license.txt").read_text(encoding="utf-8"),
        "scowl": (DATA / "SCOWL_LICENSE.txt").read_text(encoding="utf-8"),
        "source": source,
    }
