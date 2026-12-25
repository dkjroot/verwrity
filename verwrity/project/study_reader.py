"""Read original pages without importing them into the manuscript."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
from threading import Lock

# PDFium is not thread-safe, including between different documents.
PDF_LOCK = Lock()


def picture(image):
    output = BytesIO()
    image.convert("RGB").save(output, format="JPEG", quality=91)
    return {"image": b64encode(output.getvalue()).decode("ascii"), "width":image.width, "height":image.height}


def pdf_page(path, index, *, text_only=False):
    import pypdfium2 as pdf
    with PDF_LOCK, pdf.PdfDocument(path) as document:
        if not 0 <= index < len(document):
            raise ValueError("Missing page")
        page = document[index]
        text = page.get_textpage()
        result = {"count": len(document), "label": document.get_page_label(index) or "",
                  "rotation": page.get_rotation(), "crop": page.get_bbox(), "text": text.get_text_bounded()}
        if text_only:
            return result
        result["outline"] = [[entry.get_title(), dest.get_index()] for entry in document.get_toc()
                             if (dest := entry.get_dest()) and dest.get_index() is not None]
        width, height = page.get_size()
        bitmap = page.render(scale=min(3, 2000 / max(width, height)))
        try:
            result.update(picture(bitmap.to_pil()))
            convert = bitmap.get_posconv(page).to_bitmap
            # Store words in the same rotated/cropped image space as the bitmap.
            words, letters, bounds = [], [], []

            def finish():
                if letters:
                    xs, ys = zip(*bounds)
                    words.append(["".join(letters), min(xs), min(ys), max(xs), max(ys)])
                    letters.clear()
                    bounds.clear()

            for i in range(text.count_chars()):
                code = pdf.raw.FPDFText_GetUnicode(text, i)
                if not code or code > 0x10ffff or 0xd800 <= code <= 0xdfff:
                    continue
                char = chr(code)
                if char.isspace():
                    finish()
                    continue
                left, bottom, right, top = text.get_charbox(i)
                a, b = convert(left, bottom), convert(right, top)
                if bounds and abs(a[0] - bounds[-1][0]) > 40:
                    finish()
                letters.append(char)
                bounds.extend([a, b])
            finish()
            result["words"] = words
            return result
        finally:
            bitmap.close()
            text.close()
            page.close()


def read_page(record, path, index, *, text_only=False):
    kind = Path(record["file"]).suffix.lower()
    if kind == ".pdf":
        return pdf_page(path, index, text_only=text_only)
    if kind in {".jpg", ".jpeg", ".webp", ".png", ".tiff", ".tif", ".bmp"}:
        from PIL import Image, ImageOps
        with Image.open(path) as image:
            image.seek(index)
            frame = ImageOps.exif_transpose(image)
            frame.thumbnail((2200, 2200))
            return {"count": getattr(image, "n_frames", 1), "label": "", "text": "", **picture(frame)}
    from .study_formats import segment
    return segment(path, kind, index)


def search_pages(record, path, start, needle):
    from .study_formats import extract
    kind = Path(record["file"]).suffix.lower()

    def pages():
        if kind == ".pdf":
            index = start
            while True:
                page = pdf_page(path, index, text_only=True)
                yield index, page["label"], page["text"]
                index += 1
                if index >= page["count"]:
                    return
        else:
            for index, (label, text) in enumerate(extract(path, kind)):
                if index >= start:
                    yield index, label, text

    result = {"hits": [], "check": False}
    for index, label, text in pages():
        if not text.strip():
            result["check"] = True
        pos = text.lower().find(needle.lower())
        if pos >= 0 and needle:
            result["hits"].append([index, label, text[max(0, pos-60):pos+100]])
        if index - start >= 23:
            result["next"] = index + 1
            break
    return result
