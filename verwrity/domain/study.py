"""Project-local study records. Binary originals live outside mutable draft snapshots."""
from hashlib import sha256
import json
import re
from uuid import UUID


def study_base(data):
    return sha256(json.dumps(data, sort_keys=True, allow_nan=False).encode()).hexdigest()


def _require(ok):
    if not ok:
        raise ValueError("Invalid study records.")


def records(items):
    _require(isinstance(items, list))
    keys = set()
    for item in items:
        _require(isinstance(item, dict))
        key = item.get("id")
        _require(isinstance(key, str) and str(UUID(key)) == key and key not in keys)
        keys.add(key)
        yield item


def read_study(data):
    _require(isinstance(data, dict))
    _require(data.keys() <= {"sources", "marks", "essays", "modules", "outcomes", "tasks", "cards",
                             "attempts", "sheets", "exams", "sittings", "feedback", "sessions", "settings"})
    for name, collection in data.items():
        if name == "settings":
            _require(isinstance(collection, dict))
            continue
        for entry in records(collection):
            if "title" in entry:
                _require(isinstance(entry["title"], str))
    for source in data.get("sources", []):
        _require(source.get("title", "").strip())
        if "hash" in source:
            _require(isinstance(source["hash"], str) and re.fullmatch("[0-9a-f]{64}", source["hash"]))
            _require(type(source.get("size")) is int and source["size"] >= 0)
            _require(isinstance(source.get("file"), str))
    sources = {source["id"]: source for source in data.get("sources", [])}
    for mark in data.get("marks", []):
        _require(isinstance(mark.get("source"), str) and mark["source"] in sources)
        _require(mark.get("hash") == sources[mark["source"]].get("hash"))
        _require(isinstance(mark.get("parts"), list) and mark["parts"])
        for part in mark["parts"]:
            _require(isinstance(part, dict) and type(part.get("page")) is int and part["page"] >= 0)
            _require(isinstance(part.get("text"), str) and isinstance(part.get("rects"), list))
            for rect in part["rects"]:
                _require(isinstance(rect, list) and len(rect) == 4 and all(type(v) in (int, float) for v in rect))
    study_base(data)
    return data


def attachments(data):
    return {s["hash"]: s["size"] for s in data.get("sources", []) if "hash" in s}
