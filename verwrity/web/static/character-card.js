import { prompts, readProfile, profileEdits } from "./character-profile.js";

const sections = Object.keys(prompts).filter(name => name !== "Mood board");
const hints = [
  "Names, age, pronouns, occupation", "Where they grew up, who raised them",
  "How they move, what they carry", "Rhythm, favourite words, tells",
  "What they want and what they fear", "What makes them feel safe?",
  "Allies, enemies, secrets", "The choices that change them",
];
const palettes = [
  "#df9a79 #ffe2a4 #294958", "#92bdb3 #fff1b9 #265456", "#ada1cb #ffe7d4 #4e385e",
  "#91b6d5 #fdf6d6 #243a62", "#dca6b1 #fff3d7 #74384a",
];
const portraitUrl = value => "data:image/jpeg;base64," + value;
const tagsOf = value => value.toLowerCase().split(",").map(t => t.trim()).filter(Boolean);

export function characterList(list, pages, show) {
  const cast = pages.filter(page => tagsOf(page.tags).includes("character")
    || page.portrait || /^## Theory of control\s*$/m.test(page.body));
  list.hidden = !cast.length;
  list.replaceChildren();
  const summary = document.createElement("summary");
  summary.textContent = `Character cards (${cast.length})`;
  list.append(summary);
  for (const page of cast.sort((a, b) => a.title.localeCompare(b.title))) {
    list.append(cardButton(() => show(page), page, page.title));
  }
}

export function cardButton(show, page, label = "Character card") {
  const button = document.createElement("button");
  button.type = "button"; button.className = "character-launch";
  button.setAttribute("aria-haspopup", "dialog");
  button.textContent = label;
  if (page.portrait) {
    const image = document.createElement("img");
    image.src = portraitUrl(page.portrait); image.alt = ""; button.prepend(image);
  }
  button.onclick = show;
  return button;
}

// Re-encode a small copy locally. Source paths and photo metadata stay out of the project.
async function thumbnail(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 16000000)
    throw new Error("Choose a JPEG, PNG or WebP under 16 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 430 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fffaf1"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [.86, .7, .5, .3]) {
      const data = canvas.toDataURL("image/jpeg", quality).split(",")[1];
      if (data.length <= 90000) return data;
    }
    throw new Error("Choose a smaller picture.");
  } finally { bitmap.close(); }
}

