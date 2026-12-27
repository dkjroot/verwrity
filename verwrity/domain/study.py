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
    _require(data.keys() <= {"sources", "marks", "essays", "arguments", "modules", "outcomes", "tasks", "cards",
                             "attempts", "sheets", "exams", "sittings", "feedback", "sessions", "settings"})
    for name, collection in data.items():
        if name == "settings":
            _require(isinstance(collection, dict))
            continue
        for entry in records(collection):
            if "title" in entry:
                _require(isinstance(entry["title"], str))
            if name in {"essays","modules","outcomes","tasks","cards","sheets","exams","feedback"}:
                _require(entry.get("title", "").strip())
            for child in ("blocks", "questions", "criteria", "schedule"):
                if child in entry:
                    for nested in records(entry[child]):
                        _require(isinstance(nested.get("title"), str))
            for field in ("links", "tutor", "submissions", "steps", "clusters"):
                if field in entry:
                    _require(isinstance(entry[field],list))
            if name in {"essays", "arguments"}:
                if name == "essays":
                    _require(isinstance(entry.get("text"),str))
                else:
                    _require(entry.keys() <= {"id", "board", "claims"})
                    _require(isinstance(entry.get("board"), str))
                _require(isinstance(entry.get("claims",{}),dict))
                for cluster in entry.get("clusters",[]):
                    _require(isinstance(cluster,dict) and isinstance(cluster.get("ref"),str))
                    _require(isinstance(cluster.get("parts"),list) and cluster["parts"])
                    _require(all(isinstance(p,dict) and isinstance(p.get("key"),str) and
                                 not p["key"].startswith("cite-") for p in cluster["parts"]))
            if name == "sessions":
                steps = entry.get("steps")
                _require(isinstance(steps,list) and all(isinstance(s,dict) and s.get("key") in
                         ("recall","cards","teach","break","exam","gaps","work") for s in steps))
                _require(type(entry.get("index")) is int and 0 <= entry["index"] <= len(steps))
                _require(entry.get("stop") or entry["index"] < len(steps))
            if name == "sittings":
                paper = entry.get("paper")
                _require(isinstance(paper,dict) and isinstance(paper.get("questions"),list))
                _require(type(entry.get("index")) is int and 0 <= entry["index"] < len(paper["questions"]))
                _require(all(isinstance(entry.get(k),dict) for k in ("answers","spent","selected")))
                _require(all(type(entry.get(k)) in (int,float) for k in ("elapsed","start","last","breaks")))
                _require(all(isinstance(q,dict) and isinstance(q.get("title"),str) for q in paper["questions"]))
    for source in data.get("sources", []):
        _require(source.get("title", "").strip())
        if "hash" in source:
            _require(isinstance(source["hash"], str) and re.fullmatch("[0-9a-f]{64}", source["hash"]))
            _require(type(source.get("size")) is int and source["size"] >= 0)
            _require(isinstance(source.get("file"), str))
    sources = {source["id"]: source for source in data.get("sources", [])}
    _require(len({(s.get("hash"),s.get("size")) for s in sources.values() if s.get("hash")})
             == len(attachments(data)))
    for mark in data.get("marks", []):
        _require(isinstance(mark.get("source"), str) and mark["source"] in sources)
        _require(mark.get("hash") == sources[mark["source"]].get("hash"))
        _require(isinstance(mark.get("parts"), list) and mark["parts"])
        for part in mark["parts"]:
            _require(isinstance(part, dict) and type(part.get("page")) is int and part["page"] >= 0)
            _require(isinstance(part.get("text"), str) and isinstance(part.get("rects"), list))
            for rect in part["rects"]:
                _require(isinstance(rect, list) and len(rect) == 4 and all(type(v) in (int, float) for v in rect))
    for item in data.get("essays",[]) + data.get("arguments",[]):
        for claim in item.get("claims",{}).values():
            _require(isinstance(claim,dict) and isinstance(claim.get("keys",[]),list))
    study_base(data)
    return data


def attachments(data):
    return {s["hash"]: s["size"] for s in data.get("sources", []) if "hash" in s}
