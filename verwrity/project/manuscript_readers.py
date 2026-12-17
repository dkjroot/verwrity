"""Bounded, local readers for zipped word-processing and ebook manuscripts."""

from contextlib import contextmanager
from html.parser import HTMLParser
from io import BytesIO
from pathlib import PurePosixPath
import re
import stat
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET
from zipfile import ZipFile


MAX_ARCHIVE_EXPANDED = 64 * 1024 * 1024
MAX_ARCHIVE_MEMBERS = 1000
MAX_DOCUMENT_TEXT = 20 * 1024 * 1024
NS = {
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
    "style": "urn:oasis:names:tc:opendocument:xmlns:style:1.0",
    "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "dc": "http://purl.org/dc/elements/1.1/",
}
DECLARATIONS = re.compile(rb"<!\s*(?:DOCTYPE|ENTITY)\b", re.I)
MARKUP_SUFFIXES = {".xml", ".rels", ".opf", ".ncx", ".svg", ".html", ".htm", ".xhtml"}
HTML_SUFFIXES = {".html", ".htm", ".xhtml"}


def q(name):
    prefix, value = name.split(":")
    return f"{{{NS[prefix]}}}{value}"


def _safe_name(value):
    path = PurePosixPath(value)
    if (not value or value.startswith("/") or "\\" in value or ":" in value or "\0" in value
            or ".." in path.parts or path.is_absolute() or path.as_posix() == "."):
        raise ValueError("The manuscript archive contains an unsafe path.")
    return path.as_posix()


def _checked_markup(raw, *, html=False):
    # Also catches declarations in UTF-16/32 without letting a parser expand entities.
    simplified = raw.replace(b"\0", b"")
    if html:
        # HTMLParser does not resolve DTDs. Accept only the inert HTML5 doctype.
        simplified = re.sub(rb"<!DOCTYPE\s+html\s*>", b"", simplified, flags=re.I)
    if DECLARATIONS.search(simplified):
        raise ValueError("Manuscripts with XML document type or entity declarations cannot be imported.")
    return raw


@contextmanager
def manuscript_package(data):
    with ZipFile(BytesIO(data)) as archive:
        entries = archive.infolist()
        if len(entries) > MAX_ARCHIVE_MEMBERS or sum(item.file_size for item in entries) > MAX_ARCHIVE_EXPANDED:
            raise ValueError("The expanded manuscript archive is too large.")
        names = set()
        for item in entries:
            name = _safe_name(item.filename)
            if name in names or stat.S_ISLNK(item.external_attr >> 16):
                raise ValueError("Duplicate or linked manuscript archive members are unsupported.")
            names.add(name)
            if item.flag_bits & 1:
                raise ValueError("Encrypted manuscript files are unsupported.")
            suffix = PurePosixPath(name).suffix.lower()
            if not item.is_dir() and suffix in MARKUP_SUFFIXES:
                _checked_markup(archive.read(item), html=suffix in HTML_SUFFIXES)
        yield archive


def _xml(archive, path, *, optional=False):
    if optional and path not in archive.namelist():
        return None
    return ET.fromstring(_checked_markup(archive.read(path)))


def _title(root):
    return root.findtext(".//dc:title", default="", namespaces=NS).strip() if root is not None else ""


def _walk(root, targets, skipped):
    """Yield outermost paragraph/heading nodes, never traversing retired or hidden text."""
    pending = [root]
    while pending:
        node = pending.pop()
        if node.tag in skipped:
            continue
        if node.tag in targets:
            yield node
        else:
            pending.extend(reversed(list(node)))


class _Blocks:
    def __init__(self):
        self.items = []
        self.size = 0

    def append(self, kind, text):
        if text.strip():
            self.size += len(text) + 2
            if self.size > MAX_DOCUMENT_TEXT:
                raise ValueError("The imported manuscript text is too large.")
            self.items.append((kind, text))


ODT_SKIPPED = {q(name) for name in ("text:tracked-changes", "text:deletion", "office:annotation",
    "office:annotation-end", "text:table-of-content", "office:forms")}


def _odt_text(node, remaining):
    parts, size = [], 0

    def add(text):
        nonlocal size
        if text:
            size += len(text)
            if size > remaining:
                raise ValueError("The imported manuscript text is too large.")
            parts.append(text)

    def read(element):
        if element.tag in ODT_SKIPPED:
            return
        if element.tag == q("text:s"):
            count = int(element.get(q("text:c"), "1"))
            if not 1 <= count <= remaining - size:
                raise ValueError("Invalid or oversized repeated manuscript spaces.")
            add(" " * count)
        elif element.tag == q("text:tab"):
            add("\t")
        elif element.tag == q("text:line-break"):
            add("\n")
        else:
            add(element.text)
            for child in element:
                read(child)
                add(child.tail)

    read(node)
    return "".join(parts)


