"""Plans are independent of scenes, but share the project's save and wiki lifecycle."""

from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

from verwrity.domain.planning import planning_base, read_plans
from verwrity.domain.story import StoryProject
from verwrity.project.archive import export_project, import_project
from verwrity.project.library import ProjectLibrary
from verwrity.project.store import ProjectStore
from verwrity.web.app import create_app


def example():
    stage, first, second = (str(uuid4()) for _ in range(3))
    title = "[[Project notes|Notes]]"
    return [{
        "id": str(uuid4()), "title": title, "stages": [{"id": stage, "title": title}],
        "items": [
            {"id": first, "title": title, "color": 0, "position": [100, -30],
             "track": {"stage": stage, "done": True, "notes": {stage: "Read [[Project notes]] 🐚"}}},
            {"id": second, "title": "The tide", "color": 3, "position": [300, 0], "track": None},
        ],
        "links": [{"source": first, "target": second, "label": title}],
    }]


class Planning(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        app = create_app(ProjectStore(StoryProject.demo()))
        app.config.update(TESTING=True, PROJECT_DRAFT_ROOT=root / "drafts", PROJECT_LIBRARY=ProjectLibrary(root))
        self.client = app.test_client()
        self.client.get("/")
        self.store = next(iter(app.config["PROJECT_STORES"].values()))
        self.project = self.store.get()

    def save(self, plans, base=planning_base([]), project=None):
        return self.client.post("/planning/save", json={"plans": plans, "base": base},
                                headers={"X-Verwrity-Project-Id": str(project or self.project.project_id)})

    def test_round_trip_and_draft_recovery(self):
        original = deepcopy(self.project)
        plans = example()
        self.assertEqual(self.save(plans).json, {"base": planning_base(plans)})
        original.plans = plans
        self.assertEqual(self.project, original)
        self.assertEqual(self.store.drafts.latest(original.project_id).project, original)
        self.assertEqual(import_project(export_project(self.project)[1]), original)

    def test_invalid_references_and_duplicates(self):
        plans = example()
        plan = plans[0]
        item = plan["items"][0]
        link = plan["links"][0]
        for broken in [None, [plan, plan], [dict(plan, stages=[])],
                       [dict(plan, links=[link, link])], [dict(plan, links=[dict(link, target=link["source"])])],
                       [dict(plan, links=[dict(link, source=None)])],
                       [dict(plan, items=[dict(item, position=None), plan["items"][1]])],
                       [dict(plan, items=[dict(item, position=[0, True])], links=[])],
                       [dict(plan, items=[dict(item, color=20)], links=[])],
                       [dict(plan, items=[dict(item, track=dict(item["track"], stage="missing"))], links=[])],
                       [dict(plan, items=[dict(item, track=dict(item["track"], notes={"missing": "x"}))], links=[])]]:
            with self.subTest(broken=broken), self.assertRaises(ValueError):
                read_plans(broken)
        self.assertEqual(self.save([dict(plan, links=[None])]).status_code, 400)
        self.assertFalse(self.project.plans)

    def test_conflicts_retry_and_rollback(self):
        plans = example()
        self.assertEqual(self.save(plans, project=uuid4()).status_code, 409)
        with patch.object(self.store, "commit", side_effect=OSError):
            self.assertEqual(self.save(plans).status_code, 503)
        self.assertFalse(self.project.plans)
        self.assertEqual(self.save(plans).status_code, 200)
        self.assertEqual(self.save(plans).status_code, 200)
        self.assertEqual(self.save([]).status_code, 409)
        self.assertEqual(self.project.plans, plans)
        self.assertEqual(self.save([], base=planning_base(plans)).status_code, 200)

    def test_page_rename_and_restore(self):
        plans = example()
        self.save(plans)
        page = self.project.wiki_pages[0]
        response = self.client.post(f"/wiki/page/{page.id}/save?response=json",
                                    data={"title": "Revision", "body": page.body})
        update = response.json["planning"]
        self.assertEqual(update["before"], planning_base(plans))
        self.assertEqual(update["base"], planning_base(self.project.plans))
        self.assertEqual(update["plans"], self.project.plans)
        self.assertNotIn("Project notes", str(self.project.plans))
        self.assertIn("[[Revision|Notes]]", self.project.plans[0]["links"][0]["label"])
        revision = self.project.wiki_pages[0].revisions[-1]
        self.client.post(f"/wiki/page/{page.id}/restore/{revision.id}")
        self.assertEqual(self.project.plans, plans)
