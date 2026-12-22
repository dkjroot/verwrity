"""Chapter structure, persistence and wiki portrait regressions."""
from base64 import b64encode
from copy import deepcopy
from dataclasses import replace
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from uuid import uuid4
from zipfile import ZipFile

from verwrity.analysis.wiki import page_hash
from verwrity.domain.chapters import Chapter, read_chapters
from verwrity.domain.scene_operations import join_scenes, split_scene
from verwrity.domain.story import StoryProject, WikiRevision
from verwrity.project.archive import export_project, import_project
from verwrity.project.library import ProjectLibrary
from verwrity.project.manuscript_import import import_manuscript
from verwrity.project.store import ProjectStore
from verwrity.web.app import create_app
from verwrity.web.services.chapters import chapter_base


class Chapters(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        project = StoryProject.demo()
        project.chapters = [Chapter("Sea", 0, 1), Chapter("Land", 2, 2)]
        app = create_app(ProjectStore(project))
        app.config.update(TESTING=True, PROJECT_DRAFT_ROOT=root / "drafts", PROJECT_LIBRARY=ProjectLibrary(root))
        self.client = app.test_client()
        self.client.get("/")
        self.store = next(iter(app.config["PROJECT_STORES"].values()))

    def test_reject_invalid_ranges(self):
        first = {"title": "One", "first": 0, "last": 1}
        for data in (None, {}, [None], [first, first], [dict(first, title=" ")],
                     [dict(first, first=True)], [dict(first, first=2)], [dict(first, last=3)]):
            with self.subTest(data=data), self.assertRaises(ValueError):
                read_chapters(data, 3)

    def test_board_reorder_and_stale_edits(self):
        project = self.store.get()
        order = [str(s.id) for s in reversed(project.current_scenes())]
        data = {"chapter_base": chapter_base(project), "scene_id": order,
                "chapters": json.dumps([{"title": "Arrival", "first": 0, "last": 1}])}
        self.assertEqual(self.client.post("/storyboard/chapters", data=data).status_code, 302)
        self.assertEqual([str(s.id) for s in project.current_scenes()], order)
        self.assertEqual(project.chapters, [Chapter("Arrival", 0, 1)])
        saved = deepcopy(project)
        for route in ("/storyboard/chapters", "/storyboard/grid/save", "/storyboard/save"):
            self.assertEqual(self.client.post(route, data=data).status_code, 409)
            self.assertEqual(self.store.get(), saved)
        self.assertEqual(import_project(export_project(project)[1]), saved)

    def test_removal_restore_and_last_scene(self):
        project = self.store.get()
        a, b, c = project.scenes
        self.client.post(f"/scene/{c.id}/remove")
        self.assertEqual(project.chapters, [Chapter("Sea", 0, 1)])
        self.client.post(f"/scene/{a.id}/remove")
        self.assertEqual(project.chapters, [Chapter("Sea", 0, 0)])
        self.client.post(f"/scene/{a.id}/restore")
        self.assertEqual(project.chapters, [Chapter("Sea", 1, 1)])
        self.client.post("/storyboard/save", data={"scene_id": [str(a.id), str(b.id)],
            "intent": "delete", "delete_scene_id": str(b.id)})
        self.assertEqual(project.chapters, [])
        self.assertEqual(project.current_scenes(), [a])

    def test_split_and_join_on_boundary(self):
        project = self.store.get()
        b = project.scenes[1]
        later = split_scene(project, b, 2, "Next", "")
        self.assertEqual(project.chapters, [Chapter("Sea", 0, 2), Chapter("Land", 3, 3)])
        join_scenes(project, b, later, b.title, "", "")
        self.assertEqual(project.chapters, [Chapter("Sea", 0, 1), Chapter("Land", 2, 2)])
        join_scenes(project, b, project.current_scenes()[2], b.title, "", "\n")
        self.assertEqual(project.chapters, [Chapter("Sea", 0, 1)])

    def test_import_headings_are_available_without_enabling_studio(self):
        project = import_manuscript(b"# Sea\n\nAlpha\n\n----\n\nBeta\n\n# Land\n\nGamma", "draft.md")
        self.assertFalse(project.features.fingal_mode)
        self.assertEqual(project.chapters, [Chapter("Sea", 0, 1), Chapter("Land", 2, 2)])
        self.assertEqual(import_project(export_project(project)[1]), project)


class Portraits(TestCase):
    def test_portraits_are_shared_across_revisions_and_separate_from_text(self):
        project = StoryProject.demo()
        page = project.wiki_pages[0]
        picture = b64encode(b"\xff\xd8\xffthumbnail\xff\xd9").decode()
        previous = WikiRevision(uuid4(), page.title, portrait=picture)
        updated = replace(page, portrait=picture, revisions=(previous,))
        self.assertNotEqual(page_hash(page), page_hash(updated))
        self.assertNotIn(picture, json.dumps(updated.provenance_dict()))
        project.wiki_pages[0] = updated
        data = export_project(project)[1]
        with ZipFile(BytesIO(data)) as archive:
            self.assertEqual(list(json.loads(archive.read("wiki_portraits.json")).values()), [picture])
            self.assertNotIn(picture.encode(), archive.read("wiki.json"))
        self.assertEqual(import_project(data), project)
        for invalid in ("https://example.com", "AAAA", None, "x" * 90001):
            with self.assertRaises(ValueError):
                replace(page, portrait=invalid)
