import {shortcut, sparkKey, setupKeys} from "./gym-keys.js";

const opening = document.querySelector("[data-gym-open]");
setupKeys(document.querySelector("#gym"), opening);
let lastInput, loaded;
const progress = document.createElement("dialog");
progress.textContent = "Opening Creativity Gym…";
progress.setAttribute("aria-label", progress.textContent);
document.body.append(progress);

async function openGym(origin) {
  lastInput = null;
  if (loaded) return loaded.openGym(origin);
  // A modal keeps rapid follow-up keystrokes out of the manuscript.
  progress.showModal();
  opening.setAttribute("aria-busy", "true");
  try {
    loaded = await import("./gym.js");
    if (!progress.open) return; // Escape cancelled the first launch.
    progress.close();
    if (!opening.disabled && !document.querySelector("dialog[open]")) loaded.openGym(origin);
  } catch (error) {
    console.error(error);
    window.alert("The Creativity Gym couldn't open. Save your work and reload Verwrity to try again.");
  } finally {
    opening.removeAttribute("aria-busy");
    progress.close();
  }
}

opening.addEventListener("pointerdown", () => { lastInput = document.activeElement; });
opening.addEventListener("click", event => openGym(event.detail ? lastInput : null));
document.addEventListener("keydown", event => {
  if (!(sparkKey(event) || (shortcut(event) && event.key.toLowerCase()==="g")) || opening.disabled ||
      document.querySelector("dialog[open]") || document.body.dataset.toolbarHidden === "true") return;
  event.preventDefault();
  if (!event.repeat) openGym(document.activeElement);
});
