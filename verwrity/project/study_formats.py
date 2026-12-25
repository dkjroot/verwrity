"""Frozen, inert reading views. Never use publisher pagination for reflowable text."""
from html.parser import HTMLParser
import posixpath
import re
from urllib.parse import unquote
from zipfile import ZipFile
from xml.etree import ElementTree as ET


class Article(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hide = 0
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "head", "iframe", "object", "template"}:
            self.hide += 1
        if not self.hide:
            if tag in {"p", "div", "li", "br", "section", "tr", "h1", "h2", "h3", "h4"}:
                self.text.append("\n")
            if tag in {"td", "th"}:
                self.text.append("\t")
            attr = dict(attrs)
            if "pagebreak" in attr.get("epub:type", "").split():
                self.text.append("[Page " + (attr.get("title") or attr.get("id") or "?") + "]")

    def handle_endtag(self, tag):
        if tag in {"script", "style", "head", "iframe", "object", "template"}:
            self.hide = max(0, self.hide - 1)

    def handle_data(self, text):
        if not self.hide:
            self.text.append(text)


def article(raw):
    parser = Article()
    parser.feed(raw.decode("utf-8-sig"))
    parser.close()
    return "\n".join(s.strip() for s in "".join(parser.text).splitlines() if s.strip())


def xml(raw):
    if b"<!ENTITY" in raw.upper() or b"\0" in raw:
        raise ValueError("Unsupported XML declarations")
    return ET.fromstring(raw)


def local(tag):
    return tag.split("}")[-1]


def paragraphs(root, tags):
    return ["".join(p.itertext()).strip() for p in root.iter() if local(p.tag) in tags]


def chunks(lines, unit, size=30):
    for i in range(0, len(lines), size):
        yield f"{unit} {i+1}–{min(i+size, len(lines))}", "\n".join(lines[i:i+size])


def member(z, name):
    # Per parser working buffer only. The original is still stored and exportable.
    if z.getinfo(name).file_size > 64 * 1024**2:
        raise ValueError("Document part too large for text extraction")
    return z.read(name)


def package(z, kind):
    def root(name):
        return xml(member(z, name))

    if kind == ".epub":
        opf = root("META-INF/container.xml").find(".//{*}rootfile").get("full-path")
        book = root(opf)
        items = {e.get("id"): e.get("href") for e in book.findall(".//{*}item")}
        for i, ref in enumerate(book.findall(".//{*}itemref"), 1):
            href = unquote(items[ref.get("idref")].split("#")[0])
            name = posixpath.normpath(posixpath.join(posixpath.dirname(opf), href))
            yield f"Section {i} · {href}", article(member(z, name))
    elif kind == ".pptx":
        directory = "ppt/"
        rel = root("ppt/_rels/presentation.xml.rels")
        paths = {e.get("Id"): e.get("Target") for e in rel if e.get("TargetMode") != "External"}
        for i, slide in enumerate(root("ppt/presentation.xml").findall(".//{*}sldId"), 1):
            ref = next(v for k, v in slide.attrib.items() if k.endswith("}id"))
            name = posixpath.normpath(posixpath.join(directory, paths[ref])).lstrip("/")
            lines = paragraphs(root(name), {"p"})
            folder, file = posixpath.split(name)
            rels = f"{folder}/_rels/{file}.rels"
            if rels in z.namelist():
                for r in root(rels):
                    if r.get("Type","").endswith("/notesSlide") and r.get("TargetMode") != "External":
                        note = posixpath.normpath(posixpath.join(folder, r.get("Target"))).lstrip("/")
                        lines += ["\nSpeaker notes", *paragraphs(root(note), {"p"})]
            yield f"Slide {i}", "\n".join(lines)
    elif kind == ".docx":
        for part in ["document", "footnotes", "endnotes"]:
            name = "word/" + part + ".xml"
            if part == "document" or name in z.namelist():
                yield from chunks(paragraphs(root(name), {"p"}), part + " ¶")
    else:
        yield from chunks(paragraphs(root("content.xml"), {"p", "h"}), "¶")


def extract(path, kind):
    if kind in {".epub", ".pptx", ".odt", ".docx"}:
        with ZipFile(path) as z:
            yield from package(z, kind)
    elif kind in {".html", ".htm", ".xhtml"}:
        yield from chunks(article(path.read_bytes()).splitlines(), "Block")
    elif kind in {".xml", ".jats"}:
        root = xml(path.read_bytes())
        for i, el in enumerate(root.iter(), 1):
            tag = local(el.tag)
            if tag in {"title", "article-title", "p", "disp-formula", "fig", "table-wrap"}:
                yield tag + " · " + el.get("id", str(i)), "".join(el.itertext()).strip()
    elif kind in {".srt", ".vtt"}:
        for cue in re.split(r"\n\s*\n", path.read_text(encoding="utf-8-sig")):
            times = next((line for line in cue.splitlines() if "-->" in line), None)
            if times:
                yield times, cue.partition(times)[2].strip()
    elif kind in {".md", ".markdown", ".txt", ".tex", ".csv", ".tsv"}:
        with path.open(encoding="utf-8-sig") as stream:
            lines = []
            for i, line in enumerate(stream, 1):
                lines.append(line)
                if len(lines) == 60:
                    yield f"Lines {i-59}–{i}", "".join(lines)
                    lines.clear()
            if lines:
                yield f"Lines {i-len(lines)+1}–{i}", "".join(lines)
    else:
        raise ValueError("Unsupported source type")


def segment(path, kind, index):
    selected = None
    for n, (label, text) in enumerate(extract(path, kind), 1):
        if n == index + 1:
            selected = {"text": text, "label": label}
    if selected is None:
        raise ValueError("No readable section")
    return dict(selected, count=n)
