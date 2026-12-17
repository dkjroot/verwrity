"""Offline manuscript import, format safety and project navigation checks."""

from io import BytesIO
from zipfile import ZipFile
from unittest import TestCase
from unittest.mock import patch

from tests.test_project_features import ProjectFeatureRouteFixture
from verwrity.project.archive import export_project, import_project
from verwrity.project.manuscript_import import import_manuscript


def package(members):
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for name, body in members.items():
            archive.writestr(name, body)
    return output.getvalue()


ODT = """<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0">
  <office:automatic-styles><style:style style:name="P2" style:parent-style-name="Heading_20_1"/></office:automatic-styles>
  <office:body><office:text><text:tracked-changes><text:p>Deleted text</text:p></text:tracked-changes>
  <text:h text:outline-level="1">The King's Cellar</text:h>
  <text:p><text:tab/>The <text:span>key</text:span><office:annotation><text:p>Secret margin note</text:p></office:annotation><text:s text:c="2"/>waited.</text:p>
  <text:p>---</text:p><text:p>Then the door opened.</text:p>
  <text:p>----</text:p><text:p>The lamp went out.</text:p><text:p>---------</text:p>
  <text:p text:style-name="P2">Across the River</text:p>
  <text:p>Rain fell.<text:line-break/>The river rose.</text:p>
  <text:table-of-content><text:p>Index only</text:p></text:table-of-content>
  </office:text></office:body></office:document-content>"""
META = """<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
 xmlns:dc="http://purl.org/dc/elements/1.1/"><office:meta><dc:title>The Hidden Key</dc:title></office:meta></office:document-meta>"""
DOCX = """<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
 <w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>The Door</w:t></w:r></w:p>
 <w:p><w:r><w:tab/><w:t>He waited.</w:t><w:br/><w:t>Quietly.</w:t></w:r><w:del><w:r><w:t>Deleted words</w:t></w:r></w:del></w:p>
 <w:p><w:r><w:t>----</w:t></w:r></w:p><w:p><w:r><w:t>She knocked.</w:t></w:r></w:p>
 <w:p><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:r><w:t>The Road</w:t></w:r></w:p>
 <w:p><w:r><w:t>The car left.</w:t></w:r></w:p></w:body></w:document>"""
CONTAINER = """<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles>
 <rootfile full-path="OPS/book.opf"/></rootfiles></container>"""
OPF = """<package xmlns="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/">
 <metadata><dc:title>The River</dc:title></metadata><manifest>
 <item id="toc" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>
 <item id="second" href="second.xhtml" media-type="application/xhtml+xml"/>
 <item id="first" href="first.xhtml" media-type="application/xhtml+xml"/>
 <item id="license" href="license.xhtml" media-type="application/xhtml+xml"/>
 </manifest><spine><itemref idref="toc"/><itemref idref="first"/><itemref idref="second"/><itemref idref="license"/></spine></package>"""


def epub_members():
    return {"META-INF/container.xml": CONTAINER, "OPS/book.opf": OPF,
        "OPS/toc.xhtml": "<html><nav><p>Table of contents</p></nav></html>",
        "OPS/first.xhtml": "<!DOCTYPE html><html><head><title>Ignored</title></head><body><h1>First</h1><p>She <em>knocked</em>.</p><p>***</p><blockquote><p>'Come in.'</p></blockquote></body></html>",
        "OPS/second.xhtml": "<html><body><h2>Second</h2><p>The river rose.<br/>At sunset.</p><svg><text>Ignore</text></svg></body></html>",
        "OPS/license.xhtml": "<html><h1>Project Gutenberg™ License</h1><p>Legal boilerplate.</p></html>"}