export function openCard(form, { apply, cancel } = {}) {
  const dialog = document.querySelector("#character-card");
  const find = selector => dialog.querySelector(selector);
  const { body, tags, portrait, title } = form.elements;
  const original = body.value;
  const profile = readProfile(original);
  const values = new Map([...profile.fields].map(([key, field]) => [key, field.value]));
  const tiles = find(".card-tiles"), detail = find(".card-detail"), fields = find(".card-fields");
  const status = find("[role=status]"), save = find("[data-card-apply]");
  const file = find("[data-card-file]"), photo = find("[data-card-picture] img");
  const choose = find("[data-card-choose]"), remove = find("[data-card-remove]");
  const colours = [...dialog.querySelectorAll("input[type=color]")];
  const tagged = tagsOf(tags.value).includes("character");
  const message = tagged ? "Your notes live on this wiki page." : "Saving adds the character tag to this page.";
  let picture = portrait.value, active = 0, dirty = false;
  const buttons = [];
  find("#card-name").textContent = title.value || "Untitled";
  save.textContent = apply ? "Save card" : "Apply to wiki draft";
  status.textContent = message;
  save.disabled = false;
  function setValue(key, value) {
    values.set(key, value);
    dirty = true;
    status.textContent = message;
  }
  function bind(input, key) {
    input.value = values.get(key) || "";
    input.oninput = () => setValue(key, input.value);
  }
  bind(find("[data-card-quote]"), "In their words:");
  bind(find("[data-card-motifs]"), "Motifs:");
  function showPicture() {
    photo.hidden = remove.hidden = !picture;
    find("[data-card-picture] svg").style.display = picture ? "none" : "";
    if (picture) photo.src = portraitUrl(picture);
    else photo.removeAttribute("src");
    choose.textContent = picture ? "Change portrait" : "Add portrait";
  }
  file.value = "";
  choose.onclick = find("[data-card-picture]").onclick = () => file.click();
  remove.onclick = () => { picture = ""; file.value = ""; dirty = true; showPicture(); };
  const load = async () => {
    if (!file.files[0]) return;
    save.disabled = choose.disabled = remove.disabled = find("[data-card-picture]").disabled = true;
    try {
      const result = await thumbnail(file.files[0]);
      if (file.onchange !== load) return;
      picture = result; dirty = true; status.textContent = message; showPicture();
    } catch (error) { status.textContent = error.message; }
    finally {
      save.disabled = choose.disabled = remove.disabled = find("[data-card-picture]").disabled = false;
      file.value = "";
    }
  };
  file.onchange = load;
  showPicture();

  function paint(palette) {
    palette.split(" ").forEach((hex, i) => {
      colours[i].value = hex;
      dialog.style.setProperty(["--sky", "--sun", "--sea"][i], hex);
    });
  }
  function changePalette(palette) { paint(palette); setValue("Palette:", palette); }
  const palette = values.get("Palette:") || "";
  paint(/^#[a-f0-9]{6}( #[a-f0-9]{6}){2}$/i.test(palette) ? palette : palettes[0]);
  colours.forEach(input => input.oninput = () => changePalette(colours.map(c => c.value).join(" ")));
  find("[data-card-shuffle]").onclick = () => {
    const index = palettes.indexOf(colours.map(c => c.value).join(" "));
    changePalette(palettes[(index + 1) % palettes.length]);
  };

  function overview() {
    tiles.hidden = false; detail.hidden = true;
    buttons.forEach((button, i) => {
      const answers = prompts[sections[i]].map(key => values.get(key)?.trim()).filter(Boolean);
      button.querySelector("small").textContent = answers.length ? `${answers.length} / ${prompts[sections[i]].length}` : "+";
      button.querySelector("span").textContent = answers.join(" · ") || hints[i];
      button.classList.toggle("filled", !!answers.length);
    });
  }
  function edit(index) {
    active = index;
    tiles.hidden = true; detail.hidden = false;
    const name = sections[index];
    detail.querySelector("h3").textContent = name;
    fields.replaceChildren();
    for (const key of prompts[name]) {
      const label = document.createElement("label");
      label.textContent = key.replace(/:$/, "");
      const input = document.createElement("textarea");
      input.rows = index === 0 ? 1 : 2;
      if (key === "Name:") input.placeholder = title.value;
      if (key.startsWith("Other names")) input.placeholder = form.elements.aliases.value;
      bind(input, key);
      label.append(input); fields.append(label);
    }
    fields.querySelector("textarea").focus();
    find(".card-spread").scrollTop = 0;
    detail.scrollTop = 0;
    if (matchMedia("(max-width: 680px)").matches) detail.scrollIntoView({ block: "start" });
  }
  tiles.replaceChildren();
  sections.forEach((name, index) => {
    const button = document.createElement("button");
    button.type = "button";
    const heading = document.createElement("strong");
    heading.textContent = name;
    button.append(document.createElement("small"), heading, document.createElement("span"));
    button.onclick = () => edit(index);
    tiles.append(button); buttons.push(button);
  });
  find("[data-card-back]").onclick = () => { overview(); buttons[active].focus(); };
  find("[data-card-next]").onclick = () => edit((active + 1) % sections.length);
  overview();

  function guard(event) {
    if (dirty) { event.preventDefault(); event.returnValue = ""; }
  }
  window.addEventListener("beforeunload", guard);
  dialog.addEventListener("close", () => window.removeEventListener("beforeunload", guard), { once: true });
  dialog.onkeydown = event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault(); event.stopPropagation(); save.click();
    }
  };
  function close() {
    dirty = false;
    dialog.close();
    cancel?.();
  }
  function discard(event) {
    event.preventDefault();
    if (!dirty) return close();
    status.textContent = "Discard your changes to this card?";
    const confirm = document.createElement("button");
    confirm.type = "button"; confirm.textContent = "Discard changes"; confirm.onclick = close;
    status.append(" ", confirm); confirm.focus();
  }
  // Cancelling the portrait chooser also bubbles a cancel event through the card.
  dialog.oncancel = event => {
    if (event.target === dialog) discard(event);
  };
  dialog.querySelectorAll("[data-card-cancel]").forEach(button => button.onclick = discard);
  save.onclick = () => {
    if (!form.isConnected || body.value !== original || body.disabled) {
      status.textContent = "The wiki draft changed. Check the page before editing the card again."; return;
    }
    if (!tagged && (tagsOf(tags.value).length >= 20 || tags.value.length + 11 > tags.maxLength)) {
      status.textContent = "Make room for the character tag by removing a tag from this page first."; return;
    }
    const edits = profileEdits(original, profile, values);
    const size = edits.reduce((n, edit) => n + edit.text.length - edit.end + edit.start, original.length);
    if (size > body.maxLength) { status.textContent = "This would exceed the wiki page limit. Shorten a note first."; return; }
    for (const { start, end, text } of edits) {
      body.dispatchEvent(new CustomEvent("verwrity-textarea-before-edit", { detail: { start, end } }));
      body.setRangeText(text, start, end, "end");
      body.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (!tagged) tags.value = [tags.value.trim(), "character"].filter(Boolean).join(", ");
    portrait.value = picture;
    form.dispatchEvent(new Event("input", { bubbles: true }));
    dirty = false;
    dialog.close();
    apply?.();
  };
  dialog.showModal();
  find(".card-spread").scrollTop = 0;
}
