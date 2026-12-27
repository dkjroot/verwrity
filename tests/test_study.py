from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from uuid import uuid4
from zipfile import ZipFile

from verwrity.domain.project_features import ProjectFeatures
from verwrity.domain.story import StoryProject
from verwrity.project.archive import import_project
from verwrity.project.library import ProjectLibrary
from verwrity.project.store import ProjectStore
from verwrity.web.app import create_app


class Study(TestCase):
    def test_figure_contains_only_the_selected_area(self):
        from PIL import Image
        raw = BytesIO()
        Image.new("RGB",(100,200),"orange").save(raw,"PNG")
        source = self.add(raw.getvalue(),"diagram.png")
        mark = dict(id=str(uuid4()),source=source["id"],hash=source["hash"],
                    parts=[dict(page=0,text="",region=True,rects=[[0.1,0.1,0.5,0.2]])])
        self.save(dict(sources=[source],marks=[mark]))
        binary = self.client.post("/study/submission",headers=self.headers,json={
            "title":"Test","body":"A figure","notes":[],"references":[],"figures":{"0":mark["id"]}}).data
        with ZipFile(BytesIO(binary)) as docx:
            with Image.open(BytesIO(docx.read("word/media/image1.png"))) as image:
                self.assertEqual(image.size,(50,40))

    def test_interrupted_storage_new_edition_and_no_ai(self):
        from unittest.mock import patch
        from verwrity.project.sources import store_original
        from verwrity.domain.study import read_study
        papers = self.root / "storage"
        with patch("verwrity.project.sources.os.fsync",side_effect=OSError("disk full")):
            with self.assertRaises(OSError):
                store_original(papers,BytesIO(b"interrupted"))
        self.assertEqual(list(papers.iterdir()),[])
        first,second = self.add(b"first"),self.add(b"second")
        self.assertNotEqual(first["hash"],second["hash"])
        self.save({"sources":[first,second],"settings":{"noAI":True}})
        self.assertEqual(self.client.get("/study/tutor",headers=self.headers).status_code,403)
        with self.assertRaises(ValueError):
            read_study({"sources":[second],"marks":[dict(id=str(uuid4()),source=second["id"],
                        hash=first["hash"],parts=[dict(page=0,text="first",rects=[])])]})
        for collection in ["sessions","sittings","essays"]:
            with self.assertRaises(ValueError):
                read_study({collection:[dict(id=str(uuid4()),title="Malformed")]})

    def test_lost_original_relink_and_partial_portable(self):
        item = self.add(b"notes")
        self.save({"sources":[item]})
        (self.root / "local-user" / ".study-files" / item["hash"]).unlink()
        self.assertEqual(self.client.get("/study",headers=self.headers).json["missing"],[item["hash"]])
        req = self.client.post("/project/save",headers={"Accept":"application/json"})
        self.assertEqual(req.status_code,400)
        response = self.client.post("/project/save",data={"omit":"1"})
        self.addCleanup(response.close)
        self.assertEqual(import_project(response.data).study["sources"],[item])
        self.add(b"notes")
        self.assertFalse(self.client.get("/study",headers=self.headers).json["missing"])

    def test_bad_source_inventory_does_not_activate_project(self):
        from verwrity.project.archive import export_project
        record = self.add(b"paper")
        self.save({"sources":[record]})
        raw = export_project(self.store.get())[1]
        for bad in ["other.json","sources/"+record["hash"],"sources/"+("0"*64)]:
            out = BytesIO(raw)
            with ZipFile(out,"a") as z:
                z.writestr(bad,b"other")
            with self.assertRaises(ValueError):
                import_project(out.getvalue())

    def test_anonymous_submission_with_footnote(self):
        from docx import Document
        binary = self.client.post("/study/submission",headers=self.headers,json={
            "title":"Question","body":"## Part one\n"+"A line\n"*100+"Quotation\ufff91\ufffb",
            "notes":["Example (2022), 45."],"references":["Example"],"private":"never include me"}).data
        doc = Document(BytesIO(binary))
        self.assertEqual(doc.paragraphs[1].style.name,"Heading 1")
        self.assertFalse(doc.core_properties.author)
        with ZipFile(BytesIO(binary)) as docx:
            self.assertIn(b"footnoteReference",docx.read("word/document.xml"))
            self.assertIn(b"Example (2022)",docx.read("word/footnotes1.xml"))
            self.assertNotIn(b"never include me",b"".join(docx.read(k) for k in docx.namelist()))

    def test_dependent_style_points_to_its_parent(self):
        from citeproc_styles import get_style_filepath
        self.assertEqual(get_style_filepath("nature-digest"), get_style_filepath("nature"))

    def test_references(self):
        from verwrity.project.references import format_citations, parse_records, exchange
        examples = [{"id":str(uuid4()),"author":"Smith, Jane","title":title,"year":"2021",
                     "journal":"Examples","volume":"3","pages":"3-27"} for title in ("Alpha","Bravo")]
        examples += [{"id":str(uuid4()), "title":"Delta","author":"{Example Council}"},
                     {"id":str(uuid4()),"title":"Gamma","kind":"chapter","editor":"West, Lee",
                      "journal":"Handbook","year":"2010","author":"Brown, Alex","pages":"32-51"}]
        for fmt in ["CSL JSON","BibTeX","BibLaTeX","RIS"]:
            back = parse_records(fmt,exchange(fmt,examples))
            self.assertEqual(sorted(s["title"] for s in back),["Alpha","Bravo","Delta","Gamma"])
        groups = [[{"id":s["id"],"locator":"pp. 3-5"} for s in examples[:2]],
                  [{"id":examples[2]["id"]}], [{"id":examples[3]["id"]}], [{"id":examples[0]["id"]}]]
        for style in ["apa","chicago-fullnote-bibliography","modern-language-association",
                      "harvard-anglia-ruskin-university"]:
            result = format_citations(dict(style=style,records=examples,groups=groups))
            self.assertEqual(len(result["bibliography"]),4)
            self.assertEqual(result["notes"],style.startswith("chicago"))
            self.assertIn("Smith",result["inline"][0])

    def test_frozen_sections_search_and_reopen(self):
        from verwrity.project.study_reader import read_page, search_pages
        for suffix, content in {
            "docx":{"word/document.xml":"<d><p>needle</p></d>"},
            "odt":{"content.xml":"<d><p>needle</p></d>"},
            "pptx":{"ppt/presentation.xml":'<d xmlns:r="r"><sldId r:id="a"/></d>',
                    "ppt/_rels/presentation.xml.rels":'<d><r Id="a" Target="slides/slide3.xml"/></d>',
                    "ppt/slides/slide3.xml":"<d><p>needle</p></d>"},
            "epub":{"META-INF/container.xml":'<d><rootfile full-path="b.opf"/></d>',
                    "b.opf":'<d><item href="a.html" id="s"/><itemref idref="s"/></d>',
                    "a.html":"<p>needle</p>"},
            "html":"<script>evil</script><p>needle</p><img src='https://example.org'>",
            "xml":"<article><p id='p2'>needle</p></article>",
            "srt":"1\n00:00:01 --> 00:00:05\nneedle", "tex":"needle","md":"needle","csv":"needle",
            "txt":"x\n"*60+"needle",
        }.items():
            path = self.root / ("book." + suffix)
            if isinstance(content, dict):
                with ZipFile(path,"w") as z:
                    for name, text in content.items():
                        z.writestr(name, text)
            else:
                path.write_text(content, encoding="utf-8")
            record = {"file":path.name}
            index, label, text = search_pages(record, path, 0, "needle")["hits"][0]
            page = read_page(record,path,index)
            self.assertEqual((page["label"],page["text"]),(label,"needle"))

    def test_tutor_rejects_invented_evidence_and_remote_without_consent(self):
        from unittest.mock import patch, Mock
        app = self.app
        settings = dict(endpoint="https://example.org/v1", remote_consent_endpoint="https://example.org/v1",
                        model="demo", standard="openai_compatible", token="")
        client = Mock()
        client.complete.return_value = '{"answer":"Check both groups","quote":"invented","steps":[42]}'
        with patch.object(app.extensions["ai_settings"], "load", return_value={"llm":settings}), \
                patch.object(app.extensions["llm_registry"], "get", return_value=client):
            req = {"model":"demo","endpoint":settings["endpoint"],"mode":"Plain","question":"Explain",
                   "material":"Same words"}
            self.assertEqual(self.client.post("/study/tutor", headers=self.headers, json=req).status_code, 403)
            client.complete.assert_not_called()
            result = self.client.post("/study/tutor", headers=self.headers, json=dict(req,consent=True)).json
            self.assertEqual(result["quote"], "")
            self.assertEqual(result["steps"], [])
            self.assertNotIn("Write the discovery scene", client.complete.call_args.args[-1])

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        project = StoryProject.demo()
        project.features = ProjectFeatures(True, True)
        self.app = create_app(ProjectStore(project))
        from verwrity.ai.settings import UserAISettings
        from verwrity.project.preferences import UserPreferences
        self.app.extensions["ai_settings"] = UserAISettings(self.root)
        self.app.extensions["user_preferences"] = UserPreferences(self.root)
        self.app.config.update(TESTING=True, PROJECT_DRAFT_ROOT=self.root / "drafts",
                               PROJECT_LIBRARY=ProjectLibrary(self.root))
        self.client = self.app.test_client()
        self.client.get("/")
        self.store = next(iter(self.app.config["PROJECT_STORES"].values()))
        self.headers = {"X-Verwrity-Project-Id": str(project.project_id)}

    def add(self, data, filename="notes.txt"):
        response = self.client.post("/study/original", headers=self.headers,
                                    data={"file": (BytesIO(data), filename)})
        self.assertEqual(response.status_code, 200)
        return response.json

    def save(self, data):
        base = self.client.get("/study", headers=self.headers).json["base"]
        response = self.client.post("/study/save", headers=self.headers, json={"base": base, "data": data})
        self.assertEqual(response.status_code, 200, response.data)

    def test_large_portable_round_trip(self):
        sources = [self.add(bytes([i]) * (23 * 1024**2)) for i in range(3)]
        sources.extend(self.add(str(i).encode()) for i in range(35))
        self.save({"sources": sources})
        self.assertEqual(self.add(b"0")["hash"], sources[3]["hash"])
        folder = self.root / "local-user" / ".study-files"
        self.assertEqual(len(list(folder.iterdir())), len(sources))
        self.assertLess(next((self.root / "drafts").rglob("current.verwrity.zip")).stat().st_size, 100000)
        response = self.client.post("/project/save")
        self.addCleanup(response.close)
        backup = self.root / "portable.zip"
        with backup.open("wb") as file:
            for chunk in response.response:
                file.write(chunk)
        with ZipFile(backup) as archive:
            self.assertGreater(backup.stat().st_size, 64 * 1024**2)
            self.assertGreaterEqual(archive.getinfo("sources/" + sources[0]["hash"]).extract_version, 45)
        self.app.config["PROJECT_LIBRARY"] = ProjectLibrary(self.root / "other")
        with backup.open("rb") as upload:
            offer = self.client.post("/project/open", data={"project_file": (upload, "backup.zip")})
        self.assertEqual(offer.status_code, 409)
        self.assertFalse((self.root / "other/local-user/.study-files").exists())
        with backup.open("rb") as upload:
            response = self.client.post("/project/open", headers=self.headers, data={
                "project_file": (upload, "backup.zip"), "import_action": "copy", "backup_id": offer.json["backup_id"]})
        self.assertEqual(response.status_code, 302)
        result = self.client.get("/study", headers={"X-Verwrity-Project-Id": str(self.store.get().project_id)}).json
        self.assertFalse(result["missing"])
        self.assertEqual(result["data"]["sources"], sources)
        self.assertTrue(self.store.get().features.fingal_mode)

    def test_stale_study_and_bad_sources(self):
        self.save({"sources": [self.add(b"hello")]})
        request = lambda value: self.client.post("/study/save", headers=self.headers,
                                                  json={"data": value, "base": "old"})
        self.assertEqual(request({}).status_code, 409)
        self.assertEqual(request({"sources":[dict(id=str(uuid4()), title="test", hash="../test")]}).status_code, 400)
        self.assertEqual(self.client.get("/study").status_code, 409)
        self.assertEqual(len(self.store.get().study["sources"]), 1)