class ManuscriptImportTest(TestCase):
    def test_odt_chapters_scenes_inline_text_and_deleted_material(self):
        data = package({"content.xml": ODT, "meta.xml": META})
        project = import_manuscript(data, "author.odt")
        self.assertEqual(project.title, "The Hidden Key")
        self.assertEqual([scene.title for scene in project.scenes], [
            "The King's Cellar · 1", "The King's Cellar · 2", "The King's Cellar · 3", "Across the River"])
        self.assertEqual(project.scenes[0].text, "\tThe key  waited.")
        self.assertEqual(project.scenes[3].text, "Rain fell.\nThe river rose.")
        for unwanted in ("Deleted text", "Secret margin note", "Index only", "---"):
            self.assertNotIn(unwanted, project.manuscript)
        chapters = project.fingal_studio.chapters
        self.assertEqual(chapters[0].scene_ids, tuple(scene.id for scene in project.scenes[:3]))
        self.assertEqual(chapters[1].scene_ids, (project.scenes[-1].id,))
        self.assertFalse(project.features.fingal_mode)
        self.assertEqual(import_project(export_project(project)[1]), project)
        chapters_only = import_manuscript(data, "author.odt", split_mode="chapters")
        self.assertEqual(len(chapters_only.scenes), 2)
        self.assertIn("\n\n----\n\n", chapters_only.scenes[0].text)
        single = import_manuscript(data, "author.odt", split_mode="none")
        self.assertEqual(len(single.scenes), 1)
        self.assertTrue(single.scenes[0].text.startswith("The King's Cellar\n\n"))
        self.assertIn("---------", single.manuscript)

    def test_docx_heading_style_outline_and_revision_removal(self):
        project = import_manuscript(package({"word/document.xml": DOCX}), "The Book.docx")
        self.assertEqual(project.title, "The Book")
        self.assertEqual([scene.title for scene in project.scenes], ["The Door · 1", "The Door · 2", "The Road"])
        self.assertEqual(project.scenes[0].text, "\tHe waited.\nQuietly.")
        self.assertNotIn("Deleted words", project.manuscript)

    def test_epub_spine_html_and_gutenberg_license(self):
        project = import_manuscript(package(epub_members()), "book.epub")
        self.assertEqual(project.title, "The River")
        self.assertEqual([scene.title for scene in project.scenes], ["First · 1", "First · 2", "Second"])
        self.assertEqual([scene.text for scene in project.scenes], ["She knocked.", "'Come in.'", "The river rose.\nAt sunset."])

    def test_markdown_hard_wrapping_and_default_titles(self):
        text = "# Chapter One\n\nThe first line\nand second line.\n\n----\n\nThe second scene.\n\n# Chapter Two\n\nThe third scene."
        project = import_manuscript(text.encode(), "novel.md")
        self.assertEqual([scene.title for scene in project.scenes], ["Chapter One · 1", "Chapter One · 2", "Chapter Two"])
        self.assertEqual(project.scenes[0].text, "The first line\nand second line.")
        wrapped = import_manuscript(text.encode(), "novel.md", unwrap_lines=True)
        self.assertEqual(wrapped.scenes[0].text, "The first line and second line.")
        plain = import_manuscript("  First\npart.\n\n* * *\n\nSecond.".encode(), "story.txt")
        self.assertEqual([scene.title for scene in plain.scenes], ["Scene 1", "Scene 2"])
        self.assertFalse(plain.fingal_studio.chapters)

    def test_gutenberg_txt_unwrap_title_and_toc(self):
        text = """Title: The Hidden Key
License header.
*** START OF THE PROJECT GUTENBERG EBOOK THE HIDDEN KEY ***

CONTENTS

CHAPTER I. The Cellar

CHAPTER II. The River

CHAPTER I. The Cellar

The key lay on the mat and the evening light
fell quietly across the hall.

CHAPTER II. The River

The river ran swiftly.
*** END OF THE PROJECT GUTENBERG EBOOK THE HIDDEN KEY ***
License footer."""
        project = import_manuscript(text.encode(), "gutenberg.txt")
        self.assertEqual(project.title, "The Hidden Key")
        self.assertEqual([scene.title for scene in project.scenes], ["CHAPTER I. The Cellar", "CHAPTER II. The River"])
        self.assertEqual(project.scenes[0].text, "The key lay on the mat and the evening light fell quietly across the hall.")
        self.assertNotIn("License", project.manuscript)

    def test_gutenberg_numeric_contents_and_embedded_word_scene_break(self):
        body = "CONTENTS\n\nI. The Door\nII. The Road\n\nCHAPTER I\n\nThe door opens.\n\nCHAPTER II\n\nThe road ends."
        project = import_manuscript(body.encode(), "book.txt")
        self.assertEqual([scene.text for scene in project.scenes], ["The door opens.", "The road ends."])
        document = DOCX.replace('<w:r><w:t>----</w:t></w:r>', '<w:r><w:t>Still waiting.</w:t><w:br/><w:t>----</w:t><w:br/><w:t>A new scene.</w:t></w:r>')
        imported = import_manuscript(package({"word/document.xml": document}), "soft-break.docx")
        self.assertTrue(imported.scenes[0].text.endswith("Still waiting."))
        self.assertTrue(imported.scenes[1].text.startswith("A new scene."))
        self.assertNotIn("----", imported.manuscript)

    def test_guard_declarations_unsafe_paths_encryption_and_limits(self):
        invalid = [
            (package({"content.xml": '<!DOCTYPE x [<!ENTITY a "bad">]>' + ODT}), "bad.odt"),
            (package({"content.xml": ('<!DOCTYPE x [<!ENTITY a "bad">]>' + ODT).encode("utf-16")}), "bad.odt"),
            (package({"content.xml": ODT, "meta.xml": '<!DOCTYPE x><x/>'}), "bad.odt"),
            (package({"content.xml": ODT, "META-INF/manifest.xml": "<manifest><encryption-data/></manifest>"}), "bad.odt"),
            (package({"content.xml": ODT, "../escape": b"x"}), "bad.odt"),
            (b"not a zip", "bad.docx"),
            (package({**epub_members(), "META-INF/encryption.xml": "<encryption/>"}), "bad.epub"),
            (package({**epub_members(), "OPS/book.opf": OPF.replace("first.xhtml", "../first.xhtml")}), "bad.epub"),
            (package({**epub_members(), "OPS/first.xhtml": '<!DOCTYPE html SYSTEM "https://example.invalid/x"><p>Text</p>'}), "bad.epub"),
            (b"binary\0data", "bad.txt"),
        ]
        for data, filename in invalid:
            with self.subTest(filename=filename), self.assertRaises(ValueError):
                import_manuscript(data, filename)
        with patch("verwrity.project.manuscript_import.MAX_IMPORTED_SCENES", 1), self.assertRaisesRegex(ValueError, "500 scenes"):
            import_manuscript(b"A first scene.\n\n----\n\nA second scene.", "book.txt")


class ManuscriptImportRouteTest(ProjectFeatureRouteFixture, TestCase):
    def test_import_saves_and_selects_new_project_only_after_validating(self):
        before = self.project
        library = self.app.config["PROJECT_LIBRARY"]
        uri = "/project/import-manuscript"
        existing = library.list("local-user")
        response = self.client.post(uri, data={"manuscript_file": (BytesIO(b"invalid"), "bad.docx")})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.store.get(), before)
        self.assertEqual(library.list("local-user"), existing)
        response = self.client.post(uri, data={
            "manuscript_file": (BytesIO(b"# Chapter One\n\nThe opening.\n\n---\n\nThe second scene."), "book.md"),
            "project_title": "Imported novel",
            "split_mode": "chapters_and_scenes",
        })
        self.assertEqual(response.status_code, 302)
        imported = self.store.get()
        self.assertNotEqual(imported.project_id, before.project_id)
        self.assertFalse(imported.features.fingal_mode)
        self.assertEqual(library.load("local-user", "Imported novel.verwrity.zip"), imported)
        with self.client.session_transaction() as session:
            self.assertEqual(session["active_scene_id"], str(imported.scenes[0].id))
