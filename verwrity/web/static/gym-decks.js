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
  ["What's their name?", "Nationality?", "One personality trait?", "What happened that changed everything?"],
  ["What name do they go by?", "What nationality do they claim?", "Their best quality?", "When did it cost them dearly?"],
  ["Whose signature is this?", "Nationality on their passport?", "What do friends tease them about?", "What made them leave home?"],
  ["What are they called?", "Nationality?", "Their most irritating trait?", "When did it save their skin?"],
  ["Who just walked in?", "What nationality would they give?", "What's endearing about them?", "What happened on their worst birthday?"],
  ["Name on the invitation?", "Nationality?", "What drives people away?", "What happened the day someone stayed?"],
  ["Who's on the line?", "What nationality are they?", "Their saving grace?", "When did they last change their mind about someone?"],
  ["Whose name is on the trophy?", "Nationality?", "What are they like in defeat?", "What did they lose by winning?"],
  ["Who lives upstairs?", "What nationality do they give?", "What makes them a good neighbour?", "Why did they once have to move overnight?"],
  ["Who sent the flowers?", "Nationality?", "One unexpected virtue?", "What did they do that they can't undo?"],
];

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
  "Someone they thought they'd never see again is at the door. What do they say?",
  "What's the last thing they lied about?", "What do they carry for luck?",
  "Who could persuade them to break a promise?", "What do they say too often?",
  "How would they spend an unexpected £500?", "What do they think keeps them safe?",
  "Who knows them by another name?", "What would they never sell?",
  "What's the first thing they'd rescue from a fire?",
];

export function shuffleBag(items) {
  let bag = [], last;
  return () => {
    if (!bag.length) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; --i) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag.at(-1) === last) [bag[0], bag[bag.length - 1]] = [last, bag[0]];
    }
    last = bag.pop();
    return last;
  };
}

const draw = [five, character, drift].map(shuffleBag);
export const randomGame = shuffleBag([0, 1, 2]);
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