def read_odt(archive):
    manifest = _xml(archive, "META-INF/manifest.xml", optional=True)
    if manifest is not None and any(node.tag.rsplit("}", 1)[-1] == "encryption-data" for node in manifest.iter()):
        raise ValueError("Encrypted LibreOffice manuscripts are unsupported.")
    content = _xml(archive, "content.xml")
    styles = _xml(archive, "styles.xml", optional=True)
    parents = {}
    for root in (styles, content):
        if root is not None:
            parents.update({node.get(q("style:name"), ""): node.get(q("style:parent-style-name"), "")
                            for node in root.iter(q("style:style"))})

    def heading_style(name):
        seen = set()
        while name and name not in seen:
            if re.fullmatch(r"Heading(?:_20_|\s*)1", name, re.I):
                return True
            seen.add(name)
            name = parents.get(name, "")
        return False

    body = content.find("./office:body/office:text", NS)
    if body is None:
        raise ValueError("The LibreOffice file does not contain a text manuscript.")
    paragraphs = []
    for node in _walk(body, {q("text:h"), q("text:p")}, ODT_SKIPPED):
        level = (1 if heading_style(node.get(q("text:style-name"), "")) else
                 int(node.get(q("text:outline-level"), "1")) if node.tag == q("text:h") else None)
        paragraphs.append((node, level))
    top = min((level for _, level in paragraphs if level is not None and level > 0), default=1)
    blocks = _Blocks()
    for node, level in paragraphs:
        blocks.append("heading" if level == top else "para", _odt_text(node, MAX_DOCUMENT_TEXT - blocks.size))
    return _title(_xml(archive, "meta.xml", optional=True)), blocks.items


WORD_SKIPPED = {q(name) for name in ("w:del", "w:moveFrom", "w:commentReference", "w:instrText")}


def read_docx(archive):
    body = _xml(archive, "word/document.xml").find("w:body", NS)
    if body is None:
        raise ValueError("The Word file does not contain a text manuscript.")
    blocks = _Blocks()
    leaves = {q("w:t"), q("w:tab"), q("w:br"), q("w:cr")}
    for paragraph in _walk(body, {q("w:p")}, WORD_SKIPPED):
        style = paragraph.find("w:pPr/w:pStyle", NS)
        level = paragraph.find("w:pPr/w:outlineLvl", NS)
        heading = (style is not None and bool(re.fullmatch(r"Heading\s*1", style.get(q("w:val"), ""), re.I))
                   or level is not None and level.get(q("w:val")) == "0")
        text = "".join((node.text or "") if node.tag == q("w:t") else "\t" if node.tag == q("w:tab") else "\n"
                       for node in _walk(paragraph, leaves, WORD_SKIPPED))
        blocks.append("heading" if heading else "para", text)
    return _title(_xml(archive, "docProps/core.xml", optional=True)), blocks.items


class _SpineHTML(HTMLParser):
    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
    IGNORE = {"head", "script", "style", "nav", "svg", "noscript"}
    BLOCKS = {"h1", "h2", "h3", "p", "blockquote"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks = _Blocks()
        self.ignored = []
        self.block = None
        self.parts = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if self.ignored or tag in self.IGNORE or set((attributes.get("epub:type") or "").split()) & {"toc", "cover"}:
            if tag not in self.VOID:
                self.ignored.append(tag)
            return
        if tag in self.BLOCKS:
            if self.block == "blockquote" and tag == "p":
                if self.parts:
                    self.parts.append("\n")
                return
            self._finish()
            self.block = tag
        elif tag == "br" and self.block:
            self.parts.append("\n")

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if self.ignored:
            if tag == self.ignored[-1]:
                self.ignored.pop()
            return
        if tag == self.block:
            self._finish()

    def handle_data(self, data):
        if not self.ignored and self.block:
            self.parts.append(re.sub(r"\s+", " ", data))

    def _finish(self):
        if self.block:
            text = "\n".join(line.strip() for line in "".join(self.parts).split("\n")).strip()
            self.blocks.append("heading" if self.block.startswith("h") else "para", text)
        self.block, self.parts = None, []

    def close(self):
        super().close()
        self._finish()


def _epub_path(package_path, href):
    parsed = urlsplit(href)
    if parsed.scheme or parsed.netloc or parsed.query:
        raise ValueError("The EPUB refers to an external or unsafe content path.")
    relative = _safe_name(unquote(parsed.path))
    return _safe_name(str(PurePosixPath(package_path).parent / relative))


def _html_text(raw):
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16")
    if raw.startswith(b"<\0"):
        return raw.decode("utf-16-le")
    if raw.startswith(b"\0<"):
        return raw.decode("utf-16-be")
    return raw.decode("utf-8-sig")


def read_epub(archive):
    if "META-INF/encryption.xml" in archive.namelist():
        raise ValueError("Encrypted EPUB manuscripts are unsupported.")
    container = _xml(archive, "META-INF/container.xml")
    rootfile = container.find(".//{*}rootfile")
    if rootfile is None:
        raise ValueError("The EPUB is missing its package file.")
    package_path = _safe_name(rootfile.get("full-path", ""))
    package = _xml(archive, package_path)
    manifest = {item.get("id"): item for item in package.findall("./{*}manifest/{*}item")}
    blocks = _Blocks()
    for itemref in package.findall("./{*}spine/{*}itemref"):
        item = manifest.get(itemref.get("idref"))
        if item is None:
            raise ValueError("The EPUB spine refers to a missing item.")
        path = _epub_path(package_path, item.get("href", ""))
        if ("nav" in item.get("properties", "").split() or itemref.get("linear") == "no"
                or PurePosixPath(path).stem.casefold() in {"toc", "cover", "contents", "nav"}):
            continue
        if (item.get("media-type") not in {"application/xhtml+xml", "text/html"}
                and PurePosixPath(path).suffix.lower() not in HTML_SUFFIXES):
            continue
        parser = _SpineHTML()
        raw = _checked_markup(archive.read(path), html=True)
        parser.feed(_html_text(raw))
        parser.close()
        for kind, text in parser.blocks.items:
            blocks.append(kind, text)
    return _title(package), blocks.items
