"""Build a readable notice index from the files actually installed."""
from html import escape
from importlib.metadata import distributions
from pathlib import Path
import shutil
import xml.etree.ElementTree as ET
from urllib.parse import quote


def link(path, text):
    return f'<a href="{quote(path.as_posix())}">{escape(text)}</a>'


def citations(site, folder):
    # Also include citeproc's own Harvard example and locale translators.
    sources = [*sorted((site / "citeproc_styles/styles").rglob("*.csl")),
               *sorted((site / "citeproc/data/styles").rglob("*.csl")),
               *sorted((site / "citeproc/data/locales").rglob("*.xml"))]
    if len(sources) != 10868 + 63:
        raise ValueError("Review the new citation data before updating the index.")
    with (folder / "Citations.html").open("w", encoding="utf-8") as out:
        out.write("""<!doctype html><meta charset="utf-8"><title>Citation credits</title>
<h1>Citation Style Language</h1>
<p>These <a href="https://github.com/citation-style-language/styles">styles</a> and
<a href="https://github.com/citation-style-language/locales">locales</a> are included unchanged
under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.
Each link opens the original XML with the full credits and terms.</p>
<p>Use Find in your browser to look up a name or title.</p><ul>""")
        for path in sources:
            info = ET.parse(path).find("{*}info")
            if info is None or "by-sa/3.0" not in info.find("{*}rights").get("license", ""):
                raise ValueError(f"Check the rights in {path.name}")
            title = info.findtext("{*}title") or path.stem
            names = [item.text for item in info.findall("*/{*}name") if item.text]
            rights = " ".join(info.find("{*}rights").itertext())
            detail = " · ".join(filter(None, [", ".join(names), rights, info.findtext("{*}id")]))
            target = Path("..") / path.relative_to(folder.parent)
            out.write(f"<li>{link(target, title)} — {escape(detail)}</li>\n")
        out.write("</ul>")


def index(root, site, revision):
    folder = root / "licences"
    app = folder / "Verwrity"
    data = site / "verwrity/analysis/data"
    for name in ("SCOWL_LICENSE.txt", "WordNet_license.txt", "SPELLING_SOURCE.txt", "THESAURUS_SOURCE.txt"):
        shutil.copy2(data / name, app / name)
    citations(site, folder)
    with (folder / "index.html").open("w", encoding="utf-8") as out:
        out.write(f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>Verwrity licences and source</title>
<style>body{{max-width:60em;margin:2em auto;font:1.05em/1.5 system-ui;padding:0 1em}}</style>
<h1>Verwrity licences and source</h1>
<p>Verwrity is free software under the <a href="Verwrity/license.txt">GNU GPL version 3</a>.
It comes without warranty. You can copy, change and redistribute it under that licence.
See the <a href="Verwrity/THIRD_PARTY_NOTICES.txt">third-party credits</a> and
<a href="https://github.com/dkjroot/verwrity/tree/{revision}">source for this build</a>.</p>
<p>Setup downloads Python and its packages separately. Their own terms apply.
See the <a href="downloads.json">download addresses and SHA-256 checksums</a>,
<a href="Changes.txt">runtime changes</a> and <a href="Citations.html">citation credits</a>.</p>
<h2>Included notices</h2><ul>""")
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.name not in ("index.html", "Citations.html", "downloads.json"):
                relative = path.relative_to(folder)
                out.write("<li>" + link(relative, relative.as_posix()) + "</li>\n")
        out.write("</ul><h2>Python packages</h2><ul>")
        for dist in sorted(distributions(path=[str(site)]), key=lambda d: d.name.lower()):
            refs = []
            for item in dist.files or ():
                if not any(x in item.name.lower() for x in ("license", "licence", "copying", "notice")):
                    continue
                path = Path(dist.locate_file(item)).resolve()
                if path.is_file() and path.is_relative_to(root.resolve()):
                    refs.append(link(Path("..") / path.relative_to(root.resolve()), item.name))
            out.write(f"<li>{escape(dist.name)} {escape(dist.version)} {' '.join(refs)}</li>\n")
        out.write("</ul></html>")
