"""Append a single chosen round to a normal, independent library archive."""

from dataclasses import replace
from datetime import datetime, timezone
from uuid import UUID, uuid5

from verwrity.domain.story import Scene, StoryProject
from verwrity.project.drafts import DraftConflict, DraftRepository
from verwrity.project.files import PROJECT_LOCK
from verwrity.project.library import ProjectLibrary


_GYM = UUID("1ade38f6-dfc8-4016-bf2e-a48519db48b8")
GAMES = {"Five Words", "Character in a Flash", "Into the Void",
         "Before we met", "Three beats", "Six lines", "The first inch",
         "The Object Between Them",
         "The Pursuit", "Escape Velocity", "Meteor Shower",
         "Subtext", "Borrowed Eyes", "Five Sentences", "Colliding Worlds",
         "The Butterfly Effect", "The Fractal Tree", "Evolution",
         "The White Page", "Cliché Kraken", "Word Association", "Unusual Uses",
         "The Bottomless Pit", "One Word", "Forbidden Word", "Diamond Mine",
         "Shrinking Universe", "Invention of Words", "Terrible Ideas",
         "Ministry of Completely Unnecessary Things", "Villainous Customer Services",
         "Obituaries for Inanimate Objects", "The Wreck of the Persephone",
         "The understudy", "The village fête", "The wedding guest",
         "Six-minute warm-up", "Three-minute warm-up",
         "The last lighthouse", "The art of the theft", "A voice from tomorrow",
         "The dragon’s pension", "The overnight bus",
         "The Inner Critic", "The Great Procrastinator", "The Adverb Hydra",
         "The Word Eater", "The God of Exposition", "The Plot Hole", "The Perfectionist",
         "Light Speed", "The Garden", "Orbital Mechanics", "Fireworks",
         "Missing Sense", "Emotional Weather", "The Last Train", "Lost Transmission",
         "Unreliable Translator", "Unsettling Discoveries", "Never the Twain", "Character Interview",
         "The Impossible Object", "Genre Collision", "The Escalator", "The Sentence Serpent",
         "One Breath", "The Volcano", "The Great Wall", "The Rising Tide",
         "Break Something", "Awful First Draft", "Step into the Frame", "Chain Reaction",
         "The Redactor", "Margin Notes", "The Alibi", "Empty Room"}


def exercise_scene(data) -> Scene:
    if (not isinstance(data, dict) or set(data) != {"id", "game", "time", "text"}
            or not all(isinstance(value, str) for value in data.values())
            or data["game"] not in GAMES or not data["text"].strip()):
        raise ValueError("Choose a non-empty exercise.")
    try:
        identity = UUID(data["id"])
        when = datetime.fromisoformat(data["time"])
        if identity.version != 4 or when.tzinfo is None:
            raise ValueError
        stamp = when.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        data["text"].encode("utf-8")
    except (ValueError, OverflowError):
        raise ValueError("Invalid round, date or text.") from None
    return Scene(identity, f"{data['game']} · {stamp}", text=data["text"])


class ExerciseShelf:
    def __init__(self, library: ProjectLibrary, drafts: DraftRepository, user: str):
        self.library, self.drafts, self.user = library, drafts, user
        # A reserved identity survives renames and cannot accidentally adopt
        # a novel which happens to be named Writing Exercises.
        self.identity = uuid5(_GYM, user)

    def _load(self) -> StoryProject:
        match = self.library.find_project_id(self.user, self.identity)
        if match:
            return match[1]
        if self.drafts.latest(self.identity):
            raise DraftConflict("Review the Writing Exercises recovery copy before saving more.")
        return StoryProject("Writing Exercises", project_id=self.identity)

    def loved(self):
        with PROJECT_LOCK:
            return [{"id": str(scene.id), "title": scene.title, "text": scene.text}
                    for scene in reversed(self._load().current_scenes())]

    def keep(self, scene: Scene, active: UUID, open_elsewhere: bool = False):
        with PROJECT_LOCK:
            if active == self.identity:
                raise DraftConflict("Writing Exercises is open for editing. Copy this round before switching books.")
            project = self._load()
            generation = self.drafts.generation(self.identity)
            draft = self.drafts.latest(self.identity)
            previous = next((s for s in project.scenes if s.id == scene.id), None)
            if previous and previous != scene:
                raise DraftConflict("This exercise has already been edited. Check Loved before retrying.")
            if generation and (not draft or draft.path.name != self.drafts.NAMES[0]):
                raise DraftConflict("Check the damaged Writing Exercises recovery copy before saving.")
            if draft and draft.project != project:
                # Retry after the archive was published but the draft write
                # failed. Only repair an exact one-scene difference.
                if not (previous and project.scenes[-1] == scene
                        and replace(project, scenes=project.scenes[:-1]) == draft.project):
                    raise DraftConflict("Writing Exercises has separate draft edits. Save those edits before retrying.")
            if not previous:
                project.scenes.append(scene)
                self.library.save(self.user, project)
            # Don't create a recovery candidate on ordinary hearts. If another
            # session has the shelf open, advance its generation to fence stale edits.
            if draft or open_elsewhere:
                self.drafts.save(project, generation)
