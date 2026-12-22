export const prompts = {
  "Identity": [
    "Name:",
    "Other names, titles, or aliases:",
    "Age (and age during the story):",
    "Pronouns:",
    "Species or kind:",
    "Occupation, role, or status:"
  ],
  "Background": [
    "Birthplace:",
    "Where they grew up:",
    "Family and upbringing:",
    "Education, training, or formative communities:",
    "Defining incident: What happened, and what did they take it to mean?"
  ],
  "Appearance": [
    "Build, bearing, and movement:",
    "Face, hair, eyes, or other distinguishing features:",
    "Clothing and objects they carry:",
    "What do they choose to show or conceal?"
  ],
  "Voice and manner": [
    "Sound, rhythm, vocabulary, accent, or register:",
    "What do they avoid saying? What do they say too often?",
    "Gestures, habits, or tells:"
  ],
  "Inner life": [
    "What do they want right now?",
    "What deeper need or fear sits underneath that want?",
    "What do they value most, and what would they refuse to trade away?",
    "What contradiction makes them difficult to sum up?"
  ],
  "Theory of control": [
    "What do they believe keeps them safe, loved, respected, or in control?",
    "What experience taught them this rule?",
    "What are they afraid would happen if they stopped following it?",
    "When an unexpected change arrives, what is their automatic response?",
    "When does that strategy help them, and what does it cost them or others?"
  ],
  "Relationships and knowledge": [
    "Who matters most to them, and why?",
    "What do they need from others but struggle to ask for?",
    "What do they know, suspect, misunderstand, or keep secret?",
    "How might their view of themselves differ from how others see them?"
  ],
  "Story role and change": [
    "What role do they play in the story, and what are they trying to achieve?",
    "What pressure tests their usual way of coping?",
    "What choices reveal who they are?",
    "Do they change, resist change, or change in an unexpected direction?",
    "What action or moment would let a reader see that change (or refusal) for themselves?"
  ],
  "Mood board": [
    "Palette:",
    "In their words:",
    "Motifs:"
  ]
};

// Match the original profile's Markdown too. Leave unknown lines, other
// sections and the user's wording in place, including duplicate prompts.
export function readProfile(body) {
  const fields = new Map(), ends = new Map();
  let section, previous;
  for (const match of body.matchAll(/^.*$/gm)) {
    const [line] = match;
    const end = match.index + line.length;
    if (previous && line.startsWith("  ")) {
      previous.value += "\n" + line.slice(2);
      previous.end = end;
      ends.set(section, end);
      continue;
    }
    previous = null;
    if (/^#{1,6} |^---+$/.test(line)) {
      const title = line.slice(3).trim();
      section = line.startsWith("## ") && Object.hasOwn(prompts, title) ? title : null;
      if (section) ends.set(section, end);
    }
    if (!section || !line.startsWith("- ")) continue;
    const label = prompts[section].find(prompt => line.startsWith("- " + prompt));
    if (!label || fields.has(label)) continue;
    previous = { start: match.index, end, value: line.slice(label.length + 2).replace(/^ /, "") };
    fields.set(label, previous);
    ends.set(section, end);
  }
  return { fields, ends };
}

// Apply small edits from the end backwards so unrelated AI-owned paragraphs
// retain their source ranges. New cards write only the prompts the author used.
export function profileEdits(body, profile, values) {
  const edits = [];
  const sections = [];
  for (const [section, labels] of Object.entries(prompts)) {
    const lines = [];
    for (const label of labels) {
      const old = profile.fields.get(label);
      const value = values.get(label);
      if (value === undefined || value === (old?.value || "")) continue;
      const line = `- ${label} ${value.replaceAll("\n", "\n  ")}`;
      if (old) edits.push({ start: old.start, end: old.end, text: line });
      else if (value.trim()) lines.push(line);
    }
    if (!lines.length) continue;
    const end = profile.ends.get(section);
    if (end === undefined) sections.push(`## ${section}\n${lines.join("\n")}`);
    else edits.push({ start: end, end, text: "\n" + lines.join("\n") });
  }
  if (sections.length) edits.unshift({ start: body.length, end: body.length,
    text: (body.trim() ? "\n\n" : "") + sections.join("\n\n") });
  return edits.sort((a, b) => b.start - a.start);
}
