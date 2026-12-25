"""Author-selected project capabilities, independent of workspace layout."""

from dataclasses import asdict, dataclass


@dataclass(frozen=True, slots=True)
class ProjectFeatures:
    fingal_mode: bool = False
    study_mode: bool = False

    def __post_init__(self):
        if type(self.fingal_mode) is not bool or type(self.study_mode) is not bool:
            raise ValueError("Project features must be booleans")

    @classmethod
    def from_dict(cls, value):
        if not isinstance(value, dict) or value.keys() - {"fingal_mode", "study_mode", "map_editor", "character_editor"}:
            raise ValueError("Invalid project features")
        return cls(fingal_mode=value.get("fingal_mode", False), study_mode=value.get("study_mode", False))

    def as_dict(self):
        return asdict(self) if self.study_mode else {"fingal_mode": self.fingal_mode}
