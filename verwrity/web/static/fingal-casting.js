export function mountCasting(room, listen, { getDraft, getState, request, askModel, run, changed, report }) {
  const $ = selector => room.querySelector(selector);
  const player = $("[data-voice-player]");
  const review = $("[data-voice-review]");
  const issues = $("[data-voice-issues]");
  const dismissIssues = $("[data-voice-dismiss-issues]");
  const vocabulary = $("[data-voice-vocabulary]");
  const filters = [...room.querySelectorAll("[data-voice-filter]")];
  const auditions = new Map();
  const casting = () => getDraft().casting;
  const get = (obj, key, fallback) => Object.hasOwn(obj, key) ? obj[key] : fallback;
  const put = (obj, key, value) => Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true });
  const list = value => [...new Set(value.split(/[,\n]/).map(part => part.trim()).filter(Boolean))];
  let library, discovered, proposal, proposalSource, audioUrl, clips = [], generation = 0;

  function node(tag, text = "") {
    return Object.assign(document.createElement(tag), { textContent: text });
  }
  function label(text, field) {
    const wrapper = node("label", text);
    wrapper.append(field);
    return wrapper;
  }
  function button(text, action) {
    const control = node("button", text);
    control.type = "button";
    control.addEventListener("click", action);
    return control;
  }
  function select(choices, value, field = document.createElement("select")) {
    field.replaceChildren(...choices.map(item => new Option(item[1], item[0])));
    if (value && !choices.some(item => item[0] === value)) field.add(new Option(value + " · saved", value));
    field.value = value;
    return field;
  }

  function setLibrary(result) {
    review.hidden = issues.hidden = true;
    library = result;
    $("[data-voice-folder]").value = result.voice_library_dir;
    for (const filter of filters) {
      const key = filter.dataset.voiceFilter;
      const values = [...new Set(result.voice_library.map(card => card[key]).filter(Boolean))].sort();
      select([["", "All"], ...values.map(value => [value, value])], values.includes(filter.value) ? filter.value : "", filter);
    }
    const groups = new Map();
    for (const card of result.voice_library) {
      if (card.accent) groups.set(card.accent, (groups.get(card.accent) || 0) + 1);
    }
    const accents = [...groups].map(([accent, count]) => count + " " + accent).join(", ");
    const readiness = { pocket_tts: "Pocket TTS available", kokoro: "Local Kokoro available",
      samples_only: "Play sample works without a speech model" }[result.audition_tts_available];
    $("[data-voice-summary]").textContent = result.voice_library.length + (result.voice_library.length === 1 ? " voice sample" : " voice samples")
      + (accents ? " · " + accents : "") + ". " + readiness + ".";
  }

  function roles() {
    const excluded = new Set([...discovered.excluded_names, getDraft().protagonist_name.trim().toLowerCase()]);
    const records = new Map(discovered.speakers.filter(role => !excluded.has(role.name.toLowerCase()))
      .map(role => [role.name, role]));
    for (const name of Object.keys(casting().voices)) {
      if (!records.has(name) && !excluded.has(name.toLowerCase())) {
        records.set(name, { name, aliases: [], t0_known: false, line: "I was hoping you could tell me what happened here." });
      }
    }
    return [...records.values()];
  }

  function enroll(config, role) {
    if (Object.hasOwn(config.voices, role.name)) return;
    put(config.voices, role.name, config.default);
    if (role.t0_known) config.public_speakers.push(role.name);
    for (const alias of role.aliases) if (!Object.hasOwn(config.aliases, alias)) put(config.aliases, alias, role.name);
    if (!config.vocabulary.length) config.vocabulary = list(vocabulary.value).slice(0, 40);
  }

  function pickers(role) {
    const config = casting(), name = role?.name;
    const cloneValue = role ? get(config.clones, name, "") : config.default_clone;
    const voiceValue = role ? get(config.voices, name, config.default) : config.default;
    const omitClones = role ? [] : [config.clones.Narrator, config.clones.GM];
    const omitVoices = role ? [] : [config.voices.Narrator, config.voices.GM];
    const choices = library.voice_library
      .filter(card => card.filename === cloneValue || filters.every(filter => !filter.value || card[filter.dataset.voiceFilter] === filter.value))
      .map(card => [card.filename, [card.label, card.accent, card.region, card.sex, card.age].filter(Boolean).join(" · ")]);
    const clone = select([["", "No Pocket clone"], ...library.pocket_presets.map(value => [value, value + " · Pocket preset"]),
      ...choices].filter(([value]) => !omitClones.includes(value)), cloneValue);
    const voice = select(library.kokoro_voices.filter(value => !omitVoices.includes(value)).map(value => [value, value]), voiceValue);
    const pair = node("div");
    pair.className = "fingal-fields";
    pair.append(label("Cloned voice", clone), label("Fallback Kokoro voice", voice));

    function update() {
      if (role) {
        enroll(config, role);
        if (clone.value) put(config.clones, name, clone.value);
        else delete config.clones[name];
        put(config.voices, name, voice.value);
        if ([config.clones.Narrator, config.clones.GM].includes(config.default_clone)) config.default_clone = "";
        if ([config.voices.Narrator, config.voices.GM].includes(config.default)) {
          config.default = library.kokoro_voices.find(value => value.startsWith("b") &&
            ![config.voices.Narrator, config.voices.GM].includes(value));
        }
      } else {
        config.default_clone = clone.value;
        config.default = voice.value;
      }
      changed();
      render();
    }
    clone.addEventListener("change", update);
    voice.addEventListener("change", update);
    return { pair, clone, voice };
  }

  function render() {
    $("[data-voice-default]").replaceChildren(pickers(null).pair);
    const rows = $("[data-voice-speakers]");
    rows.replaceChildren();
    for (const role of roles()) {
      const config = casting();
      const row = node("section");
      row.className = "fingal-voice-card";
      row.setAttribute("aria-label", role.name + " voice");
      const aliases = document.createElement("input");
      const existing = () => Object.hasOwn(config.voices, role.name)
        ? Object.keys(config.aliases).filter(alias => config.aliases[alias] === role.name) : role.aliases;
      aliases.value = existing().join(", ");
      aliases.addEventListener("change", () => {
        const previous = existing();
        const values = list(aliases.value);
        const occupied = new Set([...Object.keys(config.aliases).filter(alias => !previous.includes(alias)),
          ...roles().map(item => item.name), ...discovered.excluded_names, getDraft().protagonist_name]
          .map(name => name.toLowerCase()));
        if (values.some(alias => alias.length > 160 || occupied.has(alias.toLowerCase()))) {
          aliases.value = previous.join(", ");
          report("Choose short names that are unique to this speaker.");
          return;
        }
        enroll(config, role);
        for (const alias of previous) delete config.aliases[alias];
        for (const alias of values) put(config.aliases, alias, role.name);
        changed();
      });
      const known = Object.assign(document.createElement("input"), { type: "checkbox",
        checked: Object.hasOwn(config.voices, role.name) ? config.public_speakers.includes(role.name) : role.t0_known,
        disabled: ["Narrator", "GM"].includes(role.name) });
      known.addEventListener("change", () => {
        enroll(config, role);
        config.public_speakers = config.public_speakers.filter(name => name !== role.name);
        if (known.checked) config.public_speakers.push(role.name);
        changed();
      });
      const line = Object.assign(document.createElement("textarea"), { rows: 2, maxLength: 600,
        value: auditions.get(role.name) ?? role.line });
      line.addEventListener("input", event => { event.stopPropagation(); auditions.set(role.name, line.value); });
      const { pair, clone, voice } = pickers(role);
      const sample = button("Play sample", () => run(async () => {
        play([await (await request("/voices/sample/" + encodeURIComponent(clone.value))).blob()], row);
      }));
      sample.disabled = !clone.value.toLowerCase().endsWith(".wav");
      const audition = button("Audition line", () => run(async () => {
        report("Synthesizing local audition…");
        play([await synthesize(line.value, clone.value, voice.value)], row);
      }));
      const actions = node("div");
      actions.className = "fingal-actions";
      actions.append(sample, audition);
      row.append(node("h4", role.name), node("p", [role.role, role.first_chapter && "First appears in " + role.first_chapter].filter(Boolean).join(" · ")),
        label("Aliases", aliases), label("Known at start", known), pair, label("Audition text", line), actions);
      rows.append(row);
    }
  }

  function nextClip() {
    if (!clips.length) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(clips.shift());
    player.src = audioUrl;
    player.hidden = false;
    void player.play().catch(() => {}); // The native Play control is available if autoplay is blocked.
  }
  function play(blobs, owner) {
    owner.append(player);
    clips = blobs;
    nextClip();
    report("The local audio preview is ready.");
  }
  player.addEventListener("ended", nextClip);
  window.addEventListener("pagehide", () => { if (audioUrl) URL.revokeObjectURL(audioUrl); });

  async function synthesize(text, clone_voice, kokoro_voice) {
    return (await request("/voices/audition", { text, clone_voice, kokoro_voice })).blob();
  }

  listen.addEventListener("click", () => run(async () => {
    const studio = getDraft(), state = getState(), config = studio.casting;
    const offset = studio.opening_handover_chars ?? state.default_handover;
    const prose = state.handover_blocks.filter(block => block.end <= offset).map(block => block.text).join("");
    if (!prose.trim()) throw new Error("Choose a cold-open line first.");
    const invitation = studio.opening_invitation.trim() || state.default_invitation;
    if (prose.length + invitation.length > 24_000) throw new Error("Choose a shorter handover for the audio preview.");
    const blobs = [];
    for (const [speaker, text] of [["GM", invitation], ["Narrator", prose]]) {
      for (const part of text.match(/[\s\S]{1,295}(?:\s|$)|[\s\S]{1,295}/gu) || []) {
        if (!part.trim()) continue;
        report("Synthesizing the cold open locally…");
        blobs.push(await synthesize(part.trim(), get(config.clones, speaker, config.default_clone),
          get(config.voices, speaker, config.default)));
      }
    }
    play(blobs, listen.parentElement);
  }));
  filters.forEach(filter => filter.addEventListener("change", render));
  vocabulary.addEventListener("input", () => {
    casting().vocabulary = list(vocabulary.value).filter(word => word.length <= 160).slice(0, 40);
    changed();
  });
  for (const input of ["new-name", "folder", "upload"]) {
    $("[data-voice-" + input + "]").addEventListener("input", event => event.stopPropagation());
  }
  $("[data-voice-add]").addEventListener("click", () => {
    const field = $("[data-voice-new-name]"), name = field.value.trim(), config = casting();
    const occupied = [...roles().map(role => role.name), ...discovered.excluded_names, getDraft().protagonist_name];
    if (!name || occupied.some(value => value.toLowerCase() === name.toLowerCase())) {
      report("Choose a new supporting speaker name.");
      return;
    }
    put(config.voices, name, config.default);
    field.value = "";
    changed();
    render();
  });
  $("[data-voice-library]").addEventListener("click", () => run(async () => {
    setLibrary(await (await request("/voices/library", { folder: $("[data-voice-folder]").value })).json());
    render();
    report("Voice library updated.");
  }));
  $("[data-voice-upload-button]").addEventListener("click", () => run(async () => {
    const input = $("[data-voice-upload]");
    if (!input.files.length) throw new Error("Choose a .wav file first.");
    const body = new FormData();
    body.append("voice", input.files[0]);
    setLibrary(await (await request("/voices/upload", body)).json());
    input.value = "";
    render();
    report("Project voice uploaded. Choose it in the cast.");
  }));
  const payload = () => ({ revision: getState().revision, studio: getDraft() });
  function castSource() {
    const draft = getDraft();
    return JSON.stringify([draft.protagonist_name, draft.opening_cast, draft.casting]);
  }
  $("[data-voice-refresh]").addEventListener("click", () => run(async () => {
    discovered = (await (await request("/voices/cast", payload())).json()).discovered_cast;
    render();
    report("Cast refreshed from the manuscript.");
  }));
  $("[data-voice-suggest]").addEventListener("click", () => run(async () => {
    const remote = getState().ai_remote;
    if (remote && !await window.verwrityDialog.confirm(
      "Send manuscript prose or excerpts, rehearsal notes, supporting cast descriptions and voice-card metadata to your configured remote model?",
      { title: "Use remote Casting Director", acceptLabel: "Send to model" })) return;
    review.hidden = issues.hidden = true;
    const result = await askModel("Asking the Casting Director…", "/voices/suggest", { ...payload(), remote_consent: remote });
    proposalSource = castSource();
    proposal = result;
    const cast = proposal.casting;
    const warnings = result.warnings || [];
    $("[data-voice-warnings]").replaceChildren(...warnings.map(message => node("li", message)));
    issues.hidden = warnings.length === 0;
    dismissIssues.hidden = true;
    $("[data-voice-proposal]").textContent = Object.entries(cast.voices).map(([name, fallback]) =>
      name + " · " + [get(cast.clones, name, ""), fallback, cast.public_speakers.includes(name) && "Known at start"].filter(Boolean).join(" · ")
    ).join("\n") + "\n\nEnsemble fallback\n"
      + [cast.default_clone, cast.default].filter(Boolean).join(" · ")
      + "\n\nAliases\n" + Object.entries(cast.aliases).map(([alias, name]) => alias + " → " + name).join(", ")
      + "\n\nVocabulary\n" + cast.vocabulary.join(", ");
    review.hidden = false;
    report(issues.hidden ? "Review the casting proposal before applying it."
      : "Check the casting issues below. You can apply the proposal and edit individual speakers.");
    (issues.hidden ? review : issues).scrollIntoView({ block: "start" });
  }));
  $("[data-voice-apply]").addEventListener("click", () => {
    if (proposalSource !== castSource()) {
      review.hidden = issues.hidden = true;
      report("You changed the cast or protagonist. Ask for a fresh proposal to include those edits.");
      return;
    }
    getDraft().casting = proposal.casting;
    discovered.excluded_names = proposal.excluded_names || discovered.excluded_names;
    const merged = new Map(discovered.speakers.map(role => [role.name.toLowerCase(), role]));
    for (const role of proposal.discovered_speakers) merged.set(role.name.toLowerCase(), role);
    discovered.speakers = [...merged.values()];
    vocabulary.value = proposal.casting.vocabulary.join(", ");
    review.hidden = true;
    dismissIssues.hidden = false;
    changed();
    render();
    if (!issues.hidden) {
      issues.scrollIntoView({ block: "start" });
      report("Cast applied. Check the flagged choices in the speaker cards above before saving.");
    }
  });
  dismissIssues.addEventListener("click", () => {
    issues.hidden = true;
    report("Casting issues dismissed.");
  });
  $("[data-voice-discard]").addEventListener("click", () => {
    review.hidden = issues.hidden = true;
    report("Casting proposal discarded.");
  });

  return { stop() { clips = []; player.pause(); }, async load() {
    const current = ++generation;
    room.hidden = listen.hidden = review.hidden = issues.hidden = true;
    auditions.clear();
    if (!getState().local_export) return;
    try {
      const response = await (await request("/voices")).json();
      if (current !== generation) return;
      setLibrary(response);
      discovered = response.discovered_cast;
      vocabulary.value = (casting().vocabulary.length ? casting().vocabulary : discovered.vocabulary).join(", ");
      room.hidden = listen.hidden = false;
      render();
    } catch (error) {
      if (current === generation) report(error.message);
    }
  } };
}
