"""Author-owned Fingal Studio settings, independent of the web workspace."""

from copy import deepcopy
from dataclasses import asdict, dataclass, field, fields
import re
import unicodedata
from uuid import UUID


SLUG = re.compile(r"[a-z0-9][a-z0-9_-]{0,63}")


def slug(value: str, fallback: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "_", ascii_text.lower()).strip("_")[:64].rstrip("_") or fallback


def checked_text(value, label, limit, *, required=False, multiline=False):
    if (not isinstance(value, str) or len(value) > limit or (required and not value.strip())
            or any(0xD800 <= ord(char) <= 0xDFFF for char in value)
            or "\0" in value or (not multiline and len(value.splitlines()) > 1)
            or (not multiline and ("\r" in value or "\n" in value))):
        raise ValueError(f"Enter {'non-empty ' if required else ''}{label} up to {limit:,} characters.")
    return value.replace("\r\n", "\n").replace("\r", "\n")


def default_casting():
    return {"default": "bm_daniel", "voices": {"Narrator": "bm_fable", "GM": "bf_emma"},
            "public_speakers": ["Narrator", "GM"], "default_clone": "", "aliases": {},
            "vocabulary": [], "clones": {}}


def checked_casting(value):
    if not isinstance(value, dict) or value.keys() - default_casting().keys():
        raise ValueError("Invalid Fingal voice casting.")
    supplied_public = "public_speakers" in value
    value = {**default_casting(), **deepcopy(value)}
    checked_text(value["default"], "default voice", 160, required=True)
    checked_text(value["default_clone"], "default clone", 512)
    for key in ("voices", "aliases", "clones"):
        if not isinstance(value[key], dict) or len(value[key]) > 1000:
            raise ValueError("Invalid Fingal voice casting.")
        for speaker, voice in value[key].items():
            checked_text(speaker, "speaker", 160, required=True)
            checked_text(voice, "voice", 512, required=True)
    if not supplied_public:
        value["public_speakers"] = list(value["voices"])
    for key in ("public_speakers", "vocabulary"):
        if not isinstance(value[key], list) or len(value[key]) > 1000:
            raise ValueError("Invalid Fingal voice casting.")
        for name in value[key]:
            checked_text(name, key.replace("_", " "), 160, required=True)
    public = value["public_speakers"]
    if (len(set(public)) != len(public) or not set(public) <= value["voices"].keys()
            or not set(value["aliases"].values()) <= value["voices"].keys()):
        raise ValueError("Public speakers and aliases must refer to named voices.")
    return value


@dataclass(frozen=True, slots=True)
class FingalChapter:
    act_id: str
    heading: str
    scene_ids: tuple[UUID, ...]
    prep_source_hash: str = ""

    def __post_init__(self):
        if not isinstance(self.act_id, str) or not SLUG.fullmatch(self.act_id):
            raise ValueError("Enter a valid chapter ID.")
        checked_text(self.heading, "chapter heading", 240, required=True)
        if "<!--" in self.heading or "-->" in self.heading:
            raise ValueError("Use a plain-text chapter heading.")
        if not self.scene_ids or any(not isinstance(item, UUID) for item in self.scene_ids):
            raise ValueError("Every chapter needs at least one scene.")
        checked_text(self.prep_source_hash, "chapter source hash", 128)

    @classmethod
    def from_dict(cls, data):
        if (not isinstance(data, dict) or not {"act_id", "heading", "scene_ids"} <= data.keys()
                or data.keys() - {"act_id", "heading", "scene_ids", "prep_source_hash"}
                or not isinstance(data["scene_ids"], list)):
            raise ValueError("Invalid Fingal chapter.")
        try:
            scene_ids = tuple(UUID(item) for item in data["scene_ids"])
        except (ValueError, TypeError, AttributeError) as exc:
            raise ValueError("Invalid chapter scene ID.") from exc
        return cls(data["act_id"], data["heading"], scene_ids, data.get("prep_source_hash", ""))

    def as_dict(self):
        return {**asdict(self), "scene_ids": [str(item) for item in self.scene_ids]}


@dataclass(frozen=True, slots=True)
class FingalCastSeed:
    name: str
    role: str

    def __post_init__(self):
        checked_text(self.name, "cast name", 160, required=True)
        checked_text(self.role, "cast role", 320, required=True)

    @classmethod
    def from_dict(cls, data):
        if not isinstance(data, dict) or data.keys() != {"name", "role"}:
            raise ValueError("A starting cast member needs a name and role.")
        return cls(**data)


