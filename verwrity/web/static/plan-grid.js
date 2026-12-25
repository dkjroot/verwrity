import { el, button, rename, remove, linked, ask, colors, colorButton, newItem, trackItem } from "./plan-controls.js";

function orderControls(list, record, horizontal, change) {
  return [-1, 1].map(step => {
    const start = list.indexOf(record);
    const other = list[start + step];
    const arrow = horizontal ? (step < 0 ? "←" : "→") : (step < 0 ? "↑" : "↓");
    const control = button(arrow, () => change(() => {
      [list[start], list[start + step]] = [other, record];
    }), "Move " + (horizontal ? "stage " : "row ") + (step < 0 ? "earlier" : "later"));
    control.disabled = !other;
    return control;
  });
}

function stageHeader({ plan, change }, stage, index, rows) {
  const cell = el("th");
  cell.scope = "col";
  const controls = el("div", "plan-actions");
  const del = remove("Remove stage", "Remove this stage and its notes for every item? Items here will move to the nearest stage.", () => change(() => {
    plan.stages.splice(index, 1);
    for (const { track } of rows) {
      delete track.notes[stage.id];
      if (track.stage === stage.id) track.stage = (plan.stages[index] || plan.stages.at(-1)).id;
    }
  }));
  del.disabled = plan.stages.length === 1;
  const count = rows.filter(({ track }) => !track.done && track.stage === stage.id).length;
  controls.append(el("span", "plan-count", count + " here"), ...orderControls(plan.stages, stage, true, change),
    rename(stage, "Rename stage", change), del);
  cell.append(linked(stage.title), controls);
  return cell;
}

function noteText({ change }, item, stage) {
  const { notes } = item.track;
  const host = el("div", "plan-note-body");
  const label = `${item.title} · ${stage.title}`;
  function preview() {
    const text = notes[stage.id];
    host.replaceChildren(text ? linked(text) : el("span", "plan-placeholder", "Write a note…"));
    host.tabIndex = 0;
    host.setAttribute("aria-label", "Edit " + label);
  }
  function edit() {
    const input = el("textarea");
    input.value = notes[stage.id] || "";
    input.rows = 3;
    input.placeholder = "What will this look like? Use [[Page title]] for a wiki link.";
    input.setAttribute("aria-label", label);
    let first = true;
    input.oninput = () => {
      change(() => {
        if (input.value) notes[stage.id] = input.value;
        else delete notes[stage.id];
      }, false, first);
      first = false;
    };
    input.onblur = preview;
    input.onkeydown = event => {
      if (event.key === "Escape" || (event.key === "Enter" && (event.ctrlKey || event.metaKey))) {
        event.preventDefault();
        input.blur();
        host.focus();
      }
    };
    host.tabIndex = -1;
    host.replaceChildren(input);
    input.focus();
  }
  host.onclick = event => { if (!event.target.closest("textarea,button,a")) edit(); };
  host.onkeydown = event => {
    if (event.target === host && event.key === "Enter") { event.preventDefault(); edit(); }
  };
  preview();
  return host;
}

function stepButton({ plan, change }, item, index, move) {
  const next = plan.stages[index + 1];
  return next ? button("Done →", () => move(next), "Complete stage and advance")
    : button("✓ Finish", () => change(() => { item.track.done = true; }), "Finish item");
}

export function renderNow(ui) {
  const { plan, change, show, content, tools, tip } = ui;
  const pending = plan.items.filter(item => item.track && !item.track.done);
  tip.textContent = "One note per unfinished item. Edit it here or open the row to see all its stages.";
  tools.append(el("span", "plan-progress", pending.length + " remaining"));
  const list = el("div", "plan-now");
  if (!pending.length) {
    list.append(button("Go to the grid to add or reopen an item", () => show("grid")));
  }
  for (const item of pending) {
    const index = plan.stages.findIndex(stage => stage.id === item.track.stage);
    const stage = plan.stages[index];
    const paper = el("article", "plan-note current");
    paper.style.setProperty("--paper", colors[item.color]);
    const bar = el("div", "plan-note-actions");
    bar.append(linked(stage.title), stepButton(ui, item, index, next => {
      change(() => { item.track.stage = next.id; });
    }));
    paper.append(bar, linked(item.title), noteText(ui, item, stage),
      button("Open row ↗", () => show("grid", item), "", "plan-cross"));
    list.append(paper);
  }
  content.append(list);
}

