"""Discover cast & validate AI casting proposals for a Fingal cartridge."""

from copy import deepcopy
from dataclasses import replace
import json
import re

from verwrity.ai.fingal_dramaturg import complete_json
from verwrity.ai.fingal_voices import KOKORO_VOICES, POCKET_PRESETS
from verwrity.ai.llm import LLMRequestError
from verwrity.analysis.dialogue import characters
from verwrity.domain.dialogue import dialogue_rows
from verwrity.domain.fingal_studio import checked_casting, checked_text, default_casting
from verwrity.project.fingal_cartridge import DEFAULT_INVITATION, chapter_scenes, handover_options


NEUTRAL_LINE = "I was hoping you might tell me what happened here."
QUOTED = re.compile(r'“([^”\n]{1,600})”|"([^"\n]{1,600})"')


def _audition_line(rows, scenes, names):
    for row in rows:
        if not row["detached"]:
            return row["display_quote"].strip()[:240]
    names_pattern = "|".join(re.escape(name) for name in names)
    mention = re.compile(rf"(?<!\w)(?:{names_pattern})(?!\w)", re.I)
    for scene in scenes:
        for match in QUOTED.finditer(scene.text):
            after = scene.text[match.end():match.end() + 60]
            before = scene.text[max(0, match.start() - 60):match.start()]
            if mention.search(after) or mention.search(before):
                return (match[1] or match[2])[:240]
    return NEUTRAL_LINE


def protagonist_names(project):
    protagonist = project.fingal_studio.protagonist_name.strip().casefold()
    excluded = {protagonist, ""}
    # First and family names are common standalone references to the player's character.
    parts = protagonist.split()
    if len(parts) > 1:
        excluded.update((parts[0], parts[-1]))
    for page in project.wiki_pages:
        names = {name.casefold() for name in (page.title, *page.aliases)}
        if protagonist and protagonist in names:
            excluded.update(names)
    for alias, name in project.fingal_studio.casting["aliases"].items():
        if name.casefold() in excluded:
            excluded.add(alias.casefold())
    return excluded


def _chapter_groups(project):
    studio = project.fingal_studio
    try:
        return list(chapter_scenes(project, studio))
    except ValueError:
        return list(chapter_scenes(project, replace(studio, chapters=())))


def character_profile_from_manuscript(project, name, aliases=(), role="", *, rows=()):
    scenes = project.current_scenes()
    chapters = {scene.id: chapter for chapter, group in _chapter_groups(project) for scene in group}
    alternatives = [name, *aliases]
    named = re.compile(r"(?<!\w)(?:" + "|".join(re.escape(item) for item in alternatives) + r")(?!\w)", re.I)
    speaking = {row["scene_id"] for row in rows if not row["detached"]}
    first_scene = next((i for i, scene in enumerate(scenes, 1) if
                        str(scene.id) in speaking or named.search(scene.text)), None)
    chapter = chapters.get(scenes[first_scene - 1].id) if first_scene else None
    studio = project.fingal_studio
    known = {"narrator", "gm", *(person.name.casefold() for person in studio.opening_cast),
             *(name.casefold() for name in studio.casting["public_speakers"])}
    return {"name": name, "role": role, "t0_known": name.casefold() in known,
            "line": _audition_line(rows, scenes, alternatives), "first_scene": first_scene,
            "first_chapter": chapter.heading if chapter else None, "aliases": list(aliases)}


def export_casting(project, studio):
    """Supply ensemble voices for unconfigured T=0 acquaintances."""
    casting = deepcopy(studio.casting)
    excluded = protagonist_names(project)
    configured = {speaker.casefold() for speaker in casting["voices"]}
    for person in studio.opening_cast:
        name = person.name.strip()
        key = name.casefold()
        if key not in configured and key not in excluded:
            casting["voices"][name] = casting["default"]
            casting["public_speakers"].append(name)
            configured.add(key)
    return casting


