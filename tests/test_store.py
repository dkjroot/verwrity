import tempfile
import unittest
from pathlib import Path

from verwrity.domain.story import StoryProject
from verwrity.project.drafts import DraftRepository
from verwrity.project.store import ProjectStore


class ProjectStoreTest(unittest.TestCase):
    def test_draft_store_recovers_canonical_scene_content(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            drafts = DraftRepository(Path(directory), "author")
            original = StoryProject.demo()
            original.scenes[0].text = "Recovered draft"
            store = ProjectStore(original, drafts=drafts)
            store.commit()

            recovered = ProjectStore(StoryProject("Blank", project_id=original.project_id), drafts=drafts).get()

            self.assertEqual(recovered.scenes[0].text, "Recovered draft")
            self.assertEqual(recovered.manuscript.splitlines()[0], "Recovered draft")

    def test_corrupt_draft_falls_back_to_initial_project(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            drafts = DraftRepository(Path(directory), "author")
            initial = StoryProject.demo()
            path = drafts.directory(initial.project_id) / drafts.NAMES[0]
            path.parent.mkdir(parents=True)
            path.write_bytes(b"corrupt")

            recovered = ProjectStore(initial, drafts=drafts).get()

            self.assertIs(recovered, initial)


if __name__ == "__main__":
    unittest.main()
