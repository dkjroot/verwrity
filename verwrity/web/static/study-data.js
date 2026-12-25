import { desk, ui, project, status, node, btn, field, choice, panel, group, closeSide } from "./study-ui.js";

export const data = {};
export const local = { missing: [] };
let loaded, base, revision = 0, saved = 0, writing, timer;
const retry = desk.querySelector("#study-retry");
const headers = { "X-Verwrity-Project-Id": project };
export async function api(path, payload, signal) {
  const body = payload === undefined ? undefined : JSON.stringify(payload);
  const result = await fetch("/study" + path, {method: body ? "POST" : "GET", signal, body,
    headers: {...headers, "Content-Type":"application/json"}, cache:"no-store"});
  const json = await result.json().catch(() => null);
  if (!result.ok || !json) throw new Error(json?.error || "Study request failed. Check the local server.");
  return json;
}
export function load() {
  return loaded ||= api("").then(result => {
    base = result.base;
    local.missing = result.missing;
    local.free = result.free;
    Object.assign(data, result.data);
    for (const key of ["sources","marks","essays","modules","outcomes","tasks","cards","attempts","sheets","exams","sittings","feedback","sessions"]) {
      data[key] ||= [];
    }
    data.settings ||= {};
  }).catch(error => { loaded = null; throw error; });
}
export function changed() {
  revision++;
  window.verwrityMarkProjectChanged();
  status("Saving draft…");
  clearTimeout(timer);
  timer = setTimeout(flush, 650);
}
async function write() {
  try {
    while (saved !== revision) {
      const version = revision;
      const result = await api("/save", {data, base});
      base = result.base;
      saved = version;
    }
    status("Study draft saved");
    retry.hidden = true;
    return true;
  } catch (e) {
    status("Changes kept here. " + e.message, true);
    retry.hidden = false;
    return false;
  } finally { writing = null; }
}
export function flush() {
  clearTimeout(timer);
  if (saved === revision) return true;
  return writing ||= write();
}
window.verwritySaveStudy = flush;
retry.onclick = flush;
window.addEventListener("verwrity-server-restored", flush);

export function upload(file, progress, signal) {
  return new Promise((resolve, reject) => {
    const req = new XMLHttpRequest();
    req.open("POST", "/study/original");
    req.setRequestHeader("X-Verwrity-Project-Id", project);
    req.responseType = "json";
    req.upload.onprogress = e => { if (e.lengthComputable) progress.value = e.loaded / e.total; };
    req.onload = () => req.status === 200 ? resolve(req.response) :
      reject(new Error(req.response?.error || "Could not import file."));
    req.onerror = () => reject(new Error("Upload failed."));
    req.onabort = () => reject(new Error("Upload cancelled."));
    signal.addEventListener("abort", () => req.abort(), { once:true });
    const form = new FormData();
    form.append("file", file);
    req.send(form);
  });
}

// Reusable review-before-apply form for small records.
export function edit(title, record, fields, apply, extra = []) {
  const form = node("form");
  const draft = {...record};
  for (const [key, text, type] of fields) {
    const update=value=>{draft[key]=value;};
    const label = Array.isArray(type)?choice(text,[["","Choose…"],...type],draft[key]||"",update):field(text,draft[key],type,update);
    if(type==="number"){label.lastChild.min=0;label.lastChild.step="any";if(text.includes("%"))label.lastChild.max=100;}
    if (key === "title") label.lastChild.required = true;
    form.append(label);
  }
  const save = node("button","Apply","primary");
  save.type = "submit";
  form.append(...extra, group(save, btn("Cancel", closeSide)));
  form.onsubmit = event => {
    event.preventDefault();
    if ("title" in draft && !draft.title?.trim()) return;
    Object.assign(record,draft);
    closeSide();
    apply(record);
    changed();
  };
  panel(title, form);
  form.querySelector("input,textarea,select")?.focus();
}
export function byId(entries, key) { return entries.find(entry => entry.id === key); }
export function drop(entries, entry) {
  const index = entries.indexOf(entry);
  if (index >= 0) entries.splice(index, 1);
  changed();
}
export function details(title,...children) {
  const box = node("details");
  box.append(node("summary",title),...children);
  return box;
}
