import { catalogue } from "./gym-catalogue.js";
import { plotGames, plotText } from "./gym-plot.js";
import { expeditionText } from "./gym-expeditions.js";
import { bossNames } from "./gym-boss.js";
import { atmosphereNames, vortexNames } from "./gym-atmosphere.js";
import { regionGames, regionText, libraryGames, storyGames } from "./gym-regions.js";
import { workshopNames, workshopText } from "./gym-workshop.js";

export function shuffleBag(items, first) {
  if (first !== undefined && (!items.includes(first) || items.length < 2)) first = undefined;
  let bag = [], last;
  return () => {
    if (!bag.length) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; --i) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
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
    return last;
  };
}

export const anotherQuestion = () => catalogue.take("bonus")?.steps[0] ?? null;
export function deckFor(mode) {
  if (mode === 0) return "five";
  if (mode === 1 || mode === SECOND) return "character";
  if ([2,8,9,32,33,34,35,48,49,50,51].includes(mode)) return "drift";
}
export const freeWriting = mode => deckFor(mode)==="drift" || [10,18,19,53,55].includes(mode);
export const games = ["Five Words","Character in a Flash","Into the Void",
  "Second character","Before we met","Three beats","Six lines","The first inch",
  "The Pursuit","Escape Velocity","Meteor Shower",...plotGames,...bossNames,...regionGames,
  ...atmosphereNames,...libraryGames,...storyGames,...vortexNames,...workshopNames];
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
  let context = lead, prompts;
  switch (mode) {
    case BACKSTORY:
      prompts = ["What did they promise never to do?", "Who heard the promise?", "Why might they break it today?"];
      break;
    case SCENE:
      prompts = ["What do they want in this scene?", "What gets in the way?", "What changes by the end?"];
      break;
    case ACTION:
      prompts = ["First physical action in the next scene"];
      break;
    case DIALOGUE: {
      const pair = lead.toLowerCase() === other.toLowerCase() ? [lead+" (visitor)",other+" (host)"] : [lead,other];
      prompts = Array.from({length:6},(_,i)=>pair[i%2]);
      context = homeward
        ? pair[0]+" needs a favour. "+pair[1]+" will refuse. Neither can name the favour."
        : pair[0]+" came to apologise. "+pair[1]+" has no idea why.";
      break;
    }
  }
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
