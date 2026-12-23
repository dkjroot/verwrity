const button = document.querySelector("[data-script-open]");
const dialog = document.querySelector("[data-script-dialog]");
const project = document.querySelector("[data-workspace]")?.dataset.projectId;
const scene = document.querySelector("[data-rich-editor]")?.dataset.sceneId;
const key = `verwrity:script:${project}:${scene}`;
let current;

function render() {
  button.setAttribute("aria-pressed", String(Boolean(current?.enabled)));
  button.textContent = current?.enabled ? "Script on" : "Script";
  button.title = current?.enabled ? "Edit the cast or turn off script dictation" : "Script dictation for this scene";
}

export function setupScriptDictation(isLoopback) {
  if (!button || !dialog || !project || !scene) return;
  const field = dialog.querySelector("#script-names");
  const save = dialog.querySelector("[data-script-save]");
  const off = dialog.querySelector("[data-script-off]");
  const consent = dialog.querySelector("[data-script-consent]");
  const error = dialog.querySelector("[data-script-error]");
  let remote = "";
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved?.names) && saved.names.every(name => typeof name === "string")) current = saved;
  } catch (_) { /* Script dictation also works without browser storage. */ }
  render();

  function report(message) {
    error.textContent = message;
    error.hidden = !message;
  }
  function apply(enabled) {
    const names = [...new Set(field.value.split(/[,\n]/u).map(name => name.trim()).filter(Boolean))];
    if (enabled && (!names.length || names.some(name => name.includes(":") || name.length > 100))) {
      report("Enter the character names without colons, up to 100 characters each.");
      return;
    }
    current = { names, enabled, consent_endpoint: enabled && consent.checked ? remote : "" };
    try {
      if (names.length) localStorage.setItem(key, JSON.stringify(current));
      else localStorage.removeItem(key);
    } catch (_) { /* Keep the settings for this page. */ }
    render();
    dialog.close();
    window.verwrityEditor?.focus();
  }

  button.addEventListener("click", async () => {
    field.value = current?.names.join("\n") || "";
    off.hidden = !current?.enabled;
    save.textContent = current?.enabled ? "Save cast" : "Use script mode";
    save.disabled = true;
    consent.closest("label").hidden = true;
    report("");
    dialog.showModal();
    try {
      const response = await fetch("/ai/models");
      if (!response.ok) throw new Error();
      const { settings: { llm } } = await response.json();
      remote = isLoopback(llm.endpoint) ? "" : llm.endpoint;
      consent.closest("label").hidden = !remote;
      consent.required = Boolean(remote);
      consent.checked = Boolean(remote && current?.consent_endpoint === remote);
      dialog.querySelector("[data-script-disclosure]").textContent = `Send this scene’s cast and each script transcript to ${remote} for cleanup.`;
      if (!llm.model || (remote && !llm.remote_consent)) report("Set up your LLM in AI Models before using script dictation.");
      else save.disabled = false;
    } catch (_) { report("Couldn't check your LLM settings. Reopen Script to try again."); }
  });
  dialog.querySelectorAll("[data-script-close]").forEach(close => close.addEventListener("click", () => dialog.close()));
  off.addEventListener("click", () => apply(false));
  dialog.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    if (!save.disabled) apply(true);
  });
}

export function scriptCast() {
  return current?.enabled ? current : null;
}

export async function tidyScript(text, script, signal) {
  const response = await fetch("/ai/script-dictation", {
    method: "POST", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, names: script.names, configuration: script.configuration, consent_endpoint: script.consent_endpoint }),
  });
  if (!response.headers.get("Content-Type")?.includes("application/json")) throw new Error("Couldn't reach script cleanup.");
  const result = await response.json();
  if (!response.ok || !result.text?.trim()) throw new Error(result.error || "Couldn't format this recording.");
  return result.text;
}
