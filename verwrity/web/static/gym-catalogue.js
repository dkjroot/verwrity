import { openingPacks } from "./gym-catalogue-cards.js";
import { expansionPacks } from "./gym-catalogue-expansion.js";
import { workshopPacks } from "./gym-catalogue-workshop.js";
import { collisionsPacks } from "./gym-catalogue-collisions.js";
import { storyPacks } from "./gym-catalogue-story.js";
import { plotPacks } from "./gym-catalogue-plot.js";
import { libraryPacks } from "./gym-catalogue-library.js";
import { sprintsPacks } from "./gym-catalogue-sprints.js";

// Pack IDs + row numbers are permanent. Append new cards at the end of a
// pack, or start a new pack. Never renumber to accommodate an insertion.
export function pack(deck, prefix, family, subject, tone, difficulty, rows) {
  return rows.map((row,i) => ({
    deck, id:prefix+"-"+(i+1), family, subject, tone, difficulty,
    steps:Array.isArray(row) ? row : [row]
  }));
}

const prefix = "verwrity.gym.cards.1.";
const recentKey = prefix+"recent";

export function rotation(storage = () => window.localStorage, random = Math.random) {
  const cards = new Map(), decks = new Map(), seen = new Set();
  let temporary = false, recent = [];

  function add(...entries) {
    for (const card of entries) {
      if (cards.has(card.id)) throw new Error("Duplicate Gym card "+card.id);
      cards.set(card.id,card);
      if (!decks.has(card.deck)) decks.set(card.deck,[]);
      decks.get(card.deck).push(card);
    }
  }

  // Each card has its own marker. Two open tabs can deal different cards
  // without one overwriting the other's progress. The short shared trail is
  // only a preference for variety, never the source of truth for a repeat.
  function sync(entries) {
    if (temporary) return;
    try {
      const store = storage();
      for (const {id} of entries) {
        if (store.getItem(prefix+id)) seen.add(id);
        else seen.delete(id);
      }
      recent = (store.getItem(recentKey) || "").split(",").filter(id => cards.has(id)).slice(0,8);
    } catch { temporary = true; }
  }

  function remaining(deck) {
    const entries = decks.get(deck);
    if (!entries) throw new Error("Unknown Gym deck "+deck);
    sync(entries);
    return entries.filter(card => !seen.has(card.id));
  }

  function take(deck, firstId, preferred) {
    const choices = remaining(deck);
    if (!choices.length) return null;
    const trail = recent.map(id => cards.get(id));
    const families = new Set(trail.slice(0,3).map(card => card.family));
    const subjects = new Set(trail.map(card => card.subject));
    // Smaller decks can share a single family. Still vary the subject and
    // keep recently shown ingredients out of a deliberate replay if possible.
    const prefer = (pool, condition) => {
      const subset = pool.filter(condition);
      return subset.length ? subset : pool;
    };
    // Some games have several settings. Balance them within the unseen
    // pool, while keeping exhaustion and explicit replay deck-wide.
    let pool = preferred ? prefer(choices,card=>preferred(card,choices)) : choices;
    pool = prefer(pool, card => card.id !== recent[0]);
    pool = prefer(pool, card => !recent.includes(card.id));
    pool = prefer(pool, card => !families.has(card.family));
    pool = prefer(pool, card => !subjects.has(card.subject));
    // A bridge can introduce its rules with one specific authored card.
    // Never override exclusions for a partly used pack or repeat on replay.
    const starter = firstId && choices.length === decks.get(deck).length &&
      firstId !== recent[0] && choices.find(entry => entry.id === firstId);
    const card = starter || pool[Math.floor(random()*pool.length)];
    seen.add(card.id);
    recent = [card.id,...recent].slice(0,8);
    if (!temporary) {
      try {
        const store = storage();
        store.setItem(prefix+card.id,"1");
        store.setItem(recentKey,recent.join(","));
      } catch { temporary = true; }
    }
    return card;
  }

  function restart(deck) {
    for (const {id} of decks.get(deck)) {
      seen.delete(id);
      if (!temporary) {
        try { storage().removeItem(prefix+id); }
        catch { temporary = true; }
      }
    }
  }
  return { add, take, restart, available:deck => remaining(deck).length,
    inventory:() => [...cards.values()], get temporary() { return temporary; } };
}

export const catalogue = rotation();
for (const register of [
  openingPacks, expansionPacks, workshopPacks, collisionsPacks,
  storyPacks, plotPacks, libraryPacks, sprintsPacks
]) {
  register((...args) => catalogue.add(...pack(...args)));
}
