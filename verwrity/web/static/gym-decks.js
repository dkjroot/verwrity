// Original local starter decks. Bags contain only predefined cards.
const five = [
  "Five words to describe a brick.", "Five things a dragon might be embarrassed about.",
  "Five reasons to miss your own wedding.", "Five sounds in a deserted hospital.",
  "Five things in a dead man's pocket.", "Five smells at a rain-soaked funfair.",
  "Five terrible names for a racehorse.", "Five excuses for arriving by submarine.",
  "Five things the tide brought back.", "Five uses for a teaspoon on the moon.",
  "Five things a ghost would miss.", "Five complaints about the end of the world.",
  "Five words for the silence after a row.", "Five things a burglar might leave behind.",
  "Five places to hide a piano.", "Five reasons to lie about your birthday.",
  "Five things that squeak at the worst possible moment.", "Five things written on a prison wall.",
  "Five words to describe a wet dog.", "Five things worth stealing from a museum of mistakes.",
  "Five lies a six-year-old might tell.", "Five things a hotel cleaner really doesn't want to find.",
  "Five words to describe the sky before a storm.", "Five things you can buy with a secret.",
];

const character = [
  ["Personality trait", "Turning point in their life"],
  ["Best quality", "A sacrifice they made"],
  ["Nervous habit", "Why they left home"],
  ["Worst habit", "A time it saved them"],
  ["Most likeable trait", "Worst birthday memory"],
  ["Biggest flaw", "Why a friend left them"],
  ["Greatest fear", "When that fear began"],
  ["How they handle losing", "Biggest victory"],
  ["Kindest gesture", "Why they moved away"],
  ["Hidden talent", "Biggest regret"],
].map(pair => ["Character name", "Nationality", ...pair]);

const drift = [
  "What was in your pocket the last time you were on a train?",
  "The first thing you notice is the smell.", "Start with the sound outside your window.",
  "What did you almost say?", "Write about a door you used to walk through every day.",
  "Describe the last thing left in an empty house.", "What does the sea sound like from below?",
  "Somewhere a kettle is boiling dry.", "What do you remember about the long way home?",
  "Begin with a small kindness.", "Describe the light in a room nobody uses.",
  "Someone in the audience knows the trick.", "Start with the colour of a bruise.",
  "Who put the spare chair at the table?", "Describe a place you can still find in the dark.",
  "What would you do with an extra Tuesday?", "Two people wait for the same parcel.",
  "What did the rain wash away?", "Everyone in the photograph is looking to the left.",
  "The first frost has arrived. What's different this year?",
];

const bonus = [
  "Someone they miss", "Last lie they told", "Lucky charm",
  "A promise they broke", "Favourite saying", "How they’d spend £500",
  "Where they feel safe", "Childhood nickname", "Most prized possession",
  "First thing they’d save from a fire",
];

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

const draw = [five, character, drift].map(deck => shuffleBag(deck));
export const anotherQuestion = shuffleBag(bonus);
// Only the first three worlds belong to the random bag. The others are
// reached by an explicit detour or as the next stage of that detour.
export const games = ["Five Words","Character in a Flash","Into the Void",
  "Second character","Before we met","Three beats","Six lines","The first inch"];
export const SECOND = 3, BACKSTORY = 4, SCENE = 5, DIALOGUE = 6, ACTION = 7;

export function deal(mode, classic = false) {
  const deck = mode === SECOND ? 1 : mode;
  const card = deck === 1 && classic ? character[0] : draw[deck]();
  const prompts = deck === 1 ? [...card] : [card];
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
  if (!answers.some(value => value.trim())) return null;
  const character = mode === 1 || mode === SECOND;
  const game = character ? games[1] : games[mode];
  let text;
  if (mode === DIALOGUE) {
    text = round.context + "\n\n" + prompts.map((name,i)=>name + ": " + answers[i]).join("\n");
  } else if (character || round.homeward) {
    text = (round.context ? round.context + "\n\n" : "") +
      prompts.map((prompt, i) => prompt + "\n" + answers[i]).join("\n\n");
  } else text = (prompts[0] ? prompts[0] + "\n\n" : "") + answers.join("\n");
  // The optional link is page-only. The heart transmits only this round's
  // formatted text, never a character sheet from another round.
  const name = character ? answers[0].trim() : "";
  return { id, game, text, name, time: new Date().toISOString(), finished,
    cue: name || prompts[0] || "Blank page" };
}
