"""Local reference interchange and CSL formatting. Keep raw imports for review."""
import json
import re
from uuid import uuid4

FIELDS = {"title":"title", "publisher":"publisher", "journal":"container-title", "volume":"volume",
          "issue":"issue", "pages":"page", "doi":"DOI", "isbn":"ISBN", "url":"URL", "edition":"edition"}
RIS = {"journal":"secondary_title","pages":"start_page","issue":"number","isbn":"issn"}
BIB = {"issue":"number"}
TYPES = {"article-journal":("JOUR","article"),"book":("BOOK","book"),"chapter":("CHAP","incollection"),
         "thesis":("THES","phdthesis"),"webpage":("ELEC","online"),"report":("RPRT","techreport")}


def person(name):
    if name.startswith("{") and name.endswith("}"):
        return {"literal": name[1:-1]}
    if "," in name:
        family, given = name.split(",", 1)
    else:
        given, _, family = name.rpartition(" ")
    return {"family":family.strip(),"given":given.strip()}


def display(p):
    if p.get("literal"):
        return "{" + p["literal"] + "}"
    return ", ".join(filter(None,[p.get("family"),p.get("given")]))


def csl(item):
    record = {v:str(item[k]) for k,v in FIELDS.items() if item.get(k)}
    record.update(id=item["id"], type=item.get("kind") or ("article-journal" if item.get("journal") else "book"))
    for name in ("author","editor"):
        if item.get(name):
            record[name] = [person(p.strip()) for p in item[name].splitlines() if p.strip()]
    for key, target in [("year","issued"),("accessed","accessed")]:
        if re.fullmatch(r"\d{4}(-\d\d-\d\d)?",str(item.get(key,""))):
            record[target] = {"date-parts":[list(map(int,str(item[key]).split("-")))]}
    return record


def parse_records(fmt, text):
    if fmt == "RIS":
        import rispy
        raw, fields = rispy.loads(text), RIS
    elif fmt in ("BibTeX","BibLaTeX"):
        import bibtexparser
        parser = bibtexparser.bparser.BibTexParser(ignore_nonstandard_types=False)
        raw, fields = bibtexparser.loads(text, parser=parser).entries, BIB
    else:
        raw, fields = json.loads(text), FIELDS
        if isinstance(raw, dict):
            raw = [raw]
    records = []
    for r in raw:
        item = {k:str(r[fields.get(k,k)]) for k in FIELDS if r.get(fields.get(k,k))}
        if fields is FIELDS:
            item["kind"] = r.get("type","book")
            item["year"] = str(r.get("issued",{}).get("date-parts",[[""]])[0][0])
            for role in ("author","editor"):
                item[role] = "\n".join(map(display,r.get(role,[])))
        elif fields is RIS:
            item.update(year=r.get("year","")[:4],author="\n".join(r.get("authors",[])),
                        kind=next((k for k,v in TYPES.items() if v[0]==r.get("type_of_reference")),"book"))
            if r.get("end_page"):
                item["pages"] = item.get("pages","")+"-"+r["end_page"]
            item["journal"] = item.get("journal") or r.get("journal_name","")
        else:
            item.update(year=r.get("year",r.get("date",""))[:4],author=r.get("author","").replace(" and ","\n"),
                        editor=r.get("editor","").replace(" and ","\n"),
                        kind=next((k for k,v in TYPES.items() if v[1]==r["ENTRYTYPE"]),"book"))
            item["journal"] = item.get("journal") or r.get("booktitle") or r.get("journaltitle","")
        item.update(id=str(uuid4()), title=item.get("title") or "Untitled", imported=r, importedAs=fmt)
        records.append(item)
    if not records:
        raise ValueError("No records")
    return records


def exchange(fmt, records):
    if fmt == "CSL JSON":
        return json.dumps([csl(s) for s in records], indent=2, ensure_ascii=False)
    out = []
    for s in records:
        kind = TYPES.get(csl(s)["type"],TYPES["book"])
        mapping = RIS if fmt == "RIS" else BIB
        r = {mapping.get(k,k):str(s[k]) for k in (*FIELDS,"year") if s.get(k)}
        if fmt == "RIS":
            r.update(type_of_reference=kind[0],authors=s.get("author","").splitlines())
        else:
            r.update(ID=s["id"],ENTRYTYPE=kind[1],author=s.get("author","").replace("\n"," and "))
            if s.get("editor"):
                r["editor"] = s["editor"].replace("\n"," and ")
            if kind[0]=="CHAP" and "journal" in r:
                r["booktitle"] = r.pop("journal")
        out.append(r)
    if fmt == "RIS":
        import rispy
        return rispy.dumps(out)
    import bibtexparser
    db = bibtexparser.bibdatabase.BibDatabase()
    db.entries = out
    return bibtexparser.dumps(db)


def format_citations(req):
    import citeproc as cp
    import citeproc_styles as styles
    from citeproc.source.json import CiteProcJSON
    name = req.get("style") or "apa"
    if not re.fullmatch(r"[a-z0-9._-]+",name):
        raise ValueError("Invalid style")
    locale = req.get("locale") or "en-GB"
    if not re.fullmatch(r"[a-z]{2}-[A-Z]{2}",locale):
        raise ValueError("Invalid locale")
    style = cp.CitationStylesStyle(styles.get_style_filepath(name),locale=locale,validate=False)
    source = CiteProcJSON([csl(s) for s in req["records"]])
    bib = cp.CitationStylesBibliography(style,source,cp.formatter.plain)
    groups = []
    for group in req["groups"]:
        items = []
        for entry in group:
            args = {}
            if where := entry.get("locator"):
                match = re.match(r"^(p{1,2}\.|fig(?:ure)?\.?|sec(?:tion)?\.?|§|chapter|slide)\s*(.*)",where,re.I)
                label = "page"
                if match:
                    label = {"f":"figure","s":"section","§":"section","c":"chapter"}.get(match[1][0].lower(),"page")
                    where = match[2] if match[1].lower()!="slide" else where
                elif not where[0].isdigit():
                    label = "section"
                args["locator"] = cp.Locator(label,where)
            items.append(cp.CitationItem(entry["id"],**args))
        cite = cp.Citation(items)
        bib.register(cite)
        groups.append(cite)
    bib.sort()
    inline = [str(bib.cite(c,lambda item:"[missing]")) for c in groups]
    refs = [str(r) for r in bib.bibliography()]
    return dict(inline=inline, bibliography=refs, notes=style.root.get("class")=="note",
                version=styles.__version__, style=name, locale=locale)
