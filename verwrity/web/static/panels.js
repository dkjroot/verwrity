"use strict";

const workspace = document.querySelector("[data-workspace]");
if (workspace) {
  const panelNames = ["storyboard", "wiki"];
  const panels = {
    storyboard: workspace.querySelector(".storyboard"),
    wiki: workspace.querySelector(".wiki"),
  };
  const splitters = Object.fromEntries(panelNames.map((name) => [
    name, workspace.querySelector(`[data-column-resizer="${name}"]`),
  ]));
  const toggles = document.querySelectorAll("[data-layout-toggle]");
  const focusButton = document.querySelector("[data-focus-toggle]");
  const layoutMenu = document.querySelector(".layout-menu");
  const actions = workspace.querySelector(".writing-actions");
  const enterButton = actions.querySelector("[data-enter-focus]");
  const exitButton = actions.querySelector("[data-exit-focus]");
  const writingModeIndicator = document.querySelector("[data-writing-mode-indicator]");
  const writingModeLabel = writingModeIndicator?.querySelector("[data-writing-mode-label]");
  const caretMovementToggle = document.querySelector("[data-caret-movement-toggle]");
  const storageKey = "verwrity-workspace-layout-v1";
  const minima = { storyboard: 120, wiki: 220 };
  const dividerWidth = 8;
  const manuscriptMinimum = 360;
  const defaults = (visible) => ({
    toolbar: visible, manuscript: visible, storyboard: visible, wiki: visible, tools: visible,
  });
  const defaultLayouts = () => ({ normal: defaults(true), focus: defaults(false) });
  let layouts = defaultLayouts();
  let widths = { normal: {}, focus: {} };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch (_) { /* Optional preference. */ }
  const wasTypewriter = saved.focusMode === "typewriter" || saved.typewriterMode === true;
  let focusMode = saved.focusMode === "focus" || wasTypewriter ? "focus" : "normal";
  let caretLocked = saved.caretLocked ?? (wasTypewriter || saved.preferredFocus === "typewriter");

  for (const [mode, layout] of Object.entries(layouts)) {
    for (const name of panelNames) {
      const width = saved.widths?.[mode]?.[name] ?? saved[name + "Width"];
      if (Number.isFinite(width)) widths[mode][name] = width;
    }
    if (saved.layouts) {
      for (const key of Object.keys(layout)) {
        const value = saved.layouts[mode]?.[key];
        if (typeof value === "boolean") layout[key] = value;
      }
    } else {
      // Older layouts stored *hidden* flags. Keep per-mode sidebars, but retire
      // the shared hidden bars and maximisation flag that leaked across modes.
      const previous = mode === "focus" && caretLocked ? "typewriter" : mode;
      const legacy = saved[previous + "Panels"] || (mode === focusMode ? saved : {});
      for (const name of panelNames) {
        if (typeof legacy[name] === "boolean") layout[name] = !legacy[name];
      }
    }
  }

  function persist() {
    const state = {
      layouts, widths, focusMode, caretLocked,
      typewriterMode: focusMode === "focus" && caretLocked, // Also read by the storyboard page.
    };
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (_) { /* Optional preference. */ }
  }

  let positionEpoch = 0;
  function retainPosition() {
    const viewport = document.querySelector("[data-editor-viewport]");
    if (!viewport) return;
    const token = ++positionEpoch, top = viewport.scrollTop, left = viewport.scrollLeft;
    const savedView = window.verwrityEditor?.captureViewPosition();
    const bounds = viewport.getBoundingClientRect();
    const paragraph = [...viewport.querySelectorAll(".tiptap p")].find(p => p.getBoundingClientRect().bottom > bounds.top);
    const offset = paragraph ? paragraph.getBoundingClientRect().top - bounds.top : null;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (token !== positionEpoch) return;
      if (savedView) { window.verwrityEditor.restoreViewPosition(savedView); return; }
      viewport.scrollTop = paragraph?.isConnected ? viewport.scrollTop + paragraph.getBoundingClientRect().top - viewport.getBoundingClientRect().top - offset : top;
      viewport.scrollLeft = left;
    }));
  }
  function syncControls() {
    retainPosition();
    const layout = layouts[focusMode];
    const active = focusMode === "focus";
    const typewriterMode = active && caretLocked;
    document.body.dataset.toolbarHidden = String(!layout.toolbar);
    document.body.dataset.manuscriptControlsHidden = String(!layout.manuscript);
    workspace.dataset.toolsHidden = String(!layout.tools);
    workspace.dataset.typewriterMode = String(typewriterMode);
    workspace.dataset.focusMode = focusMode;
    for (const name of panelNames) {
      panels[name].hidden = !layout[name];
      workspace.dataset[name + "Hidden"] = String(!layout[name]);
    }
    writingModeIndicator.hidden = !active;
    writingModeIndicator.dataset.mode = typewriterMode ? "typewriter" : focusMode;
    writingModeLabel.textContent = typewriterMode ? "Typewriter mode" : active ? "Focus mode" : "";
    caretMovementToggle.hidden = !active;
    caretMovementToggle.setAttribute("aria-pressed", String(typewriterMode));
    caretMovementToggle.title = typewriterMode ? "Unlock caret to move and edit" : "Lock caret for typewriter drafting";
    focusButton.title = active ? "Exit focus" : "Enter focus";
    focusButton.setAttribute("aria-label", focusButton.title);
    focusButton.setAttribute("aria-pressed", String(active));
    actions.hidden = !active && layout.toolbar;
    enterButton.hidden = active;
    exitButton.hidden = !active;
    actions.querySelector("[data-save-project]").hidden = layout.toolbar;
    for (const button of toggles) {
      const visible = layout[button.dataset.layoutToggle];
      const label = button.getAttribute("aria-label") || button.textContent.trim();
      button.title = (visible ? "Hide " : "Show ") + label;
      button.setAttribute("aria-pressed", String(visible));
    }

    for (const name of panelNames) {
      const hidden = panels[name].hidden;
      splitters[name].hidden = hidden || window.matchMedia("(max-width: 800px)").matches;
      const other = name === "storyboard" ? "wiki" : "storyboard";
      const otherWidth = panels[other].hidden ? 0 : panels[other].getBoundingClientRect().width;
      const maximum = Math.max(minima[name], workspace.clientWidth - manuscriptMinimum - dividerWidth * 2 - otherWidth);
      splitters[name].setAttribute("aria-valuemin", String(minima[name]));
      splitters[name].setAttribute("aria-valuemax", String(Math.round(maximum)));
      splitters[name].setAttribute("aria-valuenow", String(Math.round(panels[name].getBoundingClientRect().width)));
    }
  }

  function setWidth(name, width) {
    const other = name === "storyboard" ? "wiki" : "storyboard";
    const otherWidth = panels[other].hidden ? 0 : panels[other].getBoundingClientRect().width;
    const maximum = Math.max(minima[name], workspace.clientWidth - manuscriptMinimum - dividerWidth * 2 - otherWidth);
    const value = Math.max(minima[name], Math.min(maximum, width));
    workspace.style.setProperty(`--${name}-width`, `${value}px`);
    splitters[name].setAttribute("aria-valuemin", String(minima[name]));
    splitters[name].setAttribute("aria-valuemax", String(Math.round(maximum)));
    splitters[name].setAttribute("aria-valuenow", String(Math.round(value)));
  }

  function applyWidths() {
    for (const name of panelNames) workspace.style.removeProperty(`--${name}-width`);
    if (window.matchMedia("(max-width: 800px)").matches) return;
    for (const name of panelNames) {
      const width = widths[focusMode][name];
      if (Number.isFinite(width)) setWidth(name, width);
    }
  }

  function changeWritingMode() {
    syncControls();
    persist();
    window.verwrityEditor?.setTypewriterMode(focusMode === "focus" && caretLocked);
  }

  function toggleFocus() {
    focusMode = focusMode === "normal" ? "focus" : "normal";
    changeWritingMode();
    applyWidths();
    if (focusMode === "normal" && layouts.normal.toolbar) focusButton.focus();
    else if (focusMode === "normal") enterButton.focus();
  }

  focusButton.addEventListener("click", toggleFocus);
  enterButton.addEventListener("click", toggleFocus);
  exitButton.addEventListener("click", toggleFocus);
  caretMovementToggle.addEventListener("click", () => {
    caretLocked = !caretLocked;
    changeWritingMode();
  });

  for (const button of toggles) {
    button.addEventListener("click", () => {
      const key = button.dataset.layoutToggle;
      const layout = layouts[focusMode];
      layout[key] = !layout[key];
      layoutMenu.open = false;
      syncControls();
      if (panelNames.includes(key)) applyWidths();
      persist();
      if (!layout.toolbar && key === "toolbar") actions.querySelector('[data-layout-toggle="toolbar"]').focus();
      else if (layoutMenu.contains(button) || actions.hidden && actions.contains(button)) layoutMenu.querySelector("summary").focus();
    });
  }

  document.querySelector("[data-restore-default-layout]").addEventListener("click", () => {
    layouts = defaultLayouts();
    widths = { normal: {}, focus: {} };
    focusMode = "normal";
    caretLocked = false;
    for (const name of panelNames) workspace.style.removeProperty(`--${name}-width`);
    layoutMenu.open = false;
    syncControls();
    try { localStorage.removeItem(storageKey); } catch (_) { /* Live layout still resets without storage. */ }
    window.verwrityEditor?.setTypewriterMode(false);
    layoutMenu.querySelector("summary").focus();
  });

  for (const name of panelNames) {
    const splitter = splitters[name];
    function saveWidth() {
      widths[focusMode][name] = panels[name].getBoundingClientRect().width;
      persist();
    }
    splitter.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const startX = event.clientX;
      const startWidth = panels[name].getBoundingClientRect().width;
      splitter.setPointerCapture(event.pointerId);
      const move = (pointerEvent) => {
        const delta = pointerEvent.clientX - startX;
        setWidth(name, startWidth + (name === "storyboard" ? delta : -delta));
      };
      const finish = () => {
        splitter.removeEventListener("pointermove", move);
        splitter.removeEventListener("pointerup", finish);
        splitter.removeEventListener("pointercancel", finish);
        saveWidth();
      };
      splitter.addEventListener("pointermove", move);
      splitter.addEventListener("pointerup", finish);
      splitter.addEventListener("pointercancel", finish);
    });
    splitter.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const sign = name === "storyboard" ? 1 : -1;
      setWidth(name, panels[name].getBoundingClientRect().width + direction * sign * 16);
      saveWidth();
    });
  }

  syncControls();
  applyWidths();
  // Keep the active title in view after a long-distance jump without moving
  // the stacked mobile page away from the editor.
  if (window.matchMedia("(min-width: 801px)").matches) {
    panels.storyboard.querySelector(".scene-row.selected")?.scrollIntoView({ block: "nearest" });
  }
  window.addEventListener("resize", () => {
    applyWidths();
    syncControls();
  });
}
