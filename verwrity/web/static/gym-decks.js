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

const draw = [five, character, drift].map(shuffleBag);
export const anotherQuestion = shuffleBag(bonus);

export function deal(mode, classic = false) {
  const card = mode === 1 && classic ? character[0] : draw[mode]();
  const prompts = mode === 1 ? [...card] : [card];
  const answers = Array(mode === 0 ? 5 : prompts.length).fill("");
  return { mode, prompts, answers, index: 0, id: crypto.randomUUID() };
}

export function snapshot(round, finished) {
  const { id, mode, prompts, answers } = round;
  if (!answers.some(value => value.trim())) return null;
  const game = ["Five Words", "Character in a Flash", "Into the Void"][mode];
  const text = mode === 1
    ? prompts.map((prompt, i) => prompt + "\n" + answers[i]).join("\n\n")
    : (prompts[0] ? prompts[0] + "\n\n" : "") + answers.join("\n");
  return { id, game, text, time: new Date().toISOString(), finished, cue: prompts[0] || "Blank page" };
}
