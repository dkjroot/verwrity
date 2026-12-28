"""Build a readable notice index from the files actually installed."""
from html import escape
from html.parser import HTMLParser
from posixpath import normpath
import json
from pathlib import Path
import shutil
import xml.etree.ElementTree as ET
from urllib.parse import quote, unquote, urlsplit

if __package__:
    from .audit import digest, inventory, references
else:
    from audit import digest, inventory, references


def link(path, text):
    return f'<a href="{quote(path.as_posix())}">{escape(text)}</a>'


def citations(site, folder):
    # Also include citeproc's own Harvard example and locale translators.
    sources = [*sorted((site / "citeproc_styles/styles").rglob("*.csl")),
               *sorted((site / "citeproc/data/styles").rglob("*.csl")),
               *sorted((site / "citeproc/data/locales").rglob("*.xml"))]
    if len(sources) != 10868 + 63 or sum(p.suffix == ".csl" for p in sources) != 10868:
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
            rights_node = info.find("{*}rights") if info is not None else None
            if rights_node is None or rights_node.get("license", "").rstrip("/") not in {
                    "http://creativecommons.org/licenses/by-sa/3.0", "https://creativecommons.org/licenses/by-sa/3.0"}:
                raise ValueError(f"Check the rights in {path.name}")
            title = info.findtext("{*}title") or path.stem
            names = [item.text for item in info.findall("*/{*}name") if item.text]
            rights = " ".join(rights_node.itertext())
            detail = " · ".join(filter(None, [", ".join(names), rights, info.findtext("{*}id")]))
            target = Path("..") / path.relative_to(folder.parent)
            out.write(f"<li>{link(target, title)} — {escape(detail)}</li>\n")
        out.write("</ul>")


def index(root, site, source):
    folder = root / "licences"
    app = folder / "Verwrity"
    data = site / "verwrity/analysis/data"
    for name in ("SCOWL_LICENSE.txt", "WordNet_license.txt", "SPELLING_SOURCE.txt", "THESAURUS_SOURCE.txt"):
        shutil.copy2(data / name, app / name)
    citations(site, folder)
    report = inventory(root, site)
    site_prefix = site.relative_to(root).as_posix() + "/"
    write_index(folder, report, site_prefix, source)
    path = folder / "index.html"
    size = path.stat().st_size
    key = "licences/index.html"
    report["files"][key] = {"bytes": size, "sha256": digest(path)}
    report["bytes"] += size
    report["sizes"]["(runtime)"] += size
    report["notices"].append(key)
    validate_links(report, site_prefix, lambda name: (root / name).read_bytes())
    return report


def link_to_source(source):
    name, url = escape(source["filename"]), escape(source["url"])
    if source["tag"]:
        return f'Download the matching source from <a href="{url}">{name}</a>.'
    return (f'Look for <strong>{name}</strong> alongside the installer on '
            f'<a href="{url}">GitHub Releases</a>. For a private test, open the source and reports '
            'download from the same GitHub Actions run.')


