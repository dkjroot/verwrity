export function mountDramaturg(root, { getDraft, getState, request, askModel, run, changed, report }) {
  const notes = root.querySelector("[name=prep_notes]");
  const log = root.querySelector("[data-dramaturg-log]");
  const round = root.querySelector("[data-dramaturg-round]");
  const sync = root.querySelector("[data-dramaturg-sync]");
  const review = root.querySelector("[data-fingal-notes-review]");
  const draftButton = root.querySelector("[data-dramaturg-draft]");
  const direction = root.querySelector("[data-dramaturg-direction]");
  let target = null, questionIds = new Set(), proposal;
  const get = selector => root.querySelector(selector);
  const node = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const button = (text, handler) => {
    const control = node("button", text);
    control.type = "button";
    control.addEventListener("click", handler);
    return control;
  };

  function renderAnswers(placeholders = {}) {
    round.replaceChildren();
    log.replaceChildren();
    for (const answer of getDraft().dramaturg_answers) {
      const label = node("label", answer.question);
      const input = document.createElement("textarea");
      input.rows = 2;
      input.maxLength = 4000;
      input.placeholder = placeholders[answer.id] || "";
      input.value = answer.answer;
      input.addEventListener("input", () => { answer.answer = input.value; });
      label.append(input);
      (questionIds.has(answer.id) ? round : log).append(label);
    }
    log.closest("details").hidden = !log.childElementCount;
  }

  function renderSync() {
    sync.replaceChildren();
    const changedChapters = getState().chapter_status;
    for (const chapter of getDraft().chapters) {
      const state = changedChapters[chapter.act_id];
      if (!chapter.prep_source_hash || !state ||
        (chapter.prep_source_hash === state.current_source_hash && chapter.scene_ids.join() === state.scene_ids.join())) continue;
      const row = node("li", chapter.heading + " · Manuscript revised ");
      row.append(button("Ask about this chapter", () => ask(chapter.act_id)), " ",
        button("Mark this chapter as reviewed", () => mark(chapter.act_id)));
      sync.append(row);
    }
    sync.hidden = !sync.childElementCount;
  }

  function stamp(hashes) {
    for (const chapter of getDraft().chapters) {
      if (hashes[chapter.act_id]) {
        chapter.prep_source_hash = hashes[chapter.act_id];
        getState().chapter_status[chapter.act_id] = {
          current_source_hash: chapter.prep_source_hash, scene_ids: [...chapter.scene_ids],
        };
      }
    }
    changed();
    renderSync();
  }

  function mark(chapter = null) {
    return run(async () => {
      const result = await (await request("/dramaturg/chapters", payload(chapter))).json();
      stamp(result.stamped_hashes);
      report("Chapter review recorded. Save studio setup to keep it.");
    });
  }

  function payload(chapter) {
    return { revision: getState().revision, studio: getDraft(), chapter_act_id: chapter };
  }

  async function consent() {
    return !getState().ai_remote || await window.verwrityDialog.confirm(
      "Send the selected manuscript, supporting wiki notes and your interview answers to your configured remote model?",
      { title: "Use remote Dramaturg", acceptLabel: "Send to model" });
  }

  function ask(chapter = null) {
    return run(async () => {
      if (!await consent()) return;
      const requestData = payload(chapter);
      if (requestData.studio.dramaturg_answers.length >= 200) throw new Error("The interview has reached 200 questions.");
      const { questions } = await askModel("Preparing interview questions…", "/dramaturg/questions", {
        ...requestData, remote_consent: getState().ai_remote,
      });
      if (requestData.studio.dramaturg_answers.length + questions.length > 200) {
        throw new Error("This round would exceed the 200-question limit.");
      }
      const placeholders = {};
      questionIds = new Set(questions.map(question => question.id));
      for (const { placeholder, ...answer } of questions) {
        placeholders[answer.id] = placeholder;
        requestData.studio.dramaturg_answers.push(answer);
      }
      target = chapter;
      draftButton.textContent = target ? "Draft notes for this chapter" : "Draft GM notes from answers";
      renderAnswers(placeholders);
      changed();
      report("Answer the questions below, then draft the GM notes.");
      round.scrollIntoView({ block: "start" });
    });
  }

  function compile(refine) {
    return run(async () => {
      const nudge = direction.value.trim();
      if (refine && !nudge) throw new Error("Enter a direction for the refinement.");
      if (refine && !notes.value.trim()) throw new Error("Write or draft some GM notes before refining them.");
      if (!await consent()) return;
      const data = payload(target);
      const message = refine ? "Refining GM notes…" : "Drafting GM notes…";
      const output = await askModel(message, "/dramaturg/compile", {
        ...data, direction: refine ? nudge : "", remote_consent: getState().ai_remote,
      });
      proposal = { ...output, previous: notes.value, grouping: JSON.stringify(data.studio.chapters) };
      get("[data-dramaturg-preview]").value = output.prep_notes;
      review.hidden = false;
      report("Review the proposed Markdown before applying it.");
      review.scrollIntoView({ block: "start" });
    });
  }

  function showDefaultsIfEmpty() {
    get("[data-dramaturg-defaults]").hidden = Boolean(notes.value.trim());
  }
  notes.addEventListener("input", showDefaultsIfEmpty);
  get("[data-dramaturg-use-defaults]").addEventListener("click", () => {
    notes.value = getState().default_notes;
    showDefaultsIfEmpty();
    changed();
    notes.focus();
    notes.setSelectionRange(notes.value.length, notes.value.length);
  });
  get("[data-dramaturg-ask]").addEventListener("click", () => ask());
  get("[data-dramaturg-mark-all]").addEventListener("click", () => mark());
  draftButton.addEventListener("click", () => compile(false));
  get("[data-dramaturg-refine]").addEventListener("click", () => compile(true));
  get("[data-dramaturg-apply]").addEventListener("click", () => {
    if (notes.value !== proposal.previous || JSON.stringify(getDraft().chapters) !== proposal.grouping) {
      report("The notes or chapter grouping changed. Request a fresh proposal.");
      review.hidden = true;
      return;
    }
    notes.value = proposal.prep_notes;
    showDefaultsIfEmpty();
    stamp(proposal.stamped_hashes);
    review.hidden = true;
    report("Proposal applied. Save studio setup to keep it.");
  });
  get("[data-dramaturg-discard]").addEventListener("click", () => {
    review.hidden = true;
    report("Notes proposal discarded.");
  });
  get("[data-dramaturg-direction]").addEventListener("input", event => event.stopPropagation());

  return { renderSync, load() {
    target = null;
    questionIds = new Set();
    review.hidden = true;
    draftButton.textContent = "Draft GM notes from answers";
    showDefaultsIfEmpty();
    renderAnswers();
    renderSync();
  } };
}
