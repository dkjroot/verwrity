"""Exercise the cheap paths without relying on machine-specific timing."""

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from zipfile import ZipFile

from verwrity.domain.story import StoryProject
from verwrity.project.archive import export_project
from verwrity.project.drafts import DraftConflict, DraftRepository
from verwrity.project.library import ProjectLibrary


class DraftPerformanceTests(TestCase):
    def test_clean_selection_skips_compression_but_checks_generation(self):
        with TemporaryDirectory() as root:
            drafts = DraftRepository(Path(root), "alice")
            book = StoryProject.demo()
            generation = drafts.save(book, None)
            with patch("verwrity.project.drafts.export_project", wraps=export_project) as export:
                self.assertEqual(drafts.save(book, generation), generation)
                with self.assertRaises(DraftConflict):
                    drafts.save(book, "stale")
                export.assert_not_called()
                book.title = "A different title"
                self.assertNotEqual(drafts.save(book, generation), generation)
                export.assert_called_once_with(book, compresslevel=1)

    def test_only_matching_books_are_loaded_and_matches_are_validated(self):
        with TemporaryDirectory() as root:
            library = ProjectLibrary(root)
            book = StoryProject.demo()
            current = library.save("alice", book)
            library.save("alice", StoryProject("Other"))
            broken = current.with_name("broken.verwrity.zip")
            with ZipFile(current) as source, ZipFile(broken, "w") as target:
                target.writestr("manifest.json", source.read("manifest.json"))
                target.writestr("manuscript.txt", b"")
            with patch.object(library, "load", wraps=library.load) as load:
                self.assertEqual(library.find_project_id("alice", book.project_id), (current.name, book))
                self.assertEqual([call.args[1] for call in load.call_args_list], [broken.name, current.name])
