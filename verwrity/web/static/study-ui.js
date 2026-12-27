// Shared workspace controls. All user and provider text goes through textContent.
export const desk = document.querySelector("#study");
export const main = desk.querySelector("main"), side = desk.querySelector("aside");
export const project = desk.dataset.project;
export const pages = new Map(), jumps = [], leave = new Set();
export const ui = { page: "Today", locked: false, epoch: 0 };
export const id = () => crypto.randomUUID();

export function node(tag, text = "", cls = "") {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  return n;
}
export function group(...children) {
  const box = node("div", "", "study-row");
  box.append(...children);
  return box;
}
export function status(text, error = false) {
  const out = desk.querySelector("#study-status");
  out.textContent = text;
  out.classList.toggle("error", error);
}
export async function run(action) {
  try { return await action(); }
  catch (e) { status(e.message || "Could not complete the action.", true); }
}
export function btn(text, action, cls = "") {
  const b = node("button", text, cls);
  b.type = "button";
  b.onclick = () => run(action);
  return b;
}
export function field(title, value = "", type = "text", edit) {
  const label = node("label", title);
  const input = node(type === "area" ? "textarea" : "input");
  if (type !== "area") input.type = type;
  input.value = value ?? "";
  if (edit) input.oninput = () => edit(input.value);
  label.append(input);
  return label;
}
export function choice(title, values, value, edit) {
  const label = node("label", title);
  const select = node("select");
  select.setAttribute("aria-label",title);
  for (const item of values) {
    const [key, text] = Array.isArray(item) ? item : [item, item];
    select.add(new Option(text, key));
  }
  select.value = value;
  select.onchange = () => run(() => edit(select.value));
  label.append(select);
  return label;
}
export function heading(title, ...actions) {
  return group(node("h2", title), ...actions);
}
export function closeSide() {
  side.hidden = true;
  side.replaceChildren();
  main.tabIndex=-1;
  (main.contains(ui.returnFocus)?ui.returnFocus:main).focus({ preventScroll: true });
  ui.returnFocus = null;
}
export function panel(title, ...children) {
  if (side.hidden) ui.returnFocus = document.activeElement;
  const close = btn("Close ×", closeSide);
  side.replaceChildren(heading(title, close), ...children);
  side.hidden = false;
  side.scrollTop = 0;
  close.focus({ preventScroll: true });
}
export function go(name, ...args) {
  if (ui.locked || !pages.has(name)) return;
  for (const dispose of leave) dispose();
  leave.clear();
  closeSide();
  if(name!=="Read"||!args[0])ui.back=null;
  ui.page = name;
  ui.epoch++;
  main.replaceChildren();
  main.focus({preventScroll:true});
  main.scrollTop = 0;
  desk.querySelectorAll("nav button").forEach(b => b.setAttribute("aria-pressed", b.textContent === name));
  if (!ui.research) try { sessionStorage.setItem("study-view:" + project, name); } catch {}
  return run(() => pages.get(name)(...args));
}
export const planning = () => document.querySelector("[data-planning-open]").click();

export function jump() {
  if (ui.locked) return;
  const entries = ui.views.map(name => [name, () => go(name)]);
  entries.push(["Planning · grid and mind map", planning]);
  if (!ui.research) entries.push(...jumps.flatMap(fn => fn()));
  const results = node("div");
  const search = field("Find a topic or action", "", "search", show);
  function show(query) {
    const hits = entries.filter(([name]) => name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
    results.replaceChildren(...hits.slice(0, 60).map(([name, action]) => btn(name, () => {
      closeSide();
      return action();
    }, "entry")));
    if (!hits.length) results.append("No matches");
    if (hits.length > 60) results.append("Type more to narrow the list.");
  }
  panel("Jump to", search, results);
  show("");
  search.lastChild.focus();
  search.onkeydown = event => { if (event.key === "Enter") results.firstElementChild?.click(); };
}