def discover_cast(project):
    studio = project.fingal_studio
    pages = {str(page.id): page for page in project.wiki_pages}
    excluded = protagonist_names(project)
    groups = _chapter_groups(project)
    opening_text = groups[0][1][0].text if groups else ""
    first = handover_options(opening_text)
    narrator_line = opening_text[:first[0]].strip()[:240] if first else NEUTRAL_LINE
    opening_cast = {person.name.casefold(): person for person in studio.opening_cast}

    records = {
        "narrator": {"name": "Narrator", "role": "Story narrator", "t0_known": True, "line": narrator_line},
        "gm": {"name": "GM", "role": "Game Master (out-of-character & roll calls)", "t0_known": True,
               "line": (studio.opening_invitation.strip() or DEFAULT_INVITATION)[:240]},
    }
    linked_names = {entry["title"].casefold(): pages[entry["id"]] for entry in characters(project)}
    names = list(linked_names)
    names.extend(key for key in opening_cast if key not in linked_names)
    names.extend(name.casefold() for name in studio.casting["voices"])
    saved_names = {name.casefold(): name for name in studio.casting["voices"]}
    for key in dict.fromkeys(names):
        if key in records or key in excluded:
            continue
        page, seed = linked_names.get(key), opening_cast.get(key)
        name = saved_names.get(key) or (page.title if page else seed.name)
        aliases = tuple(dict.fromkeys([*(page.aliases if page else ()),
            *(alias for alias, target in studio.casting["aliases"].items() if target.casefold() == key)]))
        rows = dialogue_rows(project, page.id) if page else []
        role = seed.role if seed else ((page.purpose or page.body)[:500] if page else "")
        records[key] = character_profile_from_manuscript(project, name, aliases, role, rows=rows)

    occupied = set(records) | excluded
    candidates = {}
    for record in records.values():
        for alias in record.get("aliases", []):
            if alias.casefold() not in occupied:
                candidates.setdefault(alias.casefold(), []).append((alias, record["name"]))
    aliases = dict(items[0] for items in candidates.values() if len(items) == 1)
    for record in records.values():
        record["aliases"] = [alias for alias, name in aliases.items() if name == record["name"]]
    words = [record["name"] for key, record in records.items() if key not in {"narrator", "gm"}]
    words.extend(page.title for page in pages.values() if {tag.casefold() for tag in page.tags} & {"place", "location"})
    words.extend(project.project_words)
    return {"speakers": list(records.values()), "aliases": aliases, "excluded_names": sorted(excluded),
            "vocabulary": list(dict.fromkeys(word for word in words if 0 < len(word) <= 160))[:40]}


CAST_CONTEXT_LIMIT = 420_000
DIALOGUE_LIMIT = 250_000


def _json_size(value):
    return len(json.dumps(value, ensure_ascii=False))


