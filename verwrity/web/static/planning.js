import { el, button, linked, rename, remove } from "./plan-controls.js";
import { renderGrid, renderNow } from "./plan-grid.js";
import { renderMap, placeConcept } from "./plan-map.js";

const dialog = document.querySelector("#planning");
const source = document.querySelector("#planning-data");
const pick = id => dialog.querySelector("#plan-" + id);
const content = pick("content"), tools = pick("tools"), tip = pick("tip"), select = pick("select");
const undo = [], redo = [];
let plans = JSON.parse(source.textContent);
let active = plans[0]?.id, view = "grid";
let base = source.dataset.base, revision = 0, written = 0, timer, saving;
const display = { hideDone: false, camera: null, connecting: null };
const selectionKey = "verwrity-planning:" + source.dataset.project;
try {
  const saved = JSON.parse(sessionStorage.getItem(selectionKey));
  if (plans.some(plan => plan.id === saved?.active)) {
    active = saved.active;
    view = ["now", "map"].includes(saved.view) ? saved.view : "grid";
  }
} catch (_) { /* The project itself is held in the draft. */ }

window.addEventListener("verwrity-plans-renamed", ({ detail }) => {
  if (written !== revision || base !== detail.before) return;
  plans = detail.plans;
  base = detail.base;
  // Older snapshots would resurrect the superseded wiki title.
  undo.length = redo.length = 0;
  if (dialog.open) render();
});

function markChanged() {
  revision++;
  window.verwrityMarkProjectChanged();
  pick("status").textContent = "Saving draft…";
  clearTimeout(timer);
  timer = setTimeout(flush, 550);
  pick("undo").disabled = !undo.length;
  pick("redo").disabled = !redo.length;
}

// One writer, including when Save, a wiki link or Close interrupts a draft write.
async function writeDrafts() {
  try {
    while (written !== revision) {
      const version = revision;
      const response = await fetch(source.dataset.url, {
        method: "POST", body: JSON.stringify({ plans, base }),
        headers: { "Content-Type": "application/json", "X-Verwrity-Project-Id": source.dataset.project },
      });
      const result = await response.json();
      if (!response.ok || !result.base) throw new Error(result.error || "Draft save failed.");
      base = result.base;
      written = version;
    }
    pick("status").textContent = "Draft saved";
    pick("retry").hidden = true;
    return true;
  } catch (error) {
    pick("status").textContent = "Edits kept here. " + error.message;
    pick("retry").hidden = false;
    return false;
  } finally {
    saving = null;
  }
}

function flush() {
  clearTimeout(timer);
  if (written === revision) return true;
  return saving ||= writeDrafts();
}
window.verwritySavePlans = flush;
pick("retry").onclick = flush;
window.addEventListener("verwrity-server-restored", flush);

const snapshot = () => JSON.stringify({ plans, active, view });
function change(edit, redraw = true, checkpoint = true) {
  if (checkpoint) {
    undo.push(snapshot());
    if (undo.length > 50) undo.shift();
    redo.length = 0;
  }
  edit();
  markChanged();
  if (redraw) render();
}

function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  ({ plans, active, view } = JSON.parse(from.pop()));
  resetView();
  markChanged();
  render();
}

function resetView() {
  display.connecting = display.camera = null;
  display.hideDone = false;
  display.scroll = [0, 0];
}

function show(next, focus) {
  view = next;
  display.connecting = null;
  if (focus && view === "grid") display.hideDone = false;
  render(focus);
}

function newPlan() {
  active = null;
  resetView();
  render();
}

function start() {
  const welcome = el("section", "plan-start");
  welcome.append(el("h3", "", "What are you planning?"),
    el("p", "", "Choose some stages to start with. You can change them all later."));
  const choices = el("div", "plan-choices");
  for (const [name, titles, mode] of [
    ["Study plan", ["Explore", "Practise", "Recall", "Review"], "grid"],
    ["Novel plan", ["Idea", "Outline", "Draft", "Revise"], "grid"],
    ["Free form", ["To do", "Doing", "Check"], "grid"],
    ["Mind map", ["To do", "Doing", "Check"], "map"],
  ]) {
    const choice = button("", () => change(() => {
      const stages = titles.map(title => ({ id: crypto.randomUUID(), title }));
      active = crypto.randomUUID();
      plans.push({ id: active, title: name, stages, items: [], links: [] });
      view = mode;
      resetView();
    }));
    choice.append(el("strong", "", name), el("span", "",
      mode === "grid" ? titles.join("  →  ") : "Start with connected concepts"));
    choices.append(choice);
  }
  welcome.append(choices);
  content.append(welcome);
  tip.textContent = "Each plan has its own grid and mind map.";
}

