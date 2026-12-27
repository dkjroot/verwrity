// Keep Option available for accents and symbols, and Command for editing.
// The catalogue also loads these modules in Node, without a browser.
export const mac = /^Mac/.test(globalThis.navigator?.platform);
export const previousKey = mac ? "u" : "ArrowUp";
export const branchKey = mac ? "d" : "ArrowDown";

export function shortcut(event, shift=false) {
  return !event.defaultPrevented && !event.isComposing && !event.metaKey &&
    event.shiftKey===shift && !event.getModifierState("AltGraph") &&
    (mac ? event.ctrlKey && !event.altKey : event.altKey && !event.ctrlKey);
}

export function plainKey(event) {
  return !event.defaultPrevented && !event.isComposing && !event.metaKey &&
    !event.ctrlKey && !event.altKey && !event.shiftKey;
}

export function ariaKey(key) {
  return (mac ? "Control+" : "Alt+") + key;
}

// Only call this on fixed interface copy, never on the writer's words.
export function keyHint(text) {
  return mac ? text.replaceAll("Alt+", "Ctrl+") : text;
}

export function setupKeys(gym, opening) {
  if (!mac) return;
  const prev=gym.querySelector("[data-prev]");
  prev.setAttribute("aria-keyshortcuts",ariaKey(previousKey));
  prev.textContent="Ctrl+U";
  prev.title="Previous answer (Ctrl+U)";
  // Ctrl+B is already an alternative on other platforms.
  const bridge=gym.querySelector("[data-bridge]");
  bridge.setAttribute("aria-keyshortcuts",ariaKey("b"));
  bridge.title=bridge.title.replace("Alt+B or ","");

  for (const el of [opening,...gym.querySelectorAll("[aria-keyshortcuts],[data-keys]")]) {
    const keys=el.getAttribute("aria-keyshortcuts");
    if (keys?.includes("Alt+")) el.setAttribute("aria-keyshortcuts",keys.replaceAll("Alt+","Control+"));
    if (el.title) el.title=keyHint(el.title);
    for (const node of el.childNodes) {
      if (node.nodeType===Node.TEXT_NODE) node.data=keyHint(node.data);
    }
  }
}

export function sparkKey(event) {
  return event.key===" " && event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey &&
    !event.defaultPrevented && !event.isComposing;
}