@dataclass(frozen=True, slots=True)
class DramaturgAnswer:
    id: str
    topic: str
    question: str
    answer: str
    chapter_act_id: str = ""

    def __post_init__(self):
        for value in (self.id, self.chapter_act_id):
            if not isinstance(value, str) or (value and not SLUG.fullmatch(value)):
                raise ValueError("Invalid Dramaturg question or chapter ID.")
        if not self.id:
            raise ValueError("A Dramaturg question needs an ID.")
        checked_text(self.topic, "question topic", 80)
        object.__setattr__(self, "question", checked_text(self.question, "Dramaturg question", 600,
                                                        required=True, multiline=True))
        object.__setattr__(self, "answer", checked_text(self.answer, "interview answer", 4000, multiline=True))

    @classmethod
    def from_dict(cls, data):
        if (not isinstance(data, dict) or not {"id", "topic", "question", "answer"} <= data.keys()
                or data.keys() - {"id", "topic", "question", "answer", "chapter_act_id"}):
            raise ValueError("Invalid Dramaturg interview answer.")
        return cls(**data)


TEXT_LIMITS = {
    "author": 160, "version": 80, "summary": 2000, "protagonist_name": 160,
    "protagonist_role": 320, "opening_invitation": 4000, "opening_place": 160,
    "opening_time": 160, "prep_notes": 100_000,
}


@dataclass(frozen=True, slots=True)
class FingalStudio:
    story_id: str = ""
    author: str = ""
    version: str = "0.1.0"
    summary: str = ""
    protagonist_id: str = ""
    protagonist_name: str = ""
    protagonist_role: str = ""
    starting_location: str = "opening_scene"
    chapters: tuple[FingalChapter, ...] = ()
    opening_invitation: str = ""
    opening_place: str = ""
    opening_time: str = ""
    opening_handover_chars: int | None = None
    opening_cast: tuple[FingalCastSeed, ...] = ()
    prep_notes: str = ""
    casting: dict = field(default_factory=default_casting)
    dramaturg_answers: tuple[DramaturgAnswer, ...] = ()

    def __post_init__(self):
        for key, limit in TEXT_LIMITS.items():
            value = checked_text(getattr(self, key), key.replace("_", " "), limit,
                                 required=key == "version", multiline=key in {"summary", "opening_invitation", "prep_notes"})
            object.__setattr__(self, key, value)
        for key in ("story_id", "protagonist_id", "starting_location"):
            value = getattr(self, key)
            if not isinstance(value, str) or (not SLUG.fullmatch(value) and (value or key == "starting_location")):
                raise ValueError(f"Use 1–64 lowercase letters, digits, underscores or hyphens for {key.replace('_', ' ')} and start with a letter or digit.")
        offset = self.opening_handover_chars
        if offset is not None and (type(offset) is not int or offset <= 0):
            raise ValueError("Choose a valid cold-open handover.")
        if any(not isinstance(chapter, FingalChapter) for chapter in self.chapters):
            raise ValueError("Invalid Fingal chapter.")
        acts = {chapter.act_id for chapter in self.chapters}
        scenes = [scene for chapter in self.chapters for scene in chapter.scene_ids]
        if len(acts) != len(self.chapters) or len(scenes) != len(set(scenes)):
            raise ValueError("Each chapter and scene may be assigned only once.")
        if len(self.opening_cast) > 100 or any(not isinstance(person, FingalCastSeed) for person in self.opening_cast):
            raise ValueError("Invalid starting cast.")
        if (len(self.dramaturg_answers) > 200 or any(not isinstance(item, DramaturgAnswer) for item in self.dramaturg_answers)
                or len({item.id for item in self.dramaturg_answers}) != len(self.dramaturg_answers)):
            raise ValueError("Keep up to 200 unique Dramaturg questions.")
        object.__setattr__(self, "casting", checked_casting(self.casting))

    @classmethod
    def from_dict(cls, data):
        if not isinstance(data, dict) or data.keys() - {item.name for item in fields(cls)}:
            raise ValueError("Invalid Fingal Studio settings.")
        values = dict(data)
        for key, reader in (("chapters", FingalChapter), ("opening_cast", FingalCastSeed),
                            ("dramaturg_answers", DramaturgAnswer)):
            if key in values:
                if not isinstance(values[key], list):
                    raise ValueError(f"Invalid {key.replace('_', ' ')}.")
                values[key] = tuple(reader.from_dict(item) for item in values[key])
        return cls(**values)

    def as_dict(self):
        return {**asdict(self), "chapters": [chapter.as_dict() for chapter in self.chapters],
                "opening_cast": [asdict(person) for person in self.opening_cast],
                "dramaturg_answers": [asdict(answer) for answer in self.dramaturg_answers]}
