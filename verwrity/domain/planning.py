"""Free-form boards. A single item can be tracked, mapped, or both."""

import json
from hashlib import sha256
from uuid import UUID


def planning_base(plans):
    return sha256(json.dumps(plans, sort_keys=True).encode()).hexdigest()


def _check(condition):
    if not condition:
        raise ValueError("Invalid planning data.")


def _records(data, *fields):
    _check(isinstance(data, list))
    for record in data:
        _check(isinstance(record, dict) and record.keys() == set(fields))
        yield record


def _named(data, *fields):
    ids = set()
    for record in _records(data, "id", "title", *fields):
        key = record["id"]
        _check(isinstance(key, str) and str(UUID(key)) == key and key not in ids)
        _check(isinstance(record["title"], str) and record["title"].strip())
        ids.add(key)
        yield record


def read_plans(data):
    """Validate the same JSON structure on archive load and draft write."""
    for plan in _named(data, "stages", "items", "links"):
        stages = {stage["id"] for stage in _named(plan["stages"])}
        _check(stages)
        mapped = set()
        for item in _named(plan["items"], "color", "position", "track"):
            _check(type(item["color"]) is int and 0 <= item["color"] < 6)
            position, track = item["position"], item["track"]
            _check(position is not None or track is not None)
            if position is not None:
                _check(isinstance(position, list) and len(position) == 2
                       and all(type(v) is int and abs(v) <= 10_000_000 for v in position))
                mapped.add(item["id"])
            if track is not None:
                _check(isinstance(track, dict) and track.keys() == {"stage", "done", "notes"})
                _check(isinstance(track["stage"], str) and track["stage"] in stages
                       and type(track["done"]) is bool)
                notes = track["notes"]
                _check(isinstance(notes, dict) and notes.keys() <= stages
                       and all(isinstance(text, str) for text in notes.values()))
        pairs = set()
        for link in _records(plan["links"], "source", "target", "label"):
            pair = link["source"], link["target"]
            _check(all(isinstance(key, str) and key in mapped for key in pair)
                   and pair[0] != pair[1] and pair not in pairs and isinstance(link["label"], str))
            pairs.add(pair)
    return data
