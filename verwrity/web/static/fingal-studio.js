import { mountCasting } from "./fingal-casting.js";
import { mountDramaturg } from "./fingal-dramaturg.js";

const workspace = document.querySelector("[data-workspace]");
const panel = document.querySelector("#fingal-studio");
const toggle = document.querySelector("[data-fingal-open]");
const back = panel.querySelector("[data-fingal-back]");
const form = panel.querySelector("form");
const status = panel.querySelector("[data-fingal-status]");
const spinner = panel.querySelector(".draft-progress-spinner");
const elapsed = panel.querySelector("[data-fingal-elapsed]");
const stop = panel.querySelector("[data-fingal-stop]");
const review = panel.querySelector("[data-fingal-review]");
const base = "/project/fingal-studio";
const folderKey = "verwrity-fingal-cartridges-folder";
const fields = ["author", "story_id", "summary", "protagonist_name", "protagonist_role", "starting_location",
  "opening_invitation", "opening_place", "opening_time", "prep_notes"];
let state, studio, suggestion, pending = false, busy = false;

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function action(text, callback) {
  const button = element("button", text);
  button.type = "button";
  button.addEventListener("click", callback);
  return button;
}

async function request(path = "", body = undefined, signal) {
  const headers = { "X-Verwrity-Project-Id": workspace.dataset.projectId };
  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart) headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, { headers, signal, method: body === undefined ? "GET" : "POST",
    body: body === undefined || multipart ? body : JSON.stringify(body), cache: "no-store" });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Fingal Studio could not complete the request (HTTP " + response.status + ").");
  }
  return response;
}

async function askModel(message, path, body) {
  const controller = new AbortController();
  const started = performance.now();
  function showElapsed() {
    const seconds = Math.floor((performance.now() - started) / 1000);
    elapsed.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  }
  status.textContent = message;
  showElapsed();
  spinner.hidden = elapsed.hidden = stop.hidden = false;
  stop.onclick = () => controller.abort();
  const timer = setInterval(showElapsed, 1000);
  try {
    const response = await request(path, body, controller.signal);
    return await response.json();
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Stopped waiting. The model may still finish the request.");
    throw error;
  } finally {
    clearInterval(timer);
    spinner.hidden = elapsed.hidden = stop.hidden = true;
    stop.onclick = null;
  }
}

function changed() {
  pending = true;
  if (!busy) status.textContent = "Studio changes need saving.";
}

const studioControls = {
  getDraft: collectDraft, getState: () => state, request, askModel, run, changed, report: text => { status.textContent = text; },
};
const dramaturg = mountDramaturg(panel.querySelector("[data-fingal-dramaturg]"), studioControls);
const castingRoom = mountCasting(panel.querySelector("[data-fingal-voice-room]"),
  panel.querySelector("[data-fingal-listen-opening]"), studioControls);

function collectDraft() {
  for (const key of fields) studio[key] = form.elements[key].value;
  return studio;
}

function renderChapters() {
  const list = panel.querySelector("[data-fingal-chapters]");
  list.replaceChildren();
  const titles = new Map(state.scenes.map(scene => [scene.id, scene.title]));
  studio.chapters.forEach((chapter, index) => {
    const item = document.createElement("li");
    const heading = document.createElement("input");
    heading.setAttribute("aria-label", "Chapter " + (index + 1) + " heading");
    heading.value = chapter.heading;
    heading.maxLength = 240;
    heading.required = true;
    heading.addEventListener("input", () => { chapter.heading = heading.value; });
    item.append(heading);
    const grouped = document.createElement("ul");
    chapter.scene_ids.forEach((id, position) => {
      const scene = element("li", titles.get(id));
      if (position > 0) {
        scene.append(" ", action("Split before this scene", () => {
          const heading = "Chapter " + (index + 2);
          studio.chapters.splice(index + 1, 0, {
            act_id: "act_" + chapter.scene_ids[position].replaceAll("-", ""), heading,
            scene_ids: chapter.scene_ids.splice(position), prep_source_hash: "",
          });
          changed();
          renderChapters();
        }));
      }
      grouped.append(scene);
    });
    item.append(grouped);
    if (index < studio.chapters.length - 1) {
      item.append(action("Merge with next chapter", () => {
        chapter.scene_ids.push(...studio.chapters.splice(index + 1, 1)[0].scene_ids);
        changed();
        renderChapters();
      }));
    }
    list.append(item);
  });
  dramaturg.renderSync();
}

