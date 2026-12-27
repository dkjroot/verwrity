import { main, ui, node, heading, group, btn, panel, field, go, jumps, project, id, leave } from "./study-ui.js";
import { data, api, local, changed, flush, edit, upload, byId, details } from "./study-data.js";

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
    ["kind","CSL type (book, chapter, article-journal…)"],["editor","Editors (one per line)","area"],["publisher","Publisher"],["journal","Journal or collection"],["volume","Volume"],["issue","Issue"],
    ["pages","Pages"],["doi","DOI"],["isbn","ISBN"],["url","URL"],["accessed","Accessed","date"],["module","Module names"],["reading","Reading status"],["tags","Topics"],["notes","Reading notes","area"],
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
        if (/^(audio|video)\//.test(file.type) && !await window.verwrityDialog.confirm(
          "Keep this recording in the project and portable backups? Check permission first.",{acceptLabel:"Keep recording"})) continue;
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
      if (await flush() && start.isConnected) go("Read");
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
  leave.add(()=>controller.abort());
}
export function sourceMenu(item) {
  const uses = data.marks.filter(m => m.source === item.id);
  const controls = group(btn("Edit details", () => metadata(item)));
  if (ui.scene) controls.append(btn("Cite in scene",()=>ui.cite(item)));
  if (item.hash && !local.missing.includes(item.hash)) controls.append(btn("Download original", () => download(item)));
  controls.append(btn(item.hash ? "Relink file" : "Attach file", () => add(item)),
    btn(item.detached ? "Restore" : "Remove from list", async () => {
      if (!item.detached && !await window.verwrityDialog.confirm(
        uses.length + " saved passages. The original stays available for references and recovery.", {acceptLabel:"Remove from list"})) return;
      item.detached = !item.detached;
      changed();
      go("Read");
    }));
  if(ui.back)controls.prepend(btn("← Back",()=>{const back=ui.back;ui.back=null;return back();}));
  panel(item.title, node("small",[item.author,item.year,item.edition,item.file,item.size && mb(item.size)].filter(Boolean).join(" · ")),
    controls, node("p",item.notes || ""), ...(item.imported?[details("Original metadata",node("pre",JSON.stringify(item.imported,null,2)))]:[]), ...uses.map(mark => btn(mark.quote || mark.locator, () => go("Read", item.id, mark.id), "entry")));
}
export const libraryActions = [];
export function read(key, mark, page, carry) {
  const item = byId(data.sources,key);
  if (item?.hash && !local.missing.includes(item.hash) && ui.reader) return ui.reader(item,mark,page,carry);
  const list = node("div");
  const filter = field("Find by title, author or topic","","search",render);
  const filters = ["module","author","tags","year","reading"].map((key,i) => {
    const input=field(["Module","Author","Topic","Year","Reading status"][i],"","search",()=>render());
    return [key,input];
  });
  let visible=[];
  const removed = details("Removed from list");
  main.append(heading("Sources",btn("+ Add sources",()=>add(),"primary"),
    btn("New reference",()=>metadata({id:id()}))),filter, details("Filter and search inside sources",group(...filters.map(f=>f[1])),
      btn("Search full text",()=>searchLibrary(visible))), list);
  for (const fn of libraryActions) main.append(fn());
  function render(query=filter.lastChild.value) {
    list.replaceChildren();
    const sources = visible = data.sources.filter(s => !s.detached &&
      filters.every(([key,input])=>String(s[key]||"").toLowerCase().includes(input.lastChild.value.toLowerCase())) && [s.title,s.author,s.year,s.tags,s.notes].join(" ").toLowerCase().includes(query.toLowerCase()));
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
export function searchLibrary(sources,initial="") {
  const q=field("Words in these sources",initial,"search"), out=node("div"), progress=node("p");
  const check=details("Check extraction");
  let controller;
  const search=btn("Scan offline",async()=>{
    controller?.abort();
    const job=controller=new AbortController();
    leave.add(()=>job.abort());
    out.replaceChildren();
    while(check.children.length>1)check.lastChild.remove();
    const words=q.lastChild.value.trim();
    for(const s of sources.filter(s=>s.hash)){
      let start=0, review=false;
      do {
        if(!out.isConnected||job.signal.aborted)return;
        progress.textContent=s.title+" · "+(start+1);
        let batch;
        try { batch=await api("/search/"+s.id+"/"+start,{words},job.signal); }
        catch(e){ if(job.signal.aborted)return; throw e; }
        review ||= batch.check;
        for(const [page,label,text] of batch.hits)
          out.append(btn(s.title+" · "+(label||page+1)+"\n"+text,()=>go("Read",s.id,null,page),"entry"));
        start=batch.next;
      } while(start);
      if(review)check.append(btn(s.title,()=>go("Read",s.id),"entry"));
    }
    progress.textContent=out.childElementCount+" matching sections · "+(check.childElementCount-1)+" sources with unreadable or blank pages";
  },"primary");
  panel("Search attached files",q,group(search,btn("Stop",()=>{controller?.abort();progress.textContent="Stopped";})),progress,check,out);
  if(initial)search.click();
}
jumps.push(() => data.sources.map(s => ["Source · " + s.title, () => go("Read",s.id)]));