def _story_context(project, context):
    groups = _chapter_groups(project)
    context["chapters"] = [{"act_id": chapter.act_id, "heading": chapter.heading,
        "scenes": [{"title": scene.title, "summary": scene.summary, "prose": scene.text} for scene in scenes]}
        for chapter, scenes in groups]
    if _json_size(context) <= CAST_CONTEXT_LIMIT:
        return context

    # Keep the chapter structure across the entire novel and give each scene a
    # share of the remaining prompt space for the most relevant dialogue excerpts.
    source_scenes = [scene for _, scenes in groups for scene in scenes]
    context["chapters"] = [{"act_id": chapter.act_id, "heading": chapter.heading,
        "scenes": [{"title": scene.title[:120], "summary": "", "dialogue": ""} for scene in scenes]}
        for chapter, scenes in groups]
    records = [scene for chapter in context["chapters"] for scene in chapter["scenes"]]
    if _json_size(context) >= CAST_CONTEXT_LIMIT:
        # Voice cards are metadata only. Preserve enough choices while leaving room for the story.
        cards = context["voice_cards"]
        context["voice_cards"] = []
        for card in cards:
            context["voice_cards"].append(card)
            if _json_size(context["voice_cards"]) > 75_000:
                context["voice_cards"].pop()
                break
    remaining = CAST_CONTEXT_LIMIT - _json_size(context) - 512
    if remaining <= 0:
        raise ValueError("The rehearsal notes and cast are too large for one casting suggestion.")
    dialogue_budget = min(DIALOGUE_LIMIT, remaining * 3 // 4)
    summary_budget = remaining - dialogue_budget
    for index, (scene, record) in enumerate(zip(source_scenes, records)):
        left = len(records) - index
        summary_limit = min(500, summary_budget // left)
        summary = scene.summary[:summary_limit]
        while _json_size(summary) - 2 > summary_limit:
            summary = summary[:len(summary) // 2]
        record["summary"] = summary
        summary_budget -= _json_size(summary) - 2
        quota = dialogue_budget // left
        excerpts = []
        used = 0
        if quota:
            for paragraph in re.split(r"\n[ \t]*\n", scene.text):
                if not QUOTED.search(paragraph) and not re.match(r"^\s*[—–]\s*\S", paragraph):
                    continue
                quote = QUOTED.search(paragraph)
                start = max(0, quote.start() - 100) if quote else 0
                excerpt = paragraph[start:start + max(0, quota - used)]
                while _json_size(excerpt) > quota - used:
                    excerpt = excerpt[:len(excerpt) // 2]
                    if not excerpt:
                        break
                if excerpt:
                    excerpts.append(excerpt)
                    used += _json_size(excerpt) + 2
                if used >= quota - 4:
                    break
        record["dialogue"] = "\n\n".join(excerpts)
        dialogue_budget -= _json_size(record["dialogue"]) - 2
    if _json_size(context) > CAST_CONTEXT_LIMIT:
        raise ValueError("The cast and rehearsal notes are too large for one casting suggestion.")
    return context


def suggest_casting(project, discovered_cast, voice_library, client, settings):
    roles = {item["name"]: dict(item) for item in discovered_cast["speakers"]}
    if len(roles) > 60:
        raise ValueError("Choose at most 60 supporting cast roles for one suggestion.")
    excluded = protagonist_names(project)
    allowed = {card["filename"] for card in voice_library} | POCKET_PRESETS
    instructions = """Suggest a distinct local voice cast for this radio play using only the supplied voice cards.
Use British Kokoro voices by default and American Kokoro voices for American characters.
Include Narrator and GM. Use exact IDs from fallbacks for voices. For clones use exact filenames
or preset IDs, once each. Omit a clone when no suitable one is available.
Identify up to 30 additional recurring named speaking characters from the supplied novel and rehearsal notes.
Exclude the protagonist and all excluded names, including in aliases. Use full names for characters
who share a name with the protagonist. Do not invent characters or include the player's voice.
Return one JSON object with voices and clones (speaker to voice ID maps), optional speaker_roles
(speaker to concise role description), aliases (unique short name to full speaker name) and vocabulary
(a list of up to 40 names). Keep the cast to 60 voices in total.
Give the ensemble an unused clone as default_clone if one is available. Keep audience-facing names spoiler-safe."""
    context = {
        "title": project.title, "prep_notes": project.fingal_studio.prep_notes,
        "protagonist": project.fingal_studio.protagonist_name, "excluded_names": sorted(excluded),
        "speakers": [{key: value for key, value in item.items() if key != "line"}
                                           for item in roles.values()],
        "voice_cards": [{key: item.get(key, "") for key in ("filename", "accent", "region", "sex", "age")}
                        for item in voice_library],
        "presets": sorted(POCKET_PRESETS), "fallbacks": KOKORO_VOICES,
        "alias_candidates": discovered_cast["aliases"], "vocabulary_candidates": discovered_cast["vocabulary"],
    }
    result = complete_json(client, settings, instructions, _story_context(project, context), limit=70_000)
    saved = project.fingal_studio.casting
    warnings = []
    requested_clones = {}
    for speaker, clone in _mapping(result, "clones", warnings).items():
        if isinstance(clone, str) and clone in allowed:
            requested_clones[speaker] = clone
        else:
            warnings.append(f"Skipped unavailable clone {_label(clone)} for {_label(speaker)}.")
    voices = _proposed_voices(result, roles, saved, excluded, requested_clones, warnings)
    ensemble = result.get("default_clone", saved["default_clone"])
    clones, default_clone = _proposed_clones(requested_clones, ensemble, voices, saved, allowed, warnings)
    aliases = _proposed_aliases(result, voices, saved, excluded, roles, warnings)
    words = _proposed_vocabulary(result, saved["vocabulary"] or discovered_cast["vocabulary"], warnings)
    descriptions = _mapping(result, "speaker_roles", warnings)
    for name in sorted(descriptions.keys() - voices.keys()):
        warnings.append(f"Skipped the description for {_label(name)} because it has no speaker.")

    american = re.compile(r"\b(?:American|U\.S\.|USA|United States)\b", re.I)
    for name, voice in voices.items():
        short_names = [alias for alias, target in aliases.items() if target == name]
        if name in roles:
            roles[name]["aliases"] = short_names
        else:
            try:
                role = checked_text(descriptions.get(name, ""), "speaker role", 500)
            except ValueError:
                warnings.append(f"{name} needs a single-line role description of up to 500 characters.")
                role = ""
            roles[name] = character_profile_from_manuscript(project, name, short_names, role)
        if voice.startswith("a") and not american.search(roles[name]["role"] or "") and voice != saved["voices"].get(name):
            voices[name] = "bf_emma" if voice.startswith("af_") else "bm_daniel"
            warnings.append(f"{name} has no American role description. Used {voices[name]} in place of {voice}.")

    default = saved["default"]
    if default not in KOKORO_VOICES or default in {voices["Narrator"], voices["GM"]}:
        default = next(voice for voice in KOKORO_VOICES if voice.startswith("b") and
                       voice not in {voices["Narrator"], voices["GM"]})
        warnings.append(f"Used {default} for the ensemble to keep it distinct from the Narrator and GM.")
    casting = checked_casting({"default": default, "voices": voices, "clones": clones,
        "public_speakers": [name for name in voices if roles[name]["t0_known"]],
        "aliases": aliases, "vocabulary": words, "default_clone": default_clone})
    return {"casting": casting, "discovered_speakers": list(roles.values()),
            "excluded_names": sorted(excluded), "warnings": warnings}


def _label(value):
    """Keep diagnostics short even when the model puts prose in an ID field."""
    if not isinstance(value, str) or not value.strip() or len(value) > 160 or not value.isprintable():
        return "an invalid value"
    return f"“{value}”"


def _mapping(result, field, warnings):
    value = result.get(field, {})
    if isinstance(value, dict):
        return value
    warnings.append(f"Skipped {field}. Expected a JSON object of name and value pairs.")
    return {}


def _valid_name(value):
    try:
        checked_text(value, "name", 160, required=True)
    except ValueError:
        return False
    return value == value.strip()


def _proposed_voices(result, roles, saved, excluded, clones, warnings):
    proposed = result.get("voices")
    if not isinstance(proposed, dict):
        warnings.append("The model must pair speaker names with Kokoro voice IDs in a voices map.")
        proposed = {}
    if not proposed and not clones:
        raise LLMRequestError("The Casting Director returned no voice assignments. " + " ".join(warnings[:3]))

    known = {name.casefold(): name for name in roles}
    voices = default_casting()["voices"]
    voices.update({name: voice for name, voice in saved["voices"].items()
                   if name in roles and voice in KOKORO_VOICES})
    seen = set()
    new_count = 0
    usable = False
    for speaker in dict.fromkeys([*proposed, *clones]):
        if not _valid_name(speaker):
            warnings.append("Skipped a speaker with a blank, padded, multiline or overlong name.")
            continue
        key = speaker.casefold()
        if key in excluded:
            warnings.append(f"Skipped {speaker} because the player uses that name.")
            continue
        if key in seen:
            warnings.append(f"Skipped the duplicate speaker {speaker}.")
            continue
        if key not in known:
            if new_count >= 30 or len(known) + new_count >= 60:
                warnings.append(f"Skipped {speaker}. The limit is 30 new speakers and 60 in total.")
                continue
            new_count += 1
        seen.add(key)
        name = known.get(key, speaker)
        voice = proposed.get(speaker)
        if name != speaker:
            warnings.append(f"Matched {_label(speaker)} to existing speaker {_label(name)}.")
        if voice in KOKORO_VOICES or speaker in clones:
            usable = True
        if voice not in KOKORO_VOICES:
            voice_id = voices.get(name, saved["default"])
            if voice_id not in KOKORO_VOICES:
                voice_id = "bm_daniel"
            problem = f"an unknown Kokoro voice {_label(voice)}" if speaker in proposed else "no Kokoro voice"
            warnings.append(f"{name} has {problem}. Used {voice_id}.")
            voices[name] = voice_id
        else:
            voices[name] = voice
    if not usable:
        raise LLMRequestError("No usable voice choices. " + " ".join(warnings[:3]))
    for name in ("Narrator", "GM"):
        if name.casefold() not in seen:
            warnings.append(f"The proposal omitted {name}. Kept {voices[name]}.")
    return voices


def _proposed_clones(requested, ensemble, voices, saved, allowed, warnings):
    by_name = {name.casefold(): clone for name, clone in requested.items()}
    clones, used = {}, {}
    for name in voices:
        previous = saved["clones"].get(name, "")
        clone = by_name.get(name.casefold(), previous)
        if not clone:
            continue
        if clone not in allowed:
            warnings.append(f"Skipped unavailable saved clone {_label(clone)} for {name}.")
            continue
        if clone in used:
            warnings.append(f"Skipped the clone {_label(clone)} for {name} because {used[clone]} uses it.")
            clone = previous
        if clone in allowed and clone not in used:
            clones[name] = clone
            used[clone] = name
    if ensemble != "" and (not isinstance(ensemble, str) or ensemble not in allowed):
        warnings.append(f"Skipped the unavailable ensemble clone {_label(ensemble)}.")
        ensemble = ""
    if ensemble in used:
        warnings.append(f"Skipped the ensemble clone {_label(ensemble)} because {used[ensemble]} uses it.")
        ensemble = ""
    return clones, ensemble


def _proposed_aliases(result, voices, saved, excluded, roles, warnings):
    aliases = {}
    targets = {name.casefold(): name for name in voices}
    occupied = {name.casefold() for name in roles} | targets.keys()
    proposed = _mapping(result, "aliases", warnings)
    for alias, target in [*saved["aliases"].items(), *proposed.items()]:
        if isinstance(target, str):
            target = targets.get(target.casefold(), target)
        if alias in aliases and aliases[alias] == target:
            continue
        if not _valid_name(alias):
            warnings.append("Skipped an alias with a blank, padded, multiline or overlong name.")
        elif alias.casefold() in excluded:
            warnings.append(f"Skipped alias {_label(alias)} for {_label(target)} because the player uses that name.")
        elif alias.casefold() in occupied:
            warnings.append(f"Skipped alias {_label(alias)} for {_label(target)} because that name is already taken.")
        elif not isinstance(target, str) or target not in voices:
            warnings.append(f"Skipped alias {_label(alias)} because {_label(target)} has no voice.")
        elif len(aliases) == 1000:
            warnings.append("Skipped extra aliases after the first 1,000.")
            break
        else:
            aliases[alias] = target
            occupied.add(alias.casefold())
    return aliases


def _proposed_vocabulary(result, existing, warnings):
    words = result.get("vocabulary", existing)
    if not isinstance(words, list):
        warnings.append("Expected a list of vocabulary words. Kept the current vocabulary.")
        return existing
    valid = []
    for index, word in enumerate(words, 1):
        if len(valid) == 40:
            warnings.append("Skipped extra vocabulary entries after the first 40.")
            break
        if _valid_name(word):
            valid.append(word)
        else:
            warnings.append(f"Skipped vocabulary entry {index}. Use a single name of up to 160 characters.")
    return valid
