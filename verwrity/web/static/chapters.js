// A chapter occupies a run of positions. Reordering scenes swaps their places,
// while an explicit move into a chapter changes its size.
const source = document.querySelector("#chapter-data");
const sidebar = document.querySelector("[data-sidebar-chapters]");
const board = sidebar || document.querySelector("[data-storyboard-board], [data-storyboard-grid-form]");
const rowSelector = ".scene-row, [data-story-note], [data-grid-scene]";
const rows = () => [...document.querySelectorAll(rowSelector)];
const title = row => row.querySelector("[data-note-title-input], input[name^='scene_title_']")?.value
  || row.querySelector(".scene, [data-note-title]")?.textContent || "Untitled scene";
const dialog = document.querySelector("#chapter-dialog");
const form = dialog.querySelector("form");
const { action_kind: action, heading, first, last } = form.elements;
const preview = dialog.querySelector("[data-chapter-preview]");
const submit = form.querySelector("[type=submit]");
let chapters = JSON.parse(source.textContent);
let selected, current;
const contains = (chapter, i) => chapter.first <= i && i <= chapter.last;
const byPosition = (a, b) => a.first - b.first;

function hidden(name, value) {
  const input = document.createElement("input");
  input.type = "hidden"; input.name = name; input.value = value;
  board.append(input);
  return input;
}
hidden("expected_project_id", source.dataset.project);
hidden("chapter_base", source.dataset.base);
const payload = hidden("chapters", "");

function render() {
  payload.value = JSON.stringify(chapters);
  const all = rows();
  let chapterIndex = 0;
  if (sidebar) {
    sidebar.querySelectorAll("[name=scene_id]").forEach(input => input.remove());
    document.querySelectorAll(".chapter-heading").forEach(node => node.remove());
  }
  all.forEach((row, i) => {
    if (chapters[chapterIndex]?.last < i) chapterIndex++;
    const chapter = chapters[chapterIndex]?.first <= i ? chapters[chapterIndex] : null;
    const button = row.querySelector("[data-chapter-edit]");
    button.setAttribute("aria-label", `Chapter for ${title(row)}`);
    if (!sidebar) {
      button.textContent = chapter ? chapter.title : "+ Chapter";
      button.title = chapter ? `Edit chapter · ${chapter.title}` : "Choose a chapter";
      button.classList.toggle("in-chapter", !!chapter);
      row.querySelectorAll("[data-grid-move]").forEach(move => {
        const step = Number(move.dataset.gridMove);
        move.disabled = !all[i + step];
        move.setAttribute("aria-label", `Move ${title(row)} ${step < 0 ? "earlier" : "later"}`);
      });
      return;
    }
    hidden("scene_id", row.dataset.sceneId);
    row.querySelector(".scene").dataset.chapter = chapter?.title || "";
    row.classList.toggle("in-chapter", !!chapter);
    row.classList.toggle("chapter-first", chapter?.first === i);
    row.classList.toggle("chapter-last", chapter?.last === i);
    if (chapter?.first !== i) return;
    const label = document.createElement("li");
    label.className = "chapter-heading";
    const edit = document.createElement("button");
    edit.type = "button"; edit.textContent = chapter.title;
    edit.title = "Edit chapter"; edit.onclick = () => openEditor(i);
    label.append(edit); row.before(label);
  });
}

function openEditor(index) {
  selected = index;
  const all = rows();
  if (!all[index] || document.querySelector('.workspace[data-typewriter-mode="true"]')) return;
  current = chapters.find(c => contains(c, index));
  action.replaceChildren();
  if (current) action.add(new Option(`Edit · ${current.title}`, "edit"));
  action.add(new Option("New chapter", "new"));
  chapters.forEach((c, i) => {
    if (c !== current) action.add(new Option(`Move scene to · ${c.title} (${c.first + 1}–${c.last + 1})`, String(i)));
  });
  if (current) {
    action.add(new Option("Take scene out of chapter", "leave"));
    action.add(new Option("Ungroup whole chapter", "ungroup"));
  }
  for (const select of [first, last]) {
    select.replaceChildren(...all.map((row, i) => new Option(`${i + 1} · ${title(row)}`, String(i))));
  }
  resetRange();
  dialog.showModal();
  heading.select();
}

function resetRange() {
  const edit = action.value === "edit";
  heading.value = edit ? current.title : `Chapter ${chapters.length + 1}`;
  first.selectedIndex = edit ? current.first : selected;
  last.selectedIndex = edit ? current.last : selected;
  previewChange();
}

