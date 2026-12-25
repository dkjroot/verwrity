import { appendWikiLinks } from "./wiki-rendering.js";

export const colors = ["#ffe4a0", "#9de1ce", "#ffc1b4", "#b6cfff", "#d8bdf9", "#d4e9a0"];

export function el(tag, style = "", text = "") {
  const node = document.createElement(tag);
  node.className = style;
  node.textContent = text;
  return node;
}

export function button(text, action, label = "", style = "") {
  const node = el("button", style, text);
  node.type = "button";
  node.onclick = action;
  if (label) {
    node.title = label;
    node.setAttribute("aria-label", label);
  }
  return node;
}

export function linked(text, style = "") {
  const host = el("span", "plan-text " + style);
  if (text.includes("[[") || text.includes("[@")) appendWikiLinks(host, text, window.verwrityWiki.pageNames());
  else host.textContent = text;
  return host;
}

export async function ask(label, value = "") {
  const result = await window.verwrityDialog.prompt("Use [[Page title]] to link to the wiki.", {
    title: label, label, value, acceptLabel: "Apply", maxLength: 5000,
  });
  return result?.trim();
}

export function rename(record, label, change) {
  return button("✎", async () => {
    const title = await ask(label, record.title);
    if (title && title !== record.title) change(() => { record.title = title; });
  }, label);
}

export function remove(label, warning, action) {
  return button("×", async () => {
    if (await window.verwrityDialog.confirm(warning, { title: label, acceptLabel: "Remove" })) action();
  }, label, "plan-remove");
}

export function colorButton(item, change) {
  const control = button("", () => change(() => { item.color = (item.color + 1) % colors.length; }),
    "Change colour", "plan-color");
  control.style.setProperty("--paper", colors[item.color]);
  return control;
}

export function newItem(plan, title) {
  return { id: crypto.randomUUID(), title, color: plan.items.length % colors.length, position: null, track: null };
}

export function trackItem(plan, item) {
  item.track = { stage: plan.stages[0].id, done: false, notes: {} };
}
