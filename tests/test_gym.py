"""Gym writes must be isolated from the desk and survive retries."""
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from verwrity.domain.dialogue import DialogueAttribution
from verwrity.domain.scene_metadata import SceneMetadata
from verwrity.domain.story import StoryProject, WikiPage
from verwrity.project.drafts import DraftConflict, DraftRepository
from verwrity.project.exercises import ExerciseShelf, exercise_scene
from verwrity.project.library import ProjectLibrary
from verwrity.project.store import ProjectStore
from verwrity.web.app import create_app


class GymTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.library = ProjectLibrary(self.root)
        self.drafts = DraftRepository(self.root, "writer")
        self.shelf = ExerciseShelf(self.library, self.drafts, "writer")
        self.novel = StoryProject.demo()
        self.novel.title = "Writing Exercises"
        self.named = self.library.save("writer", self.novel)
        self.drafts.save(self.novel, None)
        self.payload = dict(id=str(uuid4()), game="Into the Void", time="2026-12-22T09:10:12Z",
                            text="A tiny question?\n\n  <moon> 🌙\n\n")
        self.scene = exercise_scene(self.payload)
        self.app = create_app(ProjectStore(self.novel))
        self.app.config.update(TESTING=True, PROJECT_LIBRARY=self.library, PROJECT_DRAFT_ROOT=self.root,
                               USER_ID="writer")
        self.client = self.app.test_client()
        self.url = "/project/gym/loved"
        self.header = {"X-Verwrity-Project-Id": str(self.novel.project_id)}

    def post(self, **changes):
        return self.client.post(self.url, json={**self.payload, **changes}, headers=self.header)

    def test_cast_is_opt_in_project_scoped_and_names_only(self):
        url = "/project/gym/cast"
        self.assertEqual(self.client.get(url).status_code, 409)
        self.assertEqual(self.client.get(url, headers=self.header).json,
                         {"pages": [], "viewpoint": "", "narrator": ""})
        a = WikiPage(uuid4(), "Jo", "Private history", ("Character",))
        b = WikiPage(uuid4(), "Jo", "Private notes")
        project = next(iter(self.app.config["PROJECT_STORES"].values())).get()
        project.wiki_pages.extend([a, b])
        scene = project.scenes[0]
        scene.metadata = SceneMetadata(pov_character="Rae", narrator="Lee", purpose="Private purpose")
        scene.dialogue = [DialogueAttribution(uuid4(), page.id, 0, 4, "Text") for page in [a, b, b]]
        before = deepcopy(project)
        response = self.client.get(url, headers={**self.header,"X-Verwrity-Scene-Id":str(scene.id)})
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertEqual(response.json, {"pages":[{"id":str(p.id),"title":"Jo"} for p in [a,b]],
                                         "viewpoint":"Rae","narrator":"Lee"})
        self.assertEqual(project, before)

    def test_gym_games_round_trip_separately(self):
        from verwrity.project.exercises import GAMES
        for game in sorted(GAMES):
            with self.subTest(game=game):
                self.assertEqual(self.post(id=str(uuid4()),game=game,text=game+" answer").status_code,200)
        self.assertCountEqual([s["text"] for s in self.shelf.loved()],[game+" answer" for game in GAMES])
        self.assertEqual(self.post(game="Unknown game").status_code,400)

    def test_homeward_rounds_are_independent(self):
        draft = self.drafts.latest(self.novel.project_id).path
        before = self.named.read_bytes(), draft.read_bytes()
        games = ["Before we met","Three beats","Six lines","The first inch"]
        for game in games:
            self.assertEqual(self.post(id=str(uuid4()),game=game,text=game+" answer").status_code,200)
        self.assertCountEqual([s["text"] for s in self.shelf.loved()],[game+" answer" for game in games])
        self.assertEqual((self.named.read_bytes(), draft.read_bytes()), before)

    def test_isolation_named_collision_and_retries(self):
        original = self.named.read_bytes()
        draft = self.drafts.latest(self.novel.project_id).path
        before = draft.read_bytes()
        self.assertEqual(self.shelf.loved(), [])
        self.assertEqual(len(self.library.list("writer")), 1)
        for _ in range(2):
            response = self.post()
            self.assertEqual(response.status_code, 200, response.data)
            self.assertEqual(response.json["id"], self.payload["id"])
        self.assertEqual(self.named.read_bytes(), original)
        self.assertEqual(draft.read_bytes(), before)
        self.assertEqual(len(self.library.list("writer")), 2)
        self.assertIsNone(self.drafts.latest(self.shelf.identity))
        with self.client.session_transaction() as session:
            self.assertEqual(session["project_id"], str(self.novel.project_id))
        loved = self.client.get(self.url, headers=self.header)
        self.assertEqual(loved.headers["Cache-Control"], "no-store")
        self.assertEqual([e["text"] for e in loved.json["entries"]], [self.payload["text"]])
        self.assertEqual(self.post(text="altered retry").status_code, 409)
        self.assertEqual(ExerciseShelf(self.library, DraftRepository(self.root,"other"), "other").loved(), [])

    def test_renamed_archive_and_separate_recovery(self):
        self.assertEqual(self.post().status_code, 200)
        _, project = self.library.find_project_id("writer", self.shelf.identity)
        project.title = "My favourites"
        self.library.save("writer", project)
        self.drafts.save(project, None)
        second = uuid4()
        with patch.object(DraftRepository, "save", side_effect=OSError):
            self.assertEqual(self.post(id=str(second)).status_code, 503)
        self.assertEqual(self.post(id=str(second)).status_code, 200)
        draft = self.drafts.latest(project.project_id)
        self.assertEqual(draft.project.title, "My favourites")
        self.assertEqual([s.id for s in draft.project.scenes], [self.scene.id, second])
        edited = deepcopy(draft.project)
        edited.scenes[0].text = "Later edits"
        self.drafts.save(edited, self.drafts.generation(project.project_id))
        self.assertEqual(self.post(id=str(uuid4())).status_code, 409)
        self.assertEqual(self.drafts.latest(project.project_id).project, edited)
        self.assertEqual(len(self.shelf.loved()), 2)
        with self.assertRaises(DraftConflict):
            self.shelf.keep(self.scene, project.project_id)

    def test_invalid_round_and_write_failure(self):
        for change in [dict(id="bad"),dict(game="unknown"),dict(text=" "),dict(time="yesterday"),
                       dict(extra=1),dict(text=None)]:
            self.assertEqual(self.post(**change).status_code, 400)
        self.assertEqual(self.client.post(self.url,json=self.payload).status_code,409)
        with patch.object(self.library,"save",side_effect=OSError):
            self.assertEqual(self.post().status_code,503)
        self.assertEqual(self.shelf.loved(), [])
        self.assertEqual(self.post().status_code,200)

    def test_parallel_loves(self):
        rounds = [exercise_scene({**self.payload,"id":str(uuid4())}) for _ in range(4)]
        with ThreadPoolExecutor(3) as pool:
            list(pool.map(lambda scene: self.shelf.keep(scene,self.novel.project_id), rounds * 2))
        self.assertCountEqual([item["id"] for item in self.shelf.loved()], [str(s.id) for s in rounds])
