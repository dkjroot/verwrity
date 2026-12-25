import { main, ui, node, heading, group, btn, panel, field, go, jumps, project, id } from "./study-ui.js";
import { data, local, changed, flush, edit, upload, byId, details } from "./study-data.js";

const mb = bytes => (bytes / 1048576).toFixed(1) + " MiB";
export const sourceURL = item => "/study/original/" + item.id + "?project=" + project;
export function download(item) {
  const a = node("a");
  a.href = sourceURL(item);
  a.download = item.file;
  a.click();
}
export function metadata(item) {
  const fresh = !data.sources.includes(item);
  edit(fresh ? "New reference" : "Source details", item, [
    ["title","Title"],["author","Authors (one per line)","area"],["year","Year"],["edition","Edition"],
    ["publisher","Publisher"],["journal","Journal or collection"],["volume","Volume"],["issue","Issue"],
    ["pages","Pages"],["doi","DOI"],["isbn","ISBN"],["url","URL"],["tags","Topics"],["notes","Reading notes","area"],
  ], () => {
    if (fresh) data.sources.push(item);
    go("Read");
  });
}
function add(target) {
  const chooser = node("input");
  chooser.type = "file";
  chooser.multiple = !target;
  const controller = new AbortController();
  const progress = node("progress");
  const info = node("p");
  const start = btn("Keep a copy", async () => {
    start.disabled = true;
    chooser.disabled = true;
    try {
      for (const file of chooser.files) {
        if (controller.signal.aborted) break;
        info.textContent = "Importing " + file.name;
        const result = await upload(file, progress, controller.signal);
        if (target?.hash && target.hash !== result.hash) throw new Error("Different edition. Add separately to preserve the original citations.");
        const existing = data.sources.find(s => s.hash === result.hash);
        if (target) Object.assign(target, {...result, ...target});
        else if (!existing) data.sources.push(result);
        else existing.detached = false;
        local.missing = local.missing.filter(key => key !== result.hash);
        changed();
      }
      if (await flush()) go("Read");
    } finally { start.disabled = false; chooser.disabled = false; }
  }, "primary");
  start.disabled = true;
  chooser.onchange = () => {
    info.textContent = mb([...chooser.files].reduce((sum,file) => sum + file.size,0)) +
      " selected · " + mb(local.free) + " free when opened";
    start.disabled = !chooser.files.length;
  };
  panel(target ? "Relink original" : "Add sources", chooser, info, progress,
    group(start, btn("Cancel", () => { controller.abort(); go("Read"); })));
}
export function sourceMenu(item) {
  const uses = data.marks.filter(m => m.source === item.id);
  const controls = group(btn("Edit details", () => metadata(item)));
  if (item.hash && !local.missing.includes(item.hash)) controls.append(btn("Download original", () => download(item)));
  controls.append(btn(item.hash ? "Relink file" : "Attach file", () => add(item)),
    btn(item.detached ? "Restore" : "Remove from list", async () => {
      if (!item.detached && !await window.verwrityDialog.confirm(
        uses.length + " saved passages. The original stays available for references and recovery.", {acceptLabel:"Remove from list"})) return;
      item.detached = !item.detached;
      changed();
      go("Read");
    }));
  panel(item.title, node("small",[item.author,item.year,item.edition,item.file,item.size && mb(item.size)].filter(Boolean).join(" · ")),
    controls, node("p",item.notes || ""), ...uses.map(mark => btn(mark.quote || mark.locator, () => go("Read", item.id, mark.id), "entry")));
}
export const libraryActions = [];
export function read(key, mark) {
  const item = byId(data.sources,key);
  if (item?.hash && !local.missing.includes(item.hash) && ui.reader) return ui.reader(item,mark);
  const list = node("div");
  const filter = field("Find by title, author or topic","","search",render);
  const removed = details("Removed from list");
  main.append(heading("Sources",btn("+ Add sources",()=>add(),"primary"),
    btn("New reference",()=>metadata({id:id()}))),filter, list);
  for (const fn of libraryActions) main.append(fn());
  function render(query="") {
    list.replaceChildren();
    const sources = data.sources.filter(s => !s.detached && [s.title,s.author,s.year,s.tags,s.notes].join(" ").toLowerCase().includes(query.toLowerCase()));
    if (!sources.length) list.append(node("p","No matching readings. Add a paper or enter a reference."));
    for (const s of sources) {
      const missing = local.missing.includes(s.hash);
      const title = [s.title,[s.author,s.year,missing?"Missing file":s.hash?mb(s.size):"Reference only"].filter(Boolean).join(" · ")].join("\n");
      list.append(btn(title, () => s.hash && !missing && ui.reader ? go("Read",s.id) : sourceMenu(s),"entry"));
    }
  }
  render();
  for (const s of data.sources.filter(s => s.detached)) removed.append(btn(s.title,()=>sourceMenu(s),"entry"));
  if (removed.childElementCount > 1) main.append(removed);
  if (item) sourceMenu(item);
}
jumps.push(() => data.sources.map(s => ["Source · " + s.title, () => go("Read",s.id)]));