function render(focus) {
  const plan = plans.find(p => p.id === active);
  const scroll = content.querySelector(".plan-scroll");
  if (scroll && scroll.dataset.plan === active && !focus) display.scroll = [scroll.scrollLeft, scroll.scrollTop];
  content.replaceChildren();
  tools.replaceChildren();
  select.replaceChildren(...plans.map(p => new Option(p.title, p.id)));
  if (!plan) select.add(new Option("Choose plan", ""));
  select.value = active || "";
  select.hidden = !plans.length;
  pick("new").hidden = !plan;
  pick("undo").disabled = !undo.length;
  pick("redo").disabled = !redo.length;
  if (!plan) return start();
  try { sessionStorage.setItem(selectionKey, JSON.stringify({ active, view })); } catch (_) {}

  const tabs = el("div", "plan-tabs");
  for (const [mode, name] of [["grid", "Planning grid"], ["now", "Now"], ["map", "Mind map"]]) {
    const tab = button(name, () => show(mode));
    tab.setAttribute("aria-pressed", view === mode);
    tabs.append(tab);
  }
  const heading = el("div", "plan-heading");
  heading.append(linked(plan.title), rename(plan, "Rename plan", change),
    remove("Delete plan", "Remove this whole grid and its mind map?", () => change(() => {
      plans.splice(plans.indexOf(plan), 1);
      active = plans[0]?.id;
      resetView();
    })));
  tools.append(tabs, heading, el("div", "plan-gap"));
  const ui = { plan, tools, content, tip, display, focus, change, show, render };
  if (view === "grid") renderGrid(ui, placeConcept);
  else if (view === "now") renderNow(ui);
  else renderMap(ui);
}

select.onchange = () => { active = select.value; resetView(); render(); };
pick("new").onclick = newPlan;
pick("undo").onclick = () => restore(undo, redo);
pick("redo").onclick = () => restore(redo, undo);
// Study keeps its annotations by item ID. Planning owns the items, order and links.
window.verwrityBoards = {
  list: () => structuredClone(plans),
  edit(id, title, fn) {
    const current = plans.find(p => p.id === id);
    const next = current ? structuredClone(current) : {id,title,items:[],links:[],
      stages:["To do","Doing","Review"].map(title=>({id:crypto.randomUUID(),title}))};
    fn(next);
    change(()=>{
      if (current) plans[plans.indexOf(current)]=next;
      else plans.push(next);
    },false);
    return next;
  },
  open(id, mode="map", after) {
    active=id;
    view=mode;
    resetView();
    if(after)dialog.addEventListener("close",after,{once:true});
    document.querySelector("[data-planning-open]").click();
  },
};
window.verwrityPlanFromSteps = (title, steps) => {
  const items = steps.map((text,i) => ({id:crypto.randomUUID(),title:text,color:i%6,track:null,
    position:[(i%3)*410,Math.floor(i/3)*220]}));
  const links = items.slice(1).map((item,i)=>({source:items[i].id,target:item.id,label:""}));
  change(()=>{
    active=crypto.randomUUID();
    plans.push({id:active,title,stages:["To do","Doing","Review"].map(title=>({id:crypto.randomUUID(),title})),items,links});
    resetView();
    view="map";
  },false);
  document.querySelector("[data-planning-open]").click();
};
document.querySelector("[data-planning-open]").onclick = () => {
  dialog.showModal();
  render();
};

async function closePlan() {
  if (await flush()) dialog.close();
}
pick("close").onclick = closePlan;
dialog.oncancel = event => {
  event.preventDefault();
  if (display.connecting) show("map");
  else closePlan();
};
dialog.addEventListener("click", async event => {
  const link = event.target.closest("[data-wiki-page-id], [data-wiki-create-title]");
  if (!link) return;
  const { wikiPageId, wikiCreateTitle } = link.dataset;
  if (wikiCreateTitle && !await window.verwrityDialog.confirm(
    `Create a wiki page called “${wikiCreateTitle}”?`, { title: "New wiki page", acceptLabel: "Create page" })) return;
  if (!await flush()) return;
  if(document.querySelector("#study")?.open){
    await window.verwrityDismissStudy?.();
    if(document.querySelector("#study").open)return;
  }
  const wiki = document.querySelector("#wiki-panel");
  if (wiki.hidden) document.querySelector('[data-panel-toggle="wiki"]').click();
  if (wikiPageId) {
    await window.verwrityWiki.open(wikiPageId);
    if (!wiki.querySelector("[data-wiki-page-editor]").hidden) return;
    dialog.close();
    wiki.scrollTop = 0;
    if (matchMedia("(max-width: 800px)").matches) wiki.scrollIntoView();
  } else if (wikiCreateTitle && await window.verwrityWiki.canNavigate()) {
    const form = wiki.querySelector("[data-wiki-create-form]");
    form.elements.title.value = wikiCreateTitle;
    dialog.close();
    form.requestSubmit();
  }
});
