// Reuse the live controls, including their save and navigation guards.
// Titles may change while the workspace is open, so rebuild on each visit.
const dialog = document.querySelector("#jump-dialog");
const input = dialog.querySelector("input");
if (navigator.platform.startsWith("Mac")) document.querySelector(".jump-open kbd").textContent = "⌘ K";
const list = dialog.querySelector("[role=listbox]");
const scopes = [...dialog.querySelectorAll("[data-scope]")];
let entries = [];
let matches = [];
let active = -1;

function select(index) {
  list.children[active]?.setAttribute("aria-selected", "false");
  const option = list.children[index];
  active = option ? index : -1;
  if (!option) {
    input.removeAttribute("aria-activedescendant");
    return;
  }
  option.setAttribute("aria-selected", "true");
  input.setAttribute("aria-activedescendant", option.id);
  option.scrollIntoView({ block: "nearest" });
}

function filter() {
  const query = input.value.trim().toLocaleLowerCase();
  const scope = dialog.dataset.scope;
  matches = entries.filter(entry => (scope === "all" || scope === entry.kind)
    && [entry.title, entry.chapter || ""].some(value => value.toLocaleLowerCase().includes(query)));
  list.replaceChildren(...matches.map((entry, index) => {
    const option = document.createElement("div");
    option.id = "jump-option-" + index;
    option.dataset.index = index;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    const label = document.createElement("small");
    label.textContent = entry.label;
    option.append(entry.title, label);
    return option;
  }));
  dialog.querySelector("[role=status]").hidden = matches.length > 0;
  list.scrollTop = 0;
  select(0);
}

function setScope(scope) {
  dialog.dataset.scope = scope;
  for (const button of scopes) button.setAttribute("aria-pressed", String(button.dataset.scope === scope));
  input.placeholder = { all: "Search scenes and wiki pages", scene: "Search scenes", wiki: "Search wiki pages" }[scope];
  filter();
  input.focus();
}

function openJump(scope) {
  entries = [
    ...Array.from(document.querySelectorAll(".scene-row .scene"), (button, index) => ({
      kind: "scene", label: ["Scene " + (index + 1), button.dataset.chapter].filter(Boolean).join(" · "),
      chapter: button.dataset.chapter, title: button.textContent, button,
    })),
    ...Array.from(document.querySelectorAll("[data-wiki-page-list] [data-wiki-page-id]"), button => ({
      kind: "wiki", label: "Wiki", title: button.textContent, button,
    })).sort((a, b) => a.title.localeCompare(b.title)),
  ];
  input.value = "";
  dialog.showModal();
  setScope(scope);
}

async function choose(entry) {
  if (!entry) return;
  dialog.close();
  if (entry.kind === "scene") {
    entry.button.click();
    return;
  }
  const wiki = document.querySelector("#wiki-panel");
  if (wiki.hidden) document.querySelector('[data-panel-toggle="wiki"]').click();
  await window.verwrityWiki.open(entry.button.dataset.wikiPageId);
  if (wiki.querySelector("[data-wiki-page-editor]").hidden) {
    wiki.scrollTop = 0;
    if (matchMedia("(max-width: 800px)").matches) wiki.scrollIntoView();
  }
}

for (const trigger of document.querySelectorAll("[data-jump]")) {
  trigger.addEventListener("click", () => openJump(trigger.dataset.jump));
}
for (const button of scopes) button.addEventListener("click", () => setScope(button.dataset.scope));
dialog.querySelector("[data-jump-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
list.addEventListener("click", event => {
  const option = event.target.closest("[role=option]");
  if (option) choose(matches[option.dataset.index]);
});
input.addEventListener("input", filter);
input.addEventListener("keydown", event => {
  if (event.isComposing || !matches.length) return;
  if (event.key === "Enter") choose(matches[active]);
  else if (event.key === "ArrowDown") select((active + 1) % matches.length);
  else if (event.key === "ArrowUp") select((active + matches.length - 1) % matches.length);
  else return;
  event.preventDefault();
});
document.addEventListener("keydown", event => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k"
      || event.isComposing || event.defaultPrevented || document.querySelector("dialog[open]")
      || document.body.dataset.toolbarHidden === "true") return;
  event.preventDefault();
  openJump("all");
});
