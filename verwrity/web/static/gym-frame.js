import { catalogue } from "./gym-catalogue.js";
import "./gym-frame-cards.js";

const scenes = {
  island:"A staircase floats in space. At the top, a glowing door stands on an island of rock.",
  whale:"A blue whale swims through the stars. A striped lighthouse shines on its back.",
  clock:"A red train circles a giant brass clock. A pendulum swings beneath the tracks.",
  conservatory:"A glass conservatory drifts in orbit. Glowing vines press against the dome from inside.",
  signal:"A wooden signal box stands where two starlit railways cross. Every lever has been pulled.",
};
const sceneOf = card=>card.frame || "island";

// The original island cards retain their existing IDs. Prefer the scenes
// with the most unseen cards, even after a reload or a catalogue upgrade.
// Within that pool the usual subject and family rotation still applies.
let last;
export function frameCue() {
  let eligible;
  const card=catalogue.take("frame","fr1-1",(entry,choices)=>{
    if (!eligible) {
      const counts=new Map();
      for (const item of choices) {
        const scene=sceneOf(item);
        counts.set(scene,(counts.get(scene) || 0)+1);
      }
      const high=Math.max(...counts.values());
      eligible=[...counts.keys()].filter(key=>counts.get(key)===high);
      if (eligible.length>1) eligible=eligible.filter(key=>key!==last);
    }
    return eligible.includes(sceneOf(entry));
  });
  if (!card) return null;
  const frame=sceneOf(card);
  last=frame;
  return {frame,context:scenes[frame],prompts:[...card.steps]};
}
