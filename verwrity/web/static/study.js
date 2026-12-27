import { desk, side, ui, pages, project, planning, jump, go, node, btn, status, closeSide, leave } from "./study-ui.js";

import { load } from "./study-data.js";
import { read } from "./study-library.js";
import { reader } from "./study-reader.js";
import { explain } from "./study-tutor.js";
import { evidence, visit, write } from "./study-write.js";
ui.evidence = evidence;
ui.reader = reader;
import "./study-session.js";
import "./study-exam.js";
import "./study-sheets.js";
import "./study-practice.js";
import "./study-calendar.js";
import "./study-submit.js";
import "./study-argument.js";
import "./study-references.js";
import {manuscript, captureScene} from "./study-manuscript.js";
import { appendWikiLinks } from "./wiki-rendering.js";
import { today } from "./study-course.js";
pages.set("Today",today);

pages.set("Read", read);
pages.set("Write", write);
import { revise } from "./study-recall.js";
pages.set("Revise",revise);
pages.set("Manuscript",manuscript);
async function launch(research) {
  ui.research=research;
  ui.explain=research?null:explain;
  captureScene();
  desk.setAttribute("aria-label",research?"Research":"Study");
  desk.showModal();
  try { await load(); } catch (error) { status(error.message, true); return; }
  if (!desk.open) return;
  const nav = desk.querySelector("nav");
  ui.views=research?["Read","Manuscript","Write"]:[...pages.keys()];
  nav.replaceChildren(...ui.views.map(name => btn(name, () => go(name))));
  if (research) {
    nav.append(btn("Planning",planning));
    return go("Read");
  }
  ui.session?.();
  if(ui.resumeExam?.())return;
  let last;
  try { last = sessionStorage.getItem("study-view:" + project); } catch {}
  go(pages.has(last) ? last : "Today");
};
async function exit() {
  if (ui.locked || await window.verwritySaveStudy?.() === false) return;
  await window.verwritySaveHistory?.();
  for (const dispose of leave) dispose();
  leave.clear();
  closeSide();
  desk.close();
}
desk.querySelector("#study-exit").onclick = exit;
window.verwrityDismissStudy = exit;
// Keep links outside the editable value so typing, selection and undo stay native.
const links=node("div","","study-row study-wiki");
function refreshLinks(event){
  const input=event.target;
  if(ui.locked||!input.matches("textarea,input[type=text]"))return;
  links.remove();
  const keys=[...new Set(input.value.match(/\[\[[^\]\n]+\]\]/g))];
  if(!keys.length)return;
  links.replaceChildren();
  appendWikiLinks(links,keys.join(" "),window.verwrityWiki.pageNames());
  (input.closest("label")||input).after(links);
}
desk.addEventListener("focusin",refreshLinks);
desk.addEventListener("input",refreshLinks);
desk.addEventListener("click",async event=>{
  const link=event.target.closest("[data-wiki-page-id], [data-wiki-create-title]");
  if(!link||ui.locked)return;
  const {wikiPageId,wikiCreateTitle}=link.dataset;
  if(wikiCreateTitle&&!await window.verwrityDialog.confirm("Create “"+wikiCreateTitle+"” in the wiki?",{acceptLabel:"Create"}))return;
  if(!await window.verwrityWiki.canNavigate())return;
  await exit();
  if(desk.open)return;
  const wiki=document.querySelector("#wiki-panel");
  if(wiki.hidden)document.querySelector('[data-panel-toggle="wiki"]').click();
  if(wikiPageId)await window.verwrityWiki.open(wikiPageId);
  else {
    const form=wiki.querySelector("[data-wiki-create-form]");
    form.elements.title.value=wikiCreateTitle;
    form.requestSubmit();
  }
  wiki.scrollIntoView({block:"nearest"});
});
export async function showStudy(ref,research=false) {
  if (ui.locked) return;
  if (document.querySelector("#planning").open) {
    if (!await window.verwritySavePlans()) return;
    document.querySelector("#planning").close();
    ui.returnPlanning = true;
  }
  if (!desk.open) await launch(research);
  if (ref && !ui.locked && desk.open) await visit(ref);
}
desk.addEventListener("close", () => {
  if (ui.returnPlanning) { ui.returnPlanning=false; planning(); }
});
desk.querySelector("#study-jump").onclick = jump;
desk.oncancel = event => {
  event.preventDefault();
  if (!side.hidden) closeSide();
  else exit();
};
desk.onkeydown = event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    jump();
  }
};
