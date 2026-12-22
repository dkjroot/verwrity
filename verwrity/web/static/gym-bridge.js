import { shortcut, plainKey, ariaKey, keyHint } from "./gym-keys.js";
import { games, BACKSTORY, SCENE, DIALOGUE, ACTION, OBJECT, storyRound } from "./gym-decks.js";
import { button } from "./gym-history.js";
import { catalogue } from "./gym-catalogue.js";
import { homewardDeck } from "./gym-homeward.js";

// Nothing is fetched until the writer explicitly asks to see names. Keep
// inputs and suggestions inside this particular drawer, never in the book.
export function bridgePicker(panel, project, launch, straightBack) {
  const picker = document.createElement("div");
  picker.className = "g-bridge";
  panel.append(picker);
  const fields = [];
  function note(text) {
    const p = document.createElement("p");
    p.textContent = text;
    picker.append(p);
    return p;
  }
  const routes = document.createElement("div");
  routes.className = "g-routes";
  picker.append(routes);
  const types = [BACKSTORY,SCENE,DIALOGUE,ACTION,OBJECT];
  const hints = ["Backstory","Scene outline","Dialogue","Opening action","Prop in scene"];
  const choices = types.map((mode,i) => {
    const choice = button(routes,games[mode],() => {
      const round=storyRound(mode,fields.map(field => field.value));
      if (round) return launch(round);
      replay.replaceChildren("You’ve seen every prompt in "+games[mode]+". ");
      button(replay,"Replay this pack",()=>{
        catalogue.restart(homewardDeck(mode));
        choice.click();
      }).focus();
    });
    choice.dataset.bridgeGame = mode;
    choice.setAttribute("aria-keyshortcuts",String(i+1));
    const hint = document.createElement("span");
    hint.textContent = (i+1)+"  ·  "+hints[i];
    const globe = document.createElement("i");
    globe.dataset.planet = mode;
    choice.prepend(globe,hint);
    return choice;
  });
  note(keyHint("Press 1–5 to start, or add names first · Alt+N"));
  const replay=note("");
  for (const role of ["Main character","Second speaker"]) {
    const label = document.createElement("label");
    label.textContent = role;
    const field = document.createElement("input");
    field.type = "text";
    field.spellcheck = false;
    field.autocomplete = "off";
    field.dir = "auto";
    field.setAttribute("aria-label",role);
    field.setAttribute("data-gramm","false");
    field.placeholder = fields.length ? "Optional for Six lines" : "Optional";
    label.append(field);
    picker.append(label);
    fields.push(field);
  }
  const cast = button(picker,keyHint("Choose from this story · Alt+I"),loadCast);
  cast.dataset.cast = "";
  cast.setAttribute("aria-keyshortcuts",ariaKey("i"));
  const status = note("Only names from the wiki, labelled speakers and scene details.");
  status.role = "status";
  const list = document.createElement("div");
  picker.append(list);
  button(picker,"Straight back to my novel · Ctrl+Shift+Space",straightBack);

  async function loadCast() {
    if (cast.disabled) return;
    const origin = document.activeElement;
    cast.disabled = true;
    status.textContent = "Looking up names…";
    try {
      const response = await fetch("/project/gym/cast",{
        headers:{"X-Verwrity-Project-Id":project,"X-Verwrity-Scene-Id":window.verwrityEditor?.sceneId || ""},
        cache:"no-store",signal:AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error();
      const {pages,viewpoint,narrator} = await response.json();
      if (!picker.isConnected) return;
      const titles = pages.map(p=>p.title.trim()).filter(Boolean);
      const seen = new Map();
      const suggestions = [];
      for (const name of titles) {
        const key = name.toLowerCase();
        const ordinal = (seen.get(key) || 0)+1;
        seen.set(key,ordinal);
        suggestions.push([name,"Wiki "+ordinal]);
      }
      for (const [value,source] of [[viewpoint,"Viewpoint"],[narrator,"Narrator"]]) {
        const name = value.trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.set(name.toLowerCase(),1);
          suggestions.push([name,source]);
        }
      }
      status.textContent = suggestions.length
        ? "Choose a main character or second speaker. You can edit either name."
        : "No names found. Type your own or start with roles.";
      for (const [name,source] of suggestions) {
        const row = document.createElement("div");
        row.className = "g-cast-row";
        const caption = document.createElement("span");
        caption.textContent = name + " · " + (source === "Wiki 1" && seen.get(name.toLowerCase())===1 ? "Wiki" : source);
        row.append(caption);
        fields.forEach((field,i) => {
          const role = i ? "Second" : "Main";
          const pick = button(row,role,() => {
            field.value = name;
            field.focus();
            field.select();
          });
          pick.setAttribute("aria-label","Use "+caption.textContent+" as "+role);
        });
        list.append(row);
      }
      if (document.activeElement === document.body || document.activeElement === origin)
        (list.querySelector("button") || fields[0]).focus();
    } catch {
      cast.disabled = false;
      status.textContent = "Names unavailable. Try again, type a name or start with roles.";
    }
  }

  picker.addEventListener("keydown",event => {
    const modified = shortcut(event);
    if (!modified && !plainKey(event)) return;
    const key = event.key.toLowerCase();
    const i = fields.indexOf(event.target);
    let action;
    if (modified && key === "n") action = () => fields[0].focus();
    else if (modified && key === "i") action = () => {
      const first = list.querySelector("button");
      if (first) first.focus();
      else cast.click();
    };
    else if (!modified && i >= 0 && key === "enter") action = () => (fields[i+1] || choices[0]).focus();
    else if (!modified && i < 0 && /^[1-5]$/.test(key)) action = () => choices[Number(key)-1].click();
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) action();
  });
  choices[0].focus();
}
