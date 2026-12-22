import { ariaKey, keyHint } from "./gym-keys.js";
// Unkept writing belongs to this page only. The only outgoing exercise text
// is the immutable snapshot selected by the writer's heart.
export function button(parent, label, action, style = "") {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = label;
  control.className = style;
  control.addEventListener("click", action);
  parent.append(control);
  return control;
}

function add(parent, tag, text, style = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = style;
  parent.append(node);
  return node;
}

export function exerciseHistory(project, celebrate) {
  let recent = [], pending = 0, epoch = 0;
  const endpoint = "/project/gym/loved";
  async function request(entry) {
    const headers = { Accept:"application/json", "X-Verwrity-Project-Id":project };
    const options = { headers, cache:"no-store", signal:AbortSignal.timeout(20000) };
    if (entry) {
      const { id, game, text, time } = entry;
      headers["Content-Type"] = "application/json";
      options.method = "POST";
      options.body = JSON.stringify({ id, game, text, time });
    }
    const response = await fetch(endpoint, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Please try again.");
    return data;
  }
  function forget(entry) {
    recent = recent.filter(item => item.id !== entry.id);
  }
  function remember(entry) {
    if (!entry) return;
    forget(entry);
    recent.unshift(entry);
  }
  function reset() {
    recent = [];
    epoch++;
  }
  function controls(parent, entry, updated = () => {}, compact = false) {
    parent.replaceChildren();
    const actions = add(parent,"div","","g-actions");
    if (entry.saved) add(actions,"strong","♥ Loved").role = "status";
    else {
      const love = button(actions, entry.busy ? "Saving…" : entry.failed ? "♡ Retry" : "♡ Love it", async () => {
        if (entry.busy || entry.saved) return;
        const ticket = epoch;
        entry.busy = true;
        entry.failed = "";
        pending++;
        // A keyboard activation replaces the focused heart immediately.
        // Keep shortcuts working during the save and never pull focus
        // away from the writer when the server replies.
        const moveFocus=document.activeElement===love;
        controls(parent,entry,updated,compact);
        updated(moveFocus);
        try {
          const response = await request(entry);
          if (response.id !== entry.id) throw new Error("Couldn’t confirm the save.");
          if (ticket !== epoch) return;
          entry.saved = true;
          celebrate(parent);
        } catch (error) {
          entry.failed = "Save unconfirmed. " + error.message;
        } finally {
          pending--;
          entry.busy = false;
          // The player may already have finished another round. Don't put
          // the old heart back over that newer snapshot when the save lands.
          if (ticket === epoch) {
            if (!compact) controls(parent,entry,updated);
            updated();
          }
        }
      },"g-heart");
      if (compact) {
        love.setAttribute("aria-keyshortcuts",ariaKey("l"));
        love.title = keyHint("Love last stop (Alt+L)");
      }
      love.disabled = !!entry.busy;
    }
    if (entry.failed) add(parent,"p",entry.failed,"g-error").role = "alert";
    if (compact) return;
    const copy = button(actions,"Copy", async () => {
      try {
        await navigator.clipboard.writeText(entry.text);
        copy.textContent = "Copied";
      } catch {
        copy.textContent = "Select the text to copy";
      }
    });
  }
  function show(panel, loved = false) {
    panel.replaceChildren();
    const tabs = add(panel,"div","","g-actions g-tabs");
    button(tabs,"Recent",() => { if (!pending) show(panel); }).setAttribute("aria-pressed",!loved);
    button(tabs,"Loved",() => { if (!pending) show(panel,true); }).setAttribute("aria-pressed",loved);
    tabs.querySelector('[aria-pressed="true"]').focus();
    add(tabs,"span","← → Switch   ·   ↑ ↓ Browse   ·   Enter Read");
    add(panel,"p",loved ? "Saved in Writing Exercises." :
      "Recent lasts until you leave or reload this page. Love it to keep it.");
    const list = add(panel,"div","","g-timeline");
    if (loved) {
      list.textContent = "Opening Writing Exercises…";
      request().then(({entries}) => {
        if (!list.isConnected) return;
        list.textContent = entries.length ? "" : "Nothing loved yet.";
        for (const entry of entries) {
          const item = add(list,"details","");
          add(item,"summary","♥ "+entry.title);
          add(item,"pre",entry.text).dir = "auto";
          controls(add(item,"div",""),{...entry,saved:true});
        }
      }).catch(error => { list.textContent = "Couldn’t open Loved. " + error.message; });
      return;
    }
    if (!recent.length) list.textContent = "Your finished and skipped rounds will appear here.";
    for (const entry of recent) {
      const item = add(list,"details","");
      const summary = add(item,"summary","");
      const time = new Date(entry.time).toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
      const caption = time + " · " + entry.game + (entry.finished ? "" : " · Unfinished");
      add(item,"pre",entry.text).dir = "auto";
      const buttons = add(item,"div","");
      const discard = button(item,"Discard",() => {
        if (pending) return;
        forget(entry);
        show(panel);
      });
      function update(moveFocus) {
        summary.replaceChildren();
        add(summary,"span",(entry.saved ? "♥ " : "") + caption);
        add(summary,"b",entry.cue).dir = "auto";
        discard.disabled = !!entry.busy;
        discard.textContent = entry.saved ? "Remove from Recent" : "Discard";
        if (moveFocus) summary.focus({preventScroll:true});
      }
      controls(buttons,entry,update);
      update();
    }
    if (recent.length) {
      const clear = button(panel,"Clear recent", async () => {
        if (pending) { clear.textContent = "Still saving. Try again shortly."; return; }
        if (await window.verwrityDialog.confirm("Clear all unsaved rounds in Recent? Your current round and Loved will stay.", {title:"Clear recent",acceptLabel:"Clear recent"})) {
          reset();
          show(panel);
        }
      });
    }
  }
  function characterName(id) {
    return recent.find(entry => entry.id === id)?.name || "";
  }
  return { remember, reset, show, controls, characterName,
    async loved() { return (await request()).entries; },
    has(id) { return recent.some(entry=>entry.id===id); },
    get last() { return recent[0]; }, get busy() { return pending > 0; } };
}