function renderHandover() {
  const list = panel.querySelector("[data-fingal-handover]");
  const offset = studio.opening_handover_chars ?? state.default_handover;
  const buttons = state.handover_blocks.map(block => {
    const button = action(block.text, () => {
      studio.opening_handover_chars = block.end;
      changed();
      paintHandover(buttons);
    });
    button.dataset.end = block.end;
    return button;
  });
  list.replaceChildren(...buttons);
  if (!buttons.length) list.textContent = "Add prose to the opening scene to choose a handover.";
  paintHandover(buttons, offset);
}

function paintHandover(buttons, offset = studio.opening_handover_chars) {
  for (const button of buttons) {
    const end = Number(button.dataset.end);
    button.dataset.inOpening = String(end <= offset);
    button.setAttribute("aria-pressed", String(end === offset));
  }
}

function renderCast() {
  const list = panel.querySelector("[data-fingal-cast]");
  list.replaceChildren();
  studio.opening_cast.forEach((person, index) => {
    const row = document.createElement("div");
    row.className = "fingal-cast";
    for (const [key, title, max] of [["name", "Name", 160], ["role", "Role", 320]]) {
      const label = element("label", title);
      const input = document.createElement("input");
      input.value = person[key];
      input.maxLength = max;
      input.required = true;
      input.addEventListener("input", () => { person[key] = input.value; });
      label.append(input);
      row.append(label);
    }
    row.append(action("Remove", () => {
      studio.opening_cast.splice(index, 1);
      changed();
      renderCast();
    }));
    list.append(row);
  });
  panel.querySelector("[data-fingal-add]").disabled = studio.opening_cast.length >= 100;
}

function fillFields() {
  for (const key of fields) form.elements[key].value = studio[key];
  renderChapters();
  renderHandover();
  renderCast();
}

function loadStudio(result) {
  state = result;
  studio = structuredClone(state.studio);
  studio.chapters = state.chapters;
  form.elements.title.value = state.title;
  form.elements.story_id.placeholder = state.story_id_hint;
  form.elements.opening_invitation.placeholder = state.default_invitation;
  form.elements.prep_notes.placeholder = state.default_notes;
  panel.querySelector("[data-fingal-local]").hidden = !state.local_export;
  panel.querySelector("[data-fingal-remote]").hidden = !state.ai_remote;
  if (!form.elements.cartridges_folder.value) {
    try { form.elements.cartridges_folder.value = localStorage.getItem(folderKey) || state.default_dir; }
    catch (_) { form.elements.cartridges_folder.value = state.default_dir; }
  }
  pending = state.grouping_changed;
  if (studio.opening_handover_chars !== null && !state.handover_blocks.some(block => block.end === studio.opening_handover_chars)) {
    studio.opening_handover_chars = null;
    pending = true;
    status.textContent = "Review the handover after changes to the manuscript.";
  } else {
    status.textContent = pending ? "Review the updated chapter grouping and save it." : "";
  }
  fillFields();
  dramaturg.load();
  form.hidden = false;
  void castingRoom.load();
}

function display(open) {
  panel.hidden = !open;
  workspace.hidden = open;
  toggle.setAttribute("aria-expanded", String(open));
  if (open) back.focus();
  else castingRoom.stop();
}

async function run(operation) {
  if (busy) return false;
  busy = true;
  form.inert = true;
  form.setAttribute("aria-busy", "true");
  try {
    await operation();
    return true;
  } catch (error) {
    status.textContent = error.message;
    return false;
  } finally {
    busy = false;
    form.inert = false;
    form.removeAttribute("aria-busy");
  }
}

toggle.addEventListener("click", async () => {
  if (busy) return;
  if (!panel.hidden) {
    display(false);
    return;
  }
  display(true);
  if (pending) return;
  form.hidden = true;
  status.textContent = "Loading studio…";
  await run(async () => {
    if (!(await window.verwritySaveActiveScene())) throw new Error("Save the active scene before opening Fingal Studio.");
    loadStudio(await (await request()).json());
  });
});
back.addEventListener("click", () => { display(false); toggle.focus(); });