function note(ui, item, stage, index, currentIndex) {
  const { plan, change } = ui;
  const { track } = item;
  const current = stage.id === track.stage;
  const passed = track.done || index < currentIndex;
  const cell = el("td");
  const paper = el("div", "plan-note " + (track.done ? "finished" : current ? "current" : passed ? "passed" : "future"));
  paper.style.setProperty("--paper", colors[item.color]);
  const bar = el("div", "plan-note-actions");
  const move = target => {
    change(() => { track.stage = target.id; track.done = false; });
    ui.content.querySelector(`[data-row="${item.id}"] .current`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  if (current && !track.done) {
    const grip = el("span", "plan-grip", "⠿ Now");
    grip.title = "Drag to another stage";
    paper.draggable = true;
    paper.ondragstart = event => {
      if (event.target.closest("textarea,button,a") || paper.querySelector("textarea")) return event.preventDefault();
      event.dataTransfer.setData("text/plain", item.id);
      event.dataTransfer.effectAllowed = "move";
      ui.drag = item;
    };
    paper.ondragend = () => { ui.drag = null; };
    bar.append(grip, stepButton(ui, item, index, move));
  } else {
    bar.append(el("span", "", passed ? "✓ Done" : "Later"),
      button(track.done ? "Reopen" : "Move here", () => move(stage)));
    cell.ondragover = event => {
      if (ui.drag !== item) return;
      event.preventDefault();
      paper.classList.add("target");
    };
    cell.ondragleave = event => { if (!cell.contains(event.relatedTarget)) paper.classList.remove("target"); };
    cell.ondrop = event => {
      event.preventDefault();
      if (ui.drag === item) move(stage);
    };
  }
  paper.append(bar, noteText(ui, item, stage));
  cell.append(paper);
  return cell;
}

function rowHeader({ plan, change, show }, item, rows, placeConcept) {
  const cell = el("th");
  cell.scope = "row";
  const actions = el("div", "plan-actions");
  const order = orderControls(rows, item, false, swap => change(() => {
    const visible = new Set(rows);
    swap();
    let i = 0;
    plan.items = plan.items.map(entry => visible.has(entry) ? rows[i++] : entry);
  }));
  const warning = item.position ? "Remove this row and all its notes? The concept stays on the map." : "Remove this row and all its notes?";
  actions.append(colorButton(item, change), ...order, rename(item, "Rename item", change),
    remove("Remove row", warning, () => change(() => {
      if (item.position) item.track = null;
      else plan.items.splice(plan.items.indexOf(item), 1);
    })));
  const map = button(item.position ? "Show on map ↗" : "+ Map", () => {
    if (!item.position) change(() => placeConcept(plan, item), false);
    show("map", item);
  }, "", "plan-cross");
  cell.append(linked(item.title), actions, map);
  if (item.track.done) cell.append(el("span", "plan-finished", "✓ Finished"));
  return cell;
}

export function renderGrid(ui, placeConcept) {
  const { plan, tools, tip, display, content, change, render, focus } = ui;
  const rows = plan.items.filter(item => item.track);
  const finished = rows.filter(item => item.track.done).length;
  const addRow = async () => {
    const title = await ask("New item");
    if (!title) return;
    const item = newItem(plan, title);
    change(() => {
      trackItem(plan, item);
      plan.items.push(item);
    }, false);
    render(item);
  };
  const addStage = async () => {
    const title = await ask("New stage");
    if (!title) return;
    change(() => plan.stages.push({ title, id: crypto.randomUUID() }));
    const scroll = content.querySelector(".plan-scroll");
    scroll.scrollLeft = scroll.scrollWidth;
  };
  tools.append(el("span", "plan-progress", `${finished} of ${rows.length} finished`),
    button(display.hideDone ? "Show all" : "Hide finished", () => { display.hideDone = !display.hideDone; render(); }),
    button("+ Stage", addStage), button("+ Item", addRow, "", "primary"));
  tip.textContent = "Click any note to write. Drag the coloured note along its row or use Done. Link with [[Page title]].";
  const scroll = el("div", "plan-scroll");
  scroll.dataset.plan = plan.id;
  const table = el("table");
  const head = table.createTHead().insertRow();
  head.append(el("th", "plan-corner", "Item"), ...plan.stages.map((s, i) => stageHeader(ui, s, i, rows)));
  const body = table.createTBody();
  const visible = display.hideDone ? rows.filter(item => !item.track.done) : rows;
  for (const item of visible) {
    const row = body.insertRow();
    row.dataset.row = item.id;
    const current = plan.stages.findIndex(stage => stage.id === item.track.stage);
    row.append(rowHeader(ui, item, visible, placeConcept), ...plan.stages.map((s, i) => note(ui, item, s, i, current)));
  }
  scroll.append(table);
  scroll.append(button(rows.length ? "+ Add another item" : "+ Add your first item", addRow, "", "plan-add-row"));
  content.append(scroll);
  scroll.scrollTo(...(display.scroll || [0, 0]));
  if (focus) {
    scroll.scrollLeft = 0;
    const row = body.querySelector(`[data-row="${focus.id}"]`);
    (row?.querySelector(".current") || row)?.scrollIntoView({ block: "center", inline: "nearest" });
  }
}
