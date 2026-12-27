"""Private edit logs. One SQLite file per project, separate from shareable data."""

from contextlib import closing, contextmanager
import json
from pathlib import Path
import sqlite3
from time import time_ns
from uuid import UUID, uuid4

from verwrity.project.drafts import DraftConflict

ACTIVITY = {"Source library saved", "Annotations saved", "Argument saved", "Planning board saved"}


def research_changes(before, after):
    def arguments(data):
        return {e["id"]: (e.get("board"), e.get("claims")) for e in data.get("essays", [])
                if e.get("board") or e.get("claims")}

    kinds = []
    for key, label in (("sources", "Source library saved"), ("marks", "Annotations saved")):
        if before.get(key, []) != after.get(key, []):
            kinds.append(label)
    if arguments(before) != arguments(after) or before.get("arguments", []) != after.get("arguments", []):
        kinds.append("Argument saved")
    return kinds


def validate_activity(events):
    if not isinstance(events, list) or not events:
        raise ValueError("Missing project activity.")
    for event in events:
        if (not isinstance(event, dict) or set(event) != {"kind", "time"}
                or not isinstance(event["kind"], str) or event["kind"] not in ACTIVITY
                or type(event["time"]) is not int or not 0 <= event["time"] <= 8640000000000000):
            raise ValueError("Invalid project activity.")


def documents(project):
    return {f"scene/{s.id}" for s in project.scenes} | {
        "essay/" + e["id"] for e in project.study.get("essays", [])
    }


def validate(events, active=False, length=0, *, replay=False):
    """Check the event schema and JS UTF-16 coordinates, replaying external logs."""
    if not isinstance(events, list) or not events:
        raise ValueError("Missing history events.")
    text = b""
    for event in events:
        if (not isinstance(event, dict) or type(event.get("time")) is not int
                or not 0 <= event["time"] <= 8640000000000000
                or not isinstance(event.get("kind"), str)):
            raise ValueError("Invalid history event.")
        kind = event["kind"]
        fields = event.keys() - {"time", "kind"}
        if kind in {"Recording started", "Recording resumed", "Changed outside recording"}:
            if fields != {"base"} or not isinstance(event["base"], str):
                raise ValueError("Invalid starting draft.")
            text = event["base"].encode("utf-16-le")
            active, length = True, len(text) // 2
        elif not active:
            raise ValueError("History must start with a draft.")
        elif kind in {"Recording paused", "Tutor review received", "Copy"}:
            if fields:
                raise ValueError("Unexpected history details.")
            active = kind != "Recording paused"
        else:
            if (kind not in {"Edit", "Paste", "Cut", "Drop", "Undo", "Redo", "Replacement",
                             "Find and replace", "Saved revision restored", "Passage recovered",
                             "Citation or source", "Outline appended"}
                    or fields != {"start", "removed", "added"} or type(event["start"]) is not int
                    or not isinstance(event["added"], str) or not isinstance(event["removed"], str)):
                raise ValueError("Invalid text change.")
            start = 2 * event["start"]
            added, removed = (event[k].encode("utf-16-le") for k in ("added", "removed"))
            end = start + len(removed)
            if start < 0 or end > 2 * length:
                raise ValueError("Change outside the draft.")
            length += (len(added) - len(removed)) // 2
            if replay:
                if text[start:end] != removed:
                    raise ValueError("Change doesn't match the draft.")
                text = text[:start] + added + text[end:]
    return active, length