def write_index(folder, report, site_prefix, source):
    archive = link_to_source(source)
    with (folder / "index.html").open("w", encoding="utf-8") as out:
        out.write(f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>Verwrity licences and source</title>
<style>body{{max-width:60em;margin:2em auto;font:1.05em/1.5 system-ui;padding:0 1em}}</style>
<h1>Verwrity licences and source</h1>
<p>Copyright Dave (dkjroot) and contributors. Verwrity is free software under the
<a href="Verwrity/license.txt">GNU GPL version 3 only</a>.
It comes without warranty. You can copy, change and redistribute it under that licence.
See the <a href="Verwrity/THIRD_PARTY_NOTICES.txt">third-party credits</a>.</p>
<p>{archive} This includes the editable browser libraries.
You can also <a href="{escape(source['tree'])}">browse the project at this revision</a>.</p>
<p>Setup downloads Python and its packages separately. Their own terms apply.
See the <a href="downloads.json">download addresses and SHA-256 checksums</a>,
<a href="Changes.txt">runtime changes</a> and <a href="Citations.html">citation credits</a>.</p>
<h2>Included notices</h2><ul>""")
        rows = []
        other = set(report["notices"]) - {"licences/" + name for name in (
            "index.html", "Citations.html", "downloads.json", "Changes.txt", "runtime-sources.json")}
        for name, package in sorted(report["packages"].items()):
            docs = references(package, site_prefix)
            if not docs:
                raise ValueError(f"No licence information for {name}")
            boms = {site_prefix + filename for filename in package["sboms"]}
            other.difference_update((docs | boms) - {package.get("supplement")})
            links = [link(Path("..") / path, Path(path).name) for path in sorted(docs)]
            links.extend(link(Path("..") / path, "Bill of materials (" + Path(path).name + ")")
                         for path in sorted(boms))
            rows.append(f'<li data-package="{escape(name)}">{escape(name)} {escape(package["version"])} '
                        + " · ".join(links) + "</li>\\n")
        for path in sorted(other):
            label = path.removeprefix("licences/")
            out.write("<li>" + link(Path("..") / path, label) + "</li>\\n")
        out.write("</ul><h2>Python packages</h2><ul>")
        out.writelines(rows)
        out.write("</ul><h2>Upstream source downloads</h2>"
                  "<p>These links cover selected parts of the runtime, including the speech tools, "
                  "citation files and Python itself. See the <a href='runtime-sources.json'>checksums</a>.</p><ul>")
        for name, item in json.loads((folder / "runtime-sources.json").read_bytes()).items():
            out.write(f'<li><a href="{escape(item["url"])}">{escape(name)}</a></li>\n')
        out.write("</ul></html>")


class LocalLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()
        self.rows = {}
        self.package = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "li":
            self.package = values.get("data-package")
            if self.package is not None:
                if self.package in self.rows:
                    raise ValueError(f"Duplicate licence row for {self.package}")
                self.rows[self.package] = set()
        if tag != "a":
            return
        url = urlsplit(values["href"])
        if url.scheme == "https" and url.netloc:
            return
        path = unquote(url.path)
        if url.scheme or url.netloc or path.startswith("/") or "\\" in path:
            raise ValueError(f"Unexpected licence link {path}")
        target = normpath("licences/" + path)
        self.paths.add(target)
        if self.package is not None:
            self.rows[self.package].add(target)

    def handle_endtag(self, tag):
        if tag == "li":
            self.package = None


def validate_links(report, site_prefix, read):
    """Check rendered HTML against installed files, including the separate CSL index."""
    pages = {}
    for name in ("index.html", "Citations.html"):
        parser = LocalLinks()
        parser.feed(read("licences/" + name).decode("utf-8"))
        parser.close()
        pages[name] = parser
        for path in parser.paths:
            if not report["files"].get(path, {}).get("bytes"):
                raise ValueError(f"Broken link in {name} to {path}")
    main = pages["index.html"]
    missing = set(report["notices"]) - main.paths - {"licences/index.html"}
    if missing:
        raise ValueError(f"Unlinked notice {min(missing)}")
    if set(main.rows) != set(report["packages"]):
        raise ValueError("Licence index does not match installed packages.")
    for name, package in report["packages"].items():
        expected = references(package, site_prefix)
        boms = {site_prefix + filename for filename in package["sboms"]}
        if not expected or main.rows[name] != expected | boms:
            raise ValueError(f"Incorrect links for {name}")
    prefixes = tuple(site_prefix + part for part in (
        "citeproc_styles/styles/", "citeproc/data/styles/", "citeproc/data/locales/"))
    styles = {path for path in report["files"] if path.startswith(prefixes) and path.endswith((".csl", ".xml"))}
    if styles != pages["Citations.html"].paths:
        raise ValueError("Citation credits do not match the installed styles and locales.")
