import { DecorationSet } from "@tiptap/pm/view";
import { annotationPluginKey, sourceOffsetForCaret } from "./annotations";

// Give input and layout priority over both submitting and painting a check.
function idle() {
  return new Promise(resolve => {
    if (window.requestIdleCallback) window.requestIdleCallback(resolve, { timeout: 400 });
    else setTimeout(resolve, 0);
  });
}

export function liveSpelling(editor, sceneId, getText, setAnnotations) {
  const status = document.querySelector("[data-analysis-status]");
  const suggestions = new Map();
  let enabled = false, failed = false, composing = false, typing = false;
  let version = 0, timer, active, queued = false, delay = 220;
  let hoverTimer, lookup, deferredWord = false;
  const notify = () => window.dispatchEvent(new Event("verwrity-spelling-state-change"));
  const available = () => enabled && sceneId && !editor.isDestroyed && editor.isEditable && !composing;
  const current = request => available() && request === version;

  async function check(text, controller, live) {
    const body = new FormData();
    body.set("scene_text", text);
    if (live) body.set("live", "1");
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(`/scene/${sceneId}/spell-check`, {
        method: "POST", body, credentials: "same-origin", signal: controller.signal,
      });
      if (!response.ok) throw new Error("Spell check failed");
      return (await response.json()).annotations;
    } finally {
      clearTimeout(timeout);
    }
  }

  function schedule(wait = delay) {
    if (!enabled) return;
    const request = ++version;
    clearTimeout(timer);
    clearTimeout(hoverTimer);
    queued = deferredWord = false;
    if (!available()) return;
    timer = setTimeout(async () => {
      await idle();
      if (current(request)) refresh();
    }, wait);
  }

  async function refresh() {
    if (!available()) return;
    clearTimeout(timer);
    if (active) {
      queued = active.version !== version;
      return;
    }
    const request = ++version;
    const controller = new AbortController();
    active = { controller, version: request };
    notify();
    const start = performance.now();
    try {
      const items = await check(getText(), controller, true);
      if (!current(request)) return;
      await idle();
      if (!current(request)) return;
      const paint = performance.now();
      const caret = items.length && typing && editor.isFocused && editor.state.selection.empty
        ? sourceOffsetForCaret(editor.state.doc, editor.state.selection.from) : null;
      const visible = items.filter(item => caret === null || caret <= item.start || caret > item.end);
      deferredWord = visible.length !== items.length;
      if (visible.length || annotationPluginKey.getState(editor.state).decorations !== DecorationSet.empty) {
        setAnnotations(visible.map(item => ({
          ...item, id: `spelling-${item.start}`, suggestions: suggestions.get(item.word),
        })));
      }
      failed = false;
      const message = visible.length
        ? `${visible.length} possible spelling error${visible.length === 1 ? "" : "s"}`
        : "No spelling errors found";
      if (status && status.textContent !== message) status.textContent = message;
      // Back off after slow responses or a paint that took a frame. Recover
      // gradually so one expensive scene doesn't slow down future checks.
      const cost = performance.now() - paint;
      delay = Math.min(1200, Math.max(220, delay * 0.75, cost * 20, paint - start));
    } catch (_) {
      if (!current(request)) return;
      failed = true;
      if (status) status.textContent = "Spell check unavailable";
    } finally {
      if (active?.controller === controller) {
        active = null;
        notify();
        if (queued) schedule(0);
      }
    }
  }

  function reset() {
    ++version;
    clearTimeout(timer);
    clearTimeout(hoverTimer);
    active?.controller.abort();
    lookup?.controller.abort();
    active = lookup = null;
    typing = queued = deferredWord = failed = false;
    suggestions.clear();
    window.dispatchEvent(new Event("verwrity-spelling-reset"));
    if (status) status.textContent = "";
    notify();
  }

  function setEnabled(value) {
    if (enabled === value) return;
    enabled = value;
    reset();
    if (enabled) schedule(0);
    else if (!editor.isDestroyed) setAnnotations([]);
  }

  window.addEventListener("verwrity-editor-change", () => schedule());
  window.addEventListener("verwrity-editor-source-changed", () => {
    reset();
    schedule();
  });
  for (const event of ["verwrity-project-words-changed", "verwrity-wiki-page-updated", "verwrity-wiki-words-changed", "verwrity-server-restored"]) {
    window.addEventListener(event, () => {
      if (!enabled) return;
      reset();
      schedule(0);
    });
  }

  const dom = editor.view.dom;
  dom.addEventListener("beforeinput", event => {
    typing = event.inputType === "insertText" || event.inputType.startsWith("delete") || event.isComposing;
  });
  dom.addEventListener("compositionstart", () => { composing = true; schedule(); });
  dom.addEventListener("compositionend", () => { composing = false; schedule(); });
  function finishWord() {
    typing = false;
    if (deferredWord) schedule(0);
  }
  editor.on("blur", finishWord);
  editor.on("selectionUpdate", ({ transaction }) => {
    if (!transaction.docChanged) finishWord();
  });

  // Hover and the context menu share both cached and in-flight lookups.
  // The word is independent of its position. A source or vocabulary reset
  // cancels the lookup and clears the cache.
  async function suggestionsFor(word) {
    clearTimeout(hoverTimer);
    if (!available()) return null;
    if (suggestions.has(word)) return suggestions.get(word);
    if (lookup?.word === word) return lookup.promise;
    lookup?.controller.abort();
    const controller = new AbortController();
    const doc = editor.state.doc;
    const promise = check(word, controller, false).then(async ([item]) => {
      await idle();
      if (lookup?.controller !== controller || !available() || item?.word !== word) return null;
      if (suggestions.size >= 256) suggestions.delete(suggestions.keys().next().value);
      suggestions.set(word, item.suggestions);
      // If writing resumed, let the next live check pick up the cached result.
      if (doc === editor.state.doc) {
        editor.view.dispatch(editor.state.tr.setMeta(annotationPluginKey, { suggestion: item }));
      }
      return item.suggestions;
    }).catch(() => null).finally(() => {
      if (lookup?.controller === controller) lookup = null;
    });
    lookup = { word, controller, promise };
    return promise;
  }

  dom.addEventListener("pointerover", event => {
    clearTimeout(hoverTimer);
    if (!available() || document.querySelector("[data-wiki-selection-menu]:not([hidden])")) return;
    const mark = event.target.closest("[data-verwrity-spelling-word]");
    const word = mark?.dataset.verwritySpellingWord;
    if (!word || suggestions.has(word)) return;
    hoverTimer = setTimeout(() => {
      // A live check can redraw the same word during the hover delay.
      // Edits cancel this timer, but a redraw alone should not cancel it.
      const hovered = dom.querySelector("[data-verwrity-spelling-word]:hover");
      if (hovered?.dataset.verwritySpellingWord === word) suggestionsFor(word);
    }, 120);
  });
  return { setEnabled, refresh, suggestionsFor, get busy() { return Boolean(active); }, get failed() { return failed; } };
}