class WritingHistory:
    def __init__(self, directory: Path, project_id: UUID):
        self.path = directory / "writing-history" / f"{UUID(str(project_id))}.sqlite3"

    @contextmanager
    def _connect(self, write=False):
        if not write and not self.path.exists():
            yield None
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with closing(sqlite3.connect(self.path)) as db, db:
                db.row_factory = sqlite3.Row
                if write:
                    db.execute("PRAGMA secure_delete=ON")
                    # Keep the schema even if the first import or edit rolls back.
                    db.execute("""CREATE TABLE IF NOT EXISTS logs (
                        doc TEXT PRIMARY KEY, token TEXT, count INTEGER, active INTEGER, length INTEGER,
                        automatic INTEGER NOT NULL DEFAULT 0)""")
                    db.execute("CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, enabled INTEGER)")
                    db.execute("""CREATE TABLE IF NOT EXISTS batches (
                        doc TEXT, seq INTEGER, events TEXT, PRIMARY KEY(doc,seq))""")
                    db.execute("BEGIN IMMEDIATE")
                else:
                    db.execute("BEGIN")
                yield db
        except sqlite3.Error as exc:
            raise OSError("Writing history storage unavailable.") from exc

    @staticmethod
    def _head(db, doc):
        row = db.execute("SELECT * FROM logs WHERE doc=?", (doc,)).fetchone() if db else None
        if row is None:
            return None
        return dict(token=row["token"], count=row["count"], active=bool(row["active"]), length=row["length"],
                    automatic=bool(row["automatic"]))

    @staticmethod
    def _enabled(db):
        if not db:
            return False
        return bool(db.execute("SELECT 1 FROM settings WHERE name='automatic' AND enabled=1").fetchone())

    def project_recording(self, enabled=None):
        with self._connect(write=enabled is not None) as db:
            if enabled is None:
                return self._enabled(db)
            db.execute("INSERT OR REPLACE INTO settings VALUES('automatic',?)", (enabled,))
            if not enabled:
                # A new token also prevents a stale tab from continuing a paused log.
                pause = {"kind": "Recording paused", "time": time_ns() // 1_000_000}
                for row in db.execute("SELECT * FROM logs WHERE automatic AND active").fetchall():
                    self._save(db, row["doc"], str(uuid4()), row["count"], [pause], False, row["length"], True)
            return enabled

    @staticmethod
    def _events(db, doc, count):
        events = []
        for row in db.execute("SELECT events FROM batches WHERE doc=? ORDER BY seq", (doc,)):
            events.extend(json.loads(row[0]))
        if len(events) != count:
            raise ValueError("Incomplete writing history.")
        return events

    def read(self, doc, *, full=True):
        with self._connect() as db:
            head = self._head(db, doc)
            result = {"head": head, "project": self._enabled(db)}
            if full:
                result["events"] = self._events(db, doc, head["count"]) if head else []
            return result

    @staticmethod
    def _save(db, doc, token, count, events, active, length, automatic=False):
        if events:
            db.execute("INSERT INTO batches VALUES(?,?,?)", (doc, count, json.dumps(events, separators=(",", ":"))))
        db.execute("INSERT OR REPLACE INTO logs(doc,token,count,active,length,automatic) VALUES(?,?,?,?,?,?)",
                   (doc, token, count + len(events), active, length, automatic))

    def update(self, doc, expected, token, events, automatic=False):
        if not isinstance(token, str) or str(UUID(token)) != token:
            raise ValueError("Missing history revision.")
        with self._connect(True) as db:
            head = self._head(db, doc)
            current = head["token"] if head else None
            if current == token:
                return head  # Retry after a lost acknowledgement.
            if current != expected:
                raise DraftConflict("History changed in another tab. Save your draft and reload before continuing.")
            if events is None:
                # A deleted history remains excluded from project-wide recording.
                db.execute("DELETE FROM batches WHERE doc=?", (doc,))
                self._save(db, doc, token, 0, [], False, 0)
            else:
                count = head["count"] if head else 0
                active, length = validate(events, bool(head and head["active"]),
                                          head["length"] if head else 0, replay=not count)
                if automatic and (not self._enabled(db) or (head and not head["automatic"])):
                    raise DraftConflict("Project recording changed. Save the draft and reopen the project.")
                managed = active and (automatic or bool(head and head["active"] and head["automatic"]))
                self._save(db, doc, token, count, events, active, length, managed)
            return self._head(db, doc)

    def record_activity(self, kinds):
        if not kinds or not self.path.exists():
            return
        now = time_ns() // 1_000_000
        events = [{"kind": kind, "time": now} for kind in kinds]
        validate_activity(events)
        with self._connect(True) as db:
            if self._enabled(db):
                count = (self._head(db, "activity") or {}).get("count", 0)
                self._save(db, "activity", str(uuid4()), count, events, False, 0)

    def overview(self, project):
        records = []
        scenes = [(s.id, s.title, s.text) for s in project.current_scenes()]
        essays = [(e["id"], e.get("title", ""), e["text"]) for e in project.study.get("essays", [])]
        with self._connect() as db:
            for kind, entries in (("Scene", scenes), ("Essay", essays)):
                for n, (identity, title, text) in enumerate(entries, 1):
                    doc = f"{kind.lower()}/{identity}"
                    head = self._head(db, doc)
                    events = self._events(db, doc, head["count"]) if head and head["count"] else []
                    active = bool(head and head["active"])
                    records.append(dict(alias=f"{kind} {n}", title=title, events=events,
                                        active=active, current=text if active else None))
            head = self._head(db, "activity")
            activity = self._events(db, "activity", head["count"]) if head else []
            return dict(records=records, activity=activity, token=head and head["token"],
                        enabled=self._enabled(db))

    def backup(self, project):
        with self._connect() as db:
            result = {}
            for doc in documents(project) | {"activity"}:
                head = self._head(db, doc)
                if head and head["count"]:
                    result[doc] = self._events(db, doc, head["count"])
            return result

    @contextmanager
    def restoring(self, project, histories):
        """Never overwrite local edits or enable recording from an imported file."""
        if not histories:
            yield 0
            return
        if not histories.keys() <= documents(project) | {"activity"}:
            raise ValueError("Unknown document in writing history.")
        with self._connect(True) as db:
            restored = 0
            for doc, events in histories.items():
                if doc == "activity":
                    validate_activity(events)
                    active, length = False, 0
                else:
                    active, length = validate(events, replay=True)
                head = self._head(db, doc)
                if head and head["count"]:
                    continue
                if active:
                    events = [*events, {"time": events[-1]["time"], "kind": "Recording paused"}]
                self._save(db, doc, str(uuid4()), 0, events, False, length)
                restored += 1
            yield restored
