import { catalogue } from "./gym-catalogue.js";
import { homewardCue } from "./gym-homeward.js";
import "./gym-origins.js";
import "./gym-moments.js";
import "./gym-practice.js";
import "./gym-visions.js";
import "./gym-improvisation.js";
import "./gym-drift.js";
import { plotGames, plotText } from "./gym-plot.js";
import { expeditionText } from "./gym-expeditions.js";
import { bossNames, nemesisNames } from "./gym-boss.js";
import { atmosphereNames, vortexNames } from "./gym-atmosphere.js";
import { regionGames, regionText, libraryGames, storyGames } from "./gym-regions.js";
import { workshopNames, workshopText } from "./gym-workshop.js";

// Only the default shuffle resumes across desk visits. Deliberate map
// choices and mood trips are page-local, with no record of the mood.
export function dailyShuffle(items, storage=()=>window.localStorage, random=Math.random) {
  return shuffleBag(items,undefined,[],random,storage);
}

export function shuffleBag(items, first, priority=[], random=Math.random, storage=null) {
  if (first !== undefined && (!items.includes(first) || items.length < 2)) first = undefined;
  const key="verwrity.gym.shuffle.1";
  let bag = [], last;
  return () => {
    // Read on each draw so alternating tabs can share the same trip.
    // Ignore unknown games, duplicate entries and broken local data.
    if (storage) {
      try {
        const saved=JSON.parse(storage().getItem(key));
        if (Array.isArray(saved) && saved.length && saved.length<=items.length &&
            new Set(saved).size===saved.length && saved.every(id=>items.includes(id))) {
          last=saved.pop();
          bag=saved;
        }
      } catch { storage=null; }
    }
    if (!bag.length) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; --i) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // One visit can start with a few games to suit a chosen mood. The
      // rest of the bag is still shuffled, with no game dealt twice.
      if (priority.length) {
        bag.sort((a,b)=>Number(priority.includes(a))-Number(priority.includes(b)));
        priority=[];
      }
      // A deliberate map choice counts as the first stop of a fresh trip.
      if (first !== undefined) {
        bag.splice(bag.indexOf(first),1);
        first = undefined;
      } else if (bag.length > 1 && bag.at(-1) === last) {
        [bag[0], bag[bag.length - 1]] = [last, bag[0]];
      }
    }
    last = bag.pop();
    if (storage) {
      try { storage().setItem(key,JSON.stringify([...bag,last])); }
      catch { storage=null; }
    }
    return last;
  };
}

export const anotherQuestion = () => catalogue.take("bonus")?.steps[0] ?? null;
export function deckFor(mode) {
  if (mode === 0) return "five";
  if (mode === 1 || mode === SECOND) return "character";
  if ([2,8,9,32,33,34,35,48,49,50,51].includes(mode)) return "drift";
}
export const bossModes = [18,19,...nemesisNames.map((_,i)=>56+i)];
export const freeWriting = mode => deckFor(mode)==="drift" || [10,53,55].includes(mode) || bossModes.includes(mode);
export const games = ["Five Words","Character in a Flash","Into the Void",
  "Second character","Before we met","Three beats","Six lines","The first inch",
  "The Pursuit","Escape Velocity","Meteor Shower",...plotGames,...bossNames,...regionGames,
  ...atmosphereNames,...libraryGames,...storyGames,...vortexNames,...workshopNames,...nemesisNames];
export const SECOND = 3, BACKSTORY = 4, SCENE = 5, DIALOGUE = 6, ACTION = 7;

export function deal(mode, classic = false) {
  const deck = deckFor(mode);
  const fields = deck === "character" && classic
    ? ["Personality trait","Turning point in their life"] : catalogue.take(deck)?.steps;
  if (!fields) return null;
  const prompts = deck === "character" ? ["Character name","Nationality",...fields] : [...fields];
  const answers = Array(mode === 0 ? 5 : prompts.length).fill("");
  return { mode, prompts, answers, index: 0, id: crypto.randomUUID() };
}

export function storyRound(mode, names, homeward = true) {
  const lead = names[0]?.trim() || (mode === DIALOGUE ? "The visitor" : "Viewpoint character");
  const other = names[1]?.trim() || "The host";
  const pair = lead.toLowerCase() === other.toLowerCase() ? [lead+" (visitor)",other+" (host)"] : [lead,other];
  const cue=homewardCue(mode,homeward,pair);
  if (!cue) return null;
  const prompts=mode===DIALOGUE ? Array.from({length:6},(_,i)=>pair[i%2]) : cue;
  const context=mode===DIALOGUE ? cue : lead;
  return {mode, context, prompts, homeward, answers:prompts.map(()=>""), index:0, id:crypto.randomUUID()};
}

export function snapshot(round, finished) {
  const { id, mode, prompts, answers } = round;
  const plot = expeditionText(round) || plotText(round) || regionText(round) || workshopText(round);
  if (!plot && !answers.some(value => value.trim())) return null;
  const character = mode === 1 || mode === SECOND;
  const game = round.journey?.name || (character ? games[1] : games[mode]);
  let text;
  if (plot) text = plot;
  else if (mode === DIALOGUE) {
    text = round.context + "\n\n" + prompts.map((name,i)=>name + ": " + answers[i]).join("\n");
  } else if (character || round.homeward) {
    text = (round.context ? round.context + "\n\n" : "") +
      prompts.map((prompt, i) => prompt + "\n" + answers[i]).join("\n\n");
  } else text = (prompts[0] ? prompts[0] + "\n\n" : "") + answers.join("\n");
  // The optional link is page-only. The heart transmits only this round's
  // formatted text, never a character sheet from another round.
  const name = character ? answers[0].trim() : "";
  return { id, game, text, name, time: new Date().toISOString(), finished,
    cue: name || round.plotCue || round.regionCue || prompts[0] || "Blank page" };
}