function updateMode() {
  toggle.hidden = workspace.dataset.fingalEnabled !== "true";
  if (toggle.hidden && !panel.hidden) display(false);
}
window.addEventListener("verwrity-project-features-changed", updateMode);
updateMode();

form.addEventListener("input", event => {
  if (event.target.name !== "cartridges_folder") changed();
});
window.addEventListener("beforeunload", event => {
  if (!pending) return;
  event.preventDefault();
  event.returnValue = "";
});

panel.querySelector("[data-fingal-add]").addEventListener("click", () => {
  studio.opening_cast.push({ name: "", role: "" });
  changed();
  renderCast();
  panel.querySelector(".fingal-cast:last-child input")?.focus();
});

async function persist() {
  if (!form.reportValidity()) throw new Error("Review the marked fields.");
  collectDraft();
  const result = await (await request("", { revision: state.revision, title: form.elements.title.value, studio })).json();
  state.revision = result.revision;
  state.chapter_status = result.chapter_status;
  dramaturg.renderSync();
  state.title = result.title;
  form.elements.title.value = result.title;
  form.elements.story_id.placeholder = result.story_id_hint;
  document.querySelector("#save-project-form").elements.project_title.value = result.title;
  document.querySelector(".project-name").textContent = result.title;
  document.title = result.title + " · Verwrity";
  pending = false;
  window.verwrityMarkProjectChanged?.();
  status.textContent = "Studio setup saved to the recovery draft.";
}

form.addEventListener("submit", event => {
  event.preventDefault();
  void run(persist);
});
window.verwritySaveFingalStudio = async () => {
  if (!pending || toggle.hidden) return true;
  const saved = await run(persist);
  if (!saved && panel.hidden && !busy) display(true);
  return saved;
};

panel.querySelector("[data-fingal-download]").addEventListener("click", () => run(async () => {
  if (pending) await persist();
  const response = await request("/download?revision=" + state.revision);
  const download = document.createElement("a");
  download.href = URL.createObjectURL(await response.blob());
  download.download = response.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] || "story.fingal.zip";
  download.click();
  setTimeout(() => URL.revokeObjectURL(download.href), 1000);
  status.textContent = "Cartridge downloaded.";
}));
panel.querySelector("[data-fingal-directory]").addEventListener("click", () => run(async () => {
  const parent = form.elements.cartridges_folder.value.trim();
  if (pending) await persist();
  const result = await (await request("/directory", { revision: state.revision, parent })).json();
  try { localStorage.setItem(folderKey, parent); } catch (_) { /* Storage may be unavailable. */ }
  status.textContent = "Cartridge exported to " + result.folder;
}));

panel.querySelector("[data-fingal-suggest]").addEventListener("click", () => run(async () => {
  if (state.ai_remote && !await window.verwrityDialog.confirm(
    "Send the opening prose, current scene notes and character wiki summaries to your configured remote model?",
    { title: "Suggest setup with remote AI", acceptLabel: "Send to model" })) return;
  const result = await askModel("Suggesting a setup and opening…", "/suggest",
    { revision: state.revision, remote_consent: state.ai_remote });
  suggestion = result.suggestions;
  const list = panel.querySelector("[data-fingal-suggestion]");
  list.replaceChildren();
  for (const key of fields.filter(key => key in suggestion)) {
    list.append(element("dt", form.elements[key].closest("label").firstChild.textContent),
      element("dd", suggestion[key] || "—"));
  }
  const line = state.handover_blocks.find(block => block.end === suggestion.opening_handover_chars);
  list.append(element("dt", "Hand over after"), element("dd", line?.text || "Opening paragraph"),
    element("dt", "Chapters"), element("dd", suggestion.chapters.map(chapter => chapter.heading).join(" / ")),
    element("dt", "Known acquaintances"), element("dd", suggestion.opening_cast.map(person => person.name + " · " + person.role).join("\n") || "None"));
  review.hidden = false;
  status.textContent = "Review the suggestions before applying them.";
  review.scrollIntoView({ block: "start" });
}));
panel.querySelector("[data-fingal-apply]").addEventListener("click", () => {
  Object.assign(studio, suggestion);
  review.hidden = true;
  fillFields();
  changed();
});
panel.querySelector("[data-fingal-dismiss]").addEventListener("click", () => {
  review.hidden = true;
  status.textContent = pending ? "Studio changes need saving." : "";
});
