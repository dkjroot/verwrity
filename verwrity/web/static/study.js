import { desk, main, side, ui, pages, project, planning, jump, go, node, btn, heading, closeSide, leave } from "./study-ui.js";

import { load } from "./study-data.js";
import { read } from "./study-library.js";
import { reader } from "./study-reader.js";
import { explain } from "./study-tutor.js";
ui.explain = explain;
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
import { status } from "./study-ui.js";
const launcher = document.querySelector("[data-study-open]");
function enable(on) {
  launcher.hidden = !on;
  document.querySelector("[data-planning-open]").hidden = on;
}
enable(desk.dataset.enabled === "1");
window.addEventListener("verwrity-project-features-changed", event => enable(!!event.detail.study_mode));
import { today } from "./study-course.js";
pages.set("Today",today);

pages.set("Read", read);
pages.set("Write", write);
import { revise } from "./study-recall.js";
pages.set("Revise",revise);
launcher.onclick = async () => {
  desk.showModal();
  try { await load(); } catch (error) { status(error.message, true); return; }
  if (!desk.open) return;
  const nav = desk.querySelector("nav");
  nav.replaceChildren(...[...pages.keys()].map(name => btn(name, () => go(name))));
  ui.session?.();
  if(ui.resumeExam?.())return;
  let last;
  try { last = sessionStorage.getItem("study-view:" + project); } catch {}
  go(pages.has(last) ? last : "Today");
};
async function exit() {
  if (ui.locked || await window.verwritySaveStudy?.() === false) return;
  for (const dispose of leave) dispose();
  leave.clear();
  closeSide();
  desk.close();
}
desk.querySelector("#study-exit").onclick = exit;
window.addEventListener("verwrity-study-reference", async event => {
  if (launcher.hidden || ui.locked) return;
  if (document.querySelector("#planning").open) {
    if (!await window.verwritySavePlans()) return;
    document.querySelector("#planning").close();
    ui.returnPlanning = true;
  }
  if (!desk.open) await launcher.onclick();
  await visit(event.detail);
});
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
