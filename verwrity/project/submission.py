"""Build a new anonymous document from the public text and citations only."""
from io import BytesIO
import re


def word_document(title, body, notes, references, figures=None):
    from docx import Document
    from docx.opc.part import Part
    from docx.opc.constants import CONTENT_TYPE as CT, RELATIONSHIP_TYPE as RT
    from docx.oxml import OxmlElement as element
    from docx.oxml.ns import qn
    from docx.shared import Mm
    from lxml.etree import tostring

    doc = Document()
    props = doc.core_properties
    props.author = props.last_modified_by = props.comments = ""
    section = doc.sections[0]
    section.page_height, section.page_width = Mm(297), Mm(210)
    footer = section.footer.paragraphs[0]
    page = element("w:fldSimple")
    page.set(qn("w:instr"),"PAGE")
    footer._p.append(page)
    doc.add_heading(title,0)
    footnotes = element("w:footnotes")
    for index, value in enumerate(notes, 1):
        note = element("w:footnote")
        note.set(qn("w:id"),str(index))
        paragraph = element("w:p")
        run = element("w:r")
        run.append(element("w:footnoteRef"))
        text = element("w:t")
        text.text = " " + value
        text.set(qn("xml:space"),"preserve")
        run.append(text)
        paragraph.append(run)
        note.append(paragraph)
        footnotes.append(note)
    if notes:
        package = doc.part.package
        part = Part(package.next_partname("/word/footnotes%d.xml"),CT.WML_FOOTNOTES,
                    tostring(footnotes,encoding="UTF-8",xml_declaration=True),package)
        doc.part.relate_to(part,RT.FOOTNOTES)
    for n,line in enumerate(body.split("\n")):
        if figures and n in figures:
            picture = doc.add_picture(figures[n],width=Mm(145))
            if picture.height > Mm(195):
                picture.width = int(picture.width*Mm(195)/picture.height)
                picture.height = Mm(195)
            doc.paragraphs[-1].paragraph_format.keep_with_next = True
        heading = line.startswith("## ")
        p = doc.add_paragraph(style="Heading 1" if heading else "Normal")
        for part in re.split(r"(\uFFF9\d+\uFFFB)",line[3:] if heading else line):
            if re.fullmatch(r"\uFFF9\d+\uFFFB",part):
                ref = element("w:footnoteReference")
                ref.set(qn("w:id"),part[1:-1])
                run = p.add_run()
                run.font.superscript = True
                run._r.append(ref)
            else:
                p.add_run(part)
    if references:
        doc.add_heading("References",1)
        for text in references:
            doc.add_paragraph(text)
    result = BytesIO()
    doc.save(result)
    result.seek(0)
    return result