function previewChange() {
  const range = ["new", "edit"].includes(action.value);
  form.querySelector("[data-chapter-range]").hidden = heading.disabled = !range;
  submit.disabled = false;
  submit.textContent = sidebar ? "Save changes" : "Apply to board";
  const name = title(rows()[selected]);
  dialog.querySelector("h2").textContent = `Chapters · ${name}`;
  if (range) {
    const start = first.selectedIndex, end = last.selectedIndex;
    const overlaps = chapters.filter(c => !(c === current && action.value === "edit") && c.first <= end && start <= c.last);
    submit.disabled = !heading.value.trim() || end < start;
    const count = end - start + 1;
    preview.textContent = count < 1 ? "Choose a last scene that follows the first." :
      `${count} scene${count === 1 ? "" : "s"}. ` + (overlaps.length
        ? `These scenes will be taken from ${overlaps.map(c => c.title).join(", ")}. Any empty chapters disappear.`
        : "Moving scenes across the bracket swaps which scenes belong here.");
  } else if (action.value === "ungroup") {
    preview.textContent = "Remove the chapter heading and keep all its scenes in order.";
  } else if (action.value === "leave") {
    preview.textContent = "Move this scene just outside the chapter. An empty chapter disappears.";
  } else {
    preview.textContent = `Move “${name}” to the end of “${chapters[Number(action.value)].title}”.`;
  }
}

// Trimming an existing range can leave runs either side of the new chapter.
function putRange() {
  const next = { title: heading.value.trim(), first: first.selectedIndex, last: last.selectedIndex };
  const kept = [];
  for (const c of chapters) {
    if (action.value === "edit" && c === current) continue;
    if (c.last < next.first || c.first > next.last) kept.push(c);
    else {
      if (c.first < next.first) kept.push({ ...c, last: next.first - 1 });
      if (c.last > next.last) kept.push({ ...c, first: next.last + 1 });
    }
  }
  chapters = [...kept, next].sort(byPosition);
}

function moveScene(destination) {
  const all = rows(), scene = all[selected];
  const target = destination || current;
  // A leading scene already sits outside the shortened chapter.
  const before = !destination && selected === target.first;
  const anchor = all[target.last];
  if (!before && scene !== anchor) anchor.after(scene);
  const insert = before ? selected : target.last + Number(selected > target.last);
  chapters = chapters.map(c => {
    const start = c.first - Number(selected < c.first);
    const end = c.last - Number(selected <= c.last);
    if (c === destination) return { ...c, first: start, last: end + 1 };
    return { ...c, first: start + Number(insert <= start), last: end + Number(insert <= start) };
  }).filter(c => c.last >= c.first);
}

action.onchange = resetRange;
first.onchange = () => { if (last.selectedIndex < first.selectedIndex) last.selectedIndex = first.selectedIndex; };
form.oninput = previewChange;
form.onchange = previewChange;
dialog.querySelectorAll("[data-chapter-cancel]").forEach(button => button.onclick = () => dialog.close());
form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  if (sidebar) {
    submit.disabled = true;
    try {
      if (await window.verwritySaveActiveScene?.() === false || await window.verwrityWiki?.prepareSceneNavigation() === false) return;
    } finally { submit.disabled = false; }
    if (!dialog.open) return;
  }
  if (action.value === "ungroup") chapters = chapters.filter(c => c !== current);
  else if (action.value === "new" || action.value === "edit") putRange();
  else moveScene(action.value === "leave" ? null : chapters[Number(action.value)]);
  render();
  dialog.close();
  if (sidebar) {
    window.verwrityMarkProjectChanged?.();
    window.verwrityAllowUnload?.();
    sidebar.submit();
  } else board.dispatchEvent(new Event("storyboard-moved"));
};

document.querySelector("[data-chapter-active]")?.addEventListener("click", () =>
  openEditor(Math.max(0, rows().findIndex(row => row.classList.contains("selected")))));
document.addEventListener("click", event => {
  const button = event.target.closest("[data-chapter-edit], [data-grid-move]");
  if (!button) return;
  const row = button.closest(rowSelector);
  if (button.dataset.gridMove) {
    if (button.dataset.gridMove === "-1") row.previousElementSibling.before(row);
    else row.nextElementSibling.after(row);
    render();
    button.focus();
  } else openEditor(rows().indexOf(row));
});
board.addEventListener("storyboard-reordered", render);
window.addEventListener("verwrity-scene-metadata-changed", render);
render();
