# Verwrity feature reference

This guide explains the tools you can use in Verwrity, how to set up the optional features, and what to try if something goes wrong. I don't expect anyone to read it all. If you're stuck on something, search for it in here and you might find useful information.  For installation, see [the README](../README.md); for a tour of the workspace, start with [Your first days with Verwrity](START-HERE.md).

- [Writing workspace](#writing-workspace): editing, layout, scene notes, spelling and the wiki.
- [Planning and mind maps](#planning-and-mind-maps)
- [Research and Study](#research-and-study)
- [AI and speech capabilities](#ai-and-speech-capabilities): read-aloud, questions, dictation, Project words and OCR.
- [Project files and recovery](#project-files-and-recovery): saves, backups, history and recovering your work.
- [Dialogue and scene operations](#dialogue-scene-structure-and-plain-text-backups): speaker labels, splitting and joining scenes, and text exports.

The shorter [dictation, OCR and speed reading guide](IMPORT-AND-READING.md) walks through those tools as practical tasks. This reference has the extra settings and troubleshooting details when you need them.

## Planning and mind maps

On Windows and Linux, click **Planning** on the main toolbar. Choose **Study plan**, **Novel plan**, **Free form** or **Mind map**. You can have several plans in the same project. Switch between them using the list at the top. Use the pencil beside a name to change it.

Each row is one thing you’re working on. It could be a topic to revise or a clue to plant in your novel. Use **+ Item** for another row and **+ Stage** for another column. The arrows beside the names move rows and columns. Click a coloured dot to change the colour.

Click any note to write in it, even if you haven’t got that far yet. Click away or press Ctrl+Enter when you’re done writing. Drag the coloured note, choose **Move here** or use **Done** to advance. Stages to the left count as done. If you move back or rearrange the stages, the ticks follow the new order. The writing stays with the stage. Use **Finish** at the end of a row. You can hide finished rows or reopen them.

Choose **Now** to see the current note for each unfinished item. You can write on it and tick off a stage here too. **Open row** takes you back to that item in the grid.

Click **+ Map** to put a row on the mind map, or **+ Track on grid** to bring a concept into the grid. It’s the same item, so a change of name or colour shows up in both places. Removing it from one view leaves it in the other. Removing a row also removes its notes. Removing a concept takes its arrows with it. Use the undo and redo buttons if you make a mistake.

On the map, double-click empty space or use **+ Concept**. **+ Branch** makes a new concept with an arrow to it. To draw an arrow between existing concepts, click **Connect** on the first and **Connect here** on the second. You might label it “depends on”, “contradicts” or “knows about”. Drag a concept or focus it and use the arrow keys. Drag the background to pan, use **+** and **−** to zoom, or **Fit** to see the whole map.

Type `[[Page title]]` or `[[Page title|shorter label]]` in names, stage notes and relationship labels. Click the link to open the wiki page. A dashed link offers to create the page. Click **Planning** to come back.

The grid and map go into the recovery draft as you work. Use **Save** or Ctrl+S to save the project in your library. Portable project archives include your plans. They don’t appear in the manuscript.

## Research and Study

If you're writing a historical novel, you might want to check exactly what someone said in a letter without going anywhere near a mock exam. Click **Research** on the toolbar. You can keep the letter in **Read**, mark the passage and add your own notes. If you've already been using **Study**, you'll find the same sources, passages and drafts here.

Put the cursor where you'd like a reference in your scene. Open **Research → Manuscript → Cite in scene** and choose a source or a passage. You can also choose **Cite in scene** while you're reading. Verwrity puts a reference code in your draft. Click the citation in the **Manuscript** preview to go back to the source.

In **Manuscript**, choose a citation style and preview the scene or the whole manuscript. You can print it, save a PDF through your browser, download the text or just take the bibliography. This is where you get formatted references. The usual manuscript export leaves the codes alone.

Try **Plan an argument** if you want to work out what belongs in a section and which sources back it up. Each scene can have its own argument map. **Preview sections** lets you edit the outline before you put it into the scene at the cursor.

### Switching on Study

Go to **Settings → Special modes**, tick **Enable Study mode**, then **Save features**. Click **Study** where Research and Planning used to be. You'll find the same **Read**, **Manuscript** and **Write** tools there, along with **Today** and **Revise**. Your plans are under **Today → Planning**. Switching back keeps your work. Save the project as well to update the named library copy.

The controls work the same way on Windows and Linux. If you've already got Verwrity installed, update its dependencies in the project folder, then restart Verwrity as described in the README.

| System | Command |
| --- | --- |
| Windows PowerShell | `.\venv\Scripts\python.exe -m pip install -r requirements.txt` |
| Linux | `venv/bin/python -m pip install -r requirements.txt` |

### Start with one paper

1. In **Read**, choose **+ Add sources**, select a paper and click **Keep a copy**. Verwrity stores the original in your local library. Check you have permission to keep and copy the material, particularly recordings. Use **New reference** for something you've only got on paper.
2. Open the document and select a passage. Use **Keep passage**, check the page number printed on the paper and add your own interpretation. PDF page 7 might actually be page 3 of the article. Use **Continue on next page** for a quotation that runs over. Use **Mark region** for a diagram or a scan. Type the transcription yourself or try local OCR and check it. With the side pane closed, the left and right arrows turn pages. Open **Location and links** on a saved passage to change or rename its highlight purpose.
3. Choose **Use in essay**. Pick an assignment or create one. **Quote and cite** inserts the selected words and a reference. Click the reference in **Preview** to see the original highlight. **← Back** returns to the draft. **Copy link** gives you a reference to paste into the wiki or a planning note.
4. Try **Explain → Assumed knowledge** if the writer has skipped a step. Choose **Another way** to try a different explanation. The tutor needs a model in **Settings → AI Models**. You can choose which passages to include. A remote request shows its destination and material before you send it. Check all replies against the original, particularly illustrations and implied conclusions. Saving a reply keeps its provenance with your notes. A quotation matching the supplied words doesn't prove the explanation is right.

**Today → Study settings** lets you switch the tutor off. Reading, planning, drafting and self-testing work offline. Identifier lookups, remote models and local speech or OCR are separate choices. Follow your course rules on assistance.

### What the reader can show

| Source | What you can get back to |
| --- | --- |
| PDF | Page image, selected words or boxed area. Check reading order, equations, columns and rotated text against the page. |
| JPEG, PNG, WebP, BMP and TIFF | Page image and marked region. A scan needs a transcription to quote it as text. |
| Unprotected EPUB | Reading order, section and text range. Changing type size doesn't change the saved text offset. |
| DOCX and ODT | Extracted paragraphs, including table text. Word footnotes and endnotes are separate blocks. |
| PPTX | Slide text and available speaker notes. Use PDF slides if the diagram or layout matters. |
| Saved HTML and XHTML | Inert text blocks. Scripts and remote resources don't run. Record the URL and access date in Details. |
| Markdown, plain text, TeX, CSV and TSV | UTF-8 source lines. TeX is never executed. |
| JATS XML | Extracted paragraphs, titles, figures and equations with IDs where available. Check specialist notation in the published PDF. |
| SRT and VTT | Caption text and time range. Keep recordings separately as originals. There isn't a synchronised media player. |

**Filter and search inside sources** searches locally in batches. Stop the scan at any time. **Check extraction** lists documents with blank or unreadable sections. Search runs again from the originals, so there's no separate index to back up. Reflowable documents give you text locations. Use a publisher's PDF when appearance or printed pagination matters. Protected, damaged, very complex or unsupported documents may only offer **Details → Download original**. A new edition gets its own record. Relinking checks the original file's fingerprint.

### Write an assignment

If you'd like to keep a record of how you wrote your essay, open **Writing history** in the draft and choose **Start recording**. You can use it even if all you ever do in Study mode is write. See [Writing history](#writing-history) for how to keep your early drafts to yourself when sharing a report.

Enter the question, scope and word target in **Brief**. In **Outline** give each claim a budget, add a counterargument and attach passages. **Argument map** uses the same Planning items. Adding an arrow doesn't supply evidence. Moving claims leaves the draft alone. **Preview sections** lets you edit the proposed text before appending it.

In a draft, type `[@` to pick a whole work or a passage. Use **Group or change locator** for several sources, author in prose or a particular page range, figure or section. Leave the reference codes intact. Changing a source's details updates the next preview. Use one author per line, e.g. `Smith, Jane` or `{Example Council}` for an organisation.

Choose **Citations** to set the style and locale. APA, MLA, Chicago full notes and Anglia Ruskin Harvard have shortcuts. You can enter another installed CSL style ID. Check punctuation, italics, repeated authors, page ranges, missing dates and course-specific rules yourself. Formatting uses plain text. **Read → Exchange references** imports or exports CSL JSON, RIS, BibTeX and BibLaTeX. Export a collection from Zotero to use it here. Check duplicates and fields before applying them. Interchange copies common fields and can lose specialist or rich formatting. Original imported fields stay in the project. DOI and ISBN lookups are optional online requests to Crossref and Open Library respectively.

Select draft text before adding a marking criterion in **Review**. You can import criteria as tab-separated title, percentage and description. **Check and export** flags possible quotation and citation problems. It can't spot every one. Word counts use whitespace, with separate counts for quotations and notes. Check your department's rules. Use `## ` to start a heading. DOCX includes native footnotes for note styles. Print and text place notes at the end. Inspect the file, figures, captions, numbering and anonymous marking requirements before handing it in. To include a figure, save a marked region and choose **Include figure** when inserting its citation. Check the crop in **Check and export**. Word and print include the cropped picture. Text keeps the caption. **Submitted copies** keeps a dated private snapshot. Nothing is submitted for you.

### Organise the term

In **Today**, add a module and its assessments. **Weight** is how much the assessment counts towards the module. Leave **Mark received** blank until you've got it. **From brief** lets you compare a saved passage with a proposed learning outcome. Link each reading, assignment, paper or recall card to as many outcomes as you need.

**Plan backwards** reserves whole work blocks before the due day. Enter available minutes, breaks, working days and days off. Fix any dates you need to keep. Check the preview before applying it, especially if the deadline changes. **Calendar** shows a week at a time. Use the time zone of the deadline. The calendar uses civil dates and doesn't convert every entry to your current time zone. Tick work off in **Planning → Now**.

### Practise

- **Revise → + Card** starts a question. You can also make one from a passage or a map connection. Choose confidence before revealing the answer, then rate what you actually recalled. Missed answers are due again today, partial answers tomorrow. Consecutive successful recalls give intervals of 2, 5, 12, 28 and then 56 days from the attempt. Review early, postpone, suspend or set an exam date. Undo keeps the old result for reference. Editing the answer starts a new version.
- **Blank sheet** freezes your attempt before revealing the reference. For a map, type one connection per line, e.g. `A -> supports -> B`. Give equivalent names and record your own judgement. **Talk it through** works by typing or holding the talk button. Release it to stop recording. Check the transcript before asking a question. Speech here needs local providers. Stop interrupts playback and listening and discards outstanding replies. A model server may still finish a request.
- **Revision sheets** lets you shorten material in stages. Lock a formula and its exceptions together. The preview uses a minimum of 10 pt. Check the overflow warning and split oversized blocks. **Hide answers** makes a practice copy. Reference pages are extra. For PDF, print at actual size with browser headers and footers off.
- **Exams** keeps the past paper, mark scheme and specimen answer as separate links. Enter the questions and put alternatives in the same named choice group. A closed mock hides the other tools until you finish. The clock continues through reloads and sleep. This is practice. Review your responses, record mistakes and make follow-up cards.
- Use **Feedback** to separate the lecturer's actual words from what you're going to do about them. Your actions appear in your next submission checklist. **Plan a session** or ask for **Just one thing**. The short session includes setup time. You can swap or skip an activity.

## Writing workspace

The workspace has three main panels. The **storyboard** on the left helps you organise scenes, the **manuscript** in the centre is where you write the selected scene, and the **wiki** on the right holds your notes about people, places and anything else you need to remember.

Use **Jump to** (Ctrl+K on Windows and Linux, Cmd+K on a Mac) to find a scene or wiki page by title. Type a few letters, use the arrow keys to choose a match and press Enter. Escape takes you back. **Browse** at the top of the wiki opens the same list with just the wiki pages.

The **•••** beside each scene gives you the move and remove buttons. The arrow beside **Storyboard** opens the full board.

A new project asks for a name, creates Scene 1 and saves a named copy in your library. You can add scenes as you go, arrange them with Sticky notes or use the storyboard grid to track your own planning fields. Removing a scene puts it in History, where you can bring it back unless you've chosen to delete it permanently.

Your manuscript is saved as plain text, including paragraph breaks and blank lines. The fonts, colours, page sizes and highlights are there to make writing and reviewing comfortable; they don't add formatting codes to your prose.

Use **Save project**, or **Ctrl+S / Cmd+S**, to save the project, including the active scene and pending wiki edits. The gold **Save · changes** button turns green and says **Saved** when the named copy is up to date. Verwrity also keeps recovery drafts, but those serve a different purpose from a deliberate save or backup. See [saving and recovery](#working-heads-named-saves-and-recovery) for the difference.

### Page views and editing

You can write in a continuous view, on single pages or in two-page spreads. Choose A4, US Letter, 6 × 9 inch or 5.5 × 8.5 inch pages, then use **Fit width** or **Fit height** to suit your screen. Font, size and colour controls let you choose how the manuscript looks while you work. The text map gives you a quick way to move around a long scene.

**Find and replace** looks for the exact text you enter, either in the current scene or across the current manuscript. It doesn't search wiki notes, removed scenes or recorded revisions. Use the case option when capital letters matter. **Replace** changes the first matching occurrence in the chosen scope, in reading order; it doesn't necessarily mean the match you've clicked. **Replace all** changes every match in that scope, so it's worth making a backup before a broad replacement.

The sentence-spacing controls in **Edit** let you keep spacing **As typed**, or use one or two spaces between sentences. Converting an existing scene is a separate action, and you can undo it if the result isn't what you wanted.

Leading spaces and tabs tell Verwrity whether a paragraph continues a section or starts a new one. **Show indentation** makes those spaces easier to see without changing them. The paragraph-marking controls make an actual, undoable change to the paragraph you're in. You can also show a small, dim asterisk at section starts; those markers are only a reading aid and aren't inserted into your manuscript.

Pasting text converts unusual horizontal spaces, such as non-breaking spaces, to ordinary spaces while keeping their number. Tabs and paragraph breaks are preserved. For text already in a scene, **Edit → Normalize spaces** makes that conversion when you ask and can be undone. It doesn't run just because you open a scene.

### Comments and scene versions

Select a passage and add a comment when you want to leave yourself a note. You can choose its colour and one of four marking styles without changing the note itself. Resolving a comment keeps it for reference; deleting it removes the note. If you also copy a note to the TODO wiki page, that copy is a separate note, so editing one doesn't edit the other.

If you delete or substantially change the passage a comment referred to, the comment remains available in **Analysis → Comments ⋯ → Review comments**. You can select a new passage and attach it there. Verwrity won't guess which repeated phrase you meant.

Before a substantial revision, use **Versions → Record revision** to keep a checkpoint. You can read an older version, compare it with your current scene, or copy it back to become the editable version. Older versions are read-only until you do that. Restoring also keeps the version you're replacing, so you can return to it later.

A scene checkpoint covers its prose, comments and dialogue labels. It doesn't roll back your wiki, scene order or current scene notes. For project-wide backups, export the project archive as well.

### Writing history

Ever spent an afternoon changing something, written another three pages, then decided you preferred the wording you had to start with? If you've switched on **Writing history**, you can go back and get just that bit.

If you're writing a novel and want to keep track of the whole thing, open **Settings → Writing history**, tick **Record writing history across this project** and choose **Save setting**. Verwrity starts with the draft you've got open and records each scene or essay as you open or create it. You can add another twenty scenes without having to remember to switch it on again.

While that's switched on, Verwrity also records when you save changes to your sources, annotations, arguments and planning boards. The history keeps the time and the sort of change you made. Your research notes stay in the project. Several changes might be saved together, and a single save might cover more than one category.

If you only want to record one scene, open **Versions → Writing history** and choose **Start recording**. In Study mode, you'll find **Writing history** above your essay. You can also get to the project setting from either of these places.

You can pause a recording or delete its history without changing your draft. That scene or essay stays out of automatic recording until you start it yourself. Switching off recording for the project pauses the automatic recordings and leaves the ones you started individually alone. When you resume, the whole draft at that point becomes the new starting point, including any changes you've kept from the break.

Verwrity saves Writing history on disk alongside your projects, in the `writing-history` folder in your library. You can switch browsers and carry on where you left off. The project recording setting stays in your local library. A duplicate or a copy restored on another computer starts with automatic recording switched off.

If you're backing up the folder yourself, include the whole library. Copying just the named project ZIP will leave the detailed history behind. Anyone who has access to your library can read the old drafts.

**File → Private backup** gives you a single ZIP containing the project, attached papers and recorded histories. The filename includes `PRIVATE` for a reason! Even a passage you've deleted from your story can still be in there. Deleting a recording won't remove it from backups you've already made.

If you just want to get a lost recording back, open the project you're working on and import its private backup. Choose **Restore missing history only**. Verwrity restores missing recordings for scenes and essays you still have, with recording paused. It leaves your writing and any existing recordings alone. If you want to read a scene you've since removed, choose **Open a separate copy** instead.

**File → Export project** leaves out Writing history. The project still contains your notes, saved versions and any submission snapshots. If someone just wants to read your work, send them the exported document.

#### Choosing what to show

**Document** follows the scene or essay you've got open. If you select some text before opening Writing history, **Selection** follows just those words. It goes back as far as it can trace them. If you replaced a whole paragraph and you've only selected one sentence, Verwrity can't tell which bit of the old paragraph to show you. Switch back to **Document** to see the whole edit.

Choose **Project** from either editor, or **Settings → Writing history → View project history**. You'll see a timeline covering the current scenes and essays, including any research and planning activity you've recorded. Open **View coverage** to see what's missing or jump to the last recorded change in a document. Removed scenes stay out of the report.

The project report shows the project title and numbers the scenes and essays. A paused recording still contributes to the figures up to the point you paused it. Only saved drafts matching an active recording can appear in the heatmap or the optional wording. Switching between Selection, Document and Project clears your choices about which stages to show.

#### Getting a passage back

Select the wording you want to change in the current draft, then open **Writing history → Explore private history**. Try **Earlier change to selection** if it's available. If you remember a particular word, you can also search backwards for it with **Find earlier**. The search is case-sensitive.

Check what's highlighted. A single edit can cover quite a lot of text, especially if you've used **Replace all**. Select just the bit you want in the earlier draft, choose **Replace selected passage** and check the wording before confirming. You can also copy and paste from the old draft, which is handy if you've deleted a passage altogether or want to bring back several paragraphs of a scene.

#### Showing someone how you wrote it

1. **Writing process certificate** gives you a printable summary including the title, dates, editing figures and gaps in recording. It leaves out the wording of your drafts.
2. **Final edit report** adds a breakdown of your writing sessions and a heatmap showing how much you've worked on each paragraph. You can include the current wording if you'd like to. Check the preview first, particularly if your draft includes notes or citation codes. Choose **Print / Save PDF** and select the PDF option in your browser's print dialogue.
3. **Present on this laptop** plays back the changes. The words are hidden to start with. In private history, you can approve a whole stage or select words and choose **Show stage with selection hidden**. Check the preview carefully. The rest of that stage will be readable, and the same words might turn up in another stage you approve. Closing the window clears your choices. Keep control of your laptop, as anyone who can open your private history can still read it.

The figures only cover what Verwrity could record. If you wrote the first half of an essay in OpenOffice and pasted it in, Verwrity can't tell where it came from. It can show what you did with it afterwards. Likewise, a count of Tutor reviews tells you how often you received feedback on the draft, without telling you whether you took any of the advice. The report can help you explain how you worked. It can't prove who wrote the essay or rule out the use of AI.

### Project features and Fingal mode

Open **Settings → Special modes** to choose optional tools for this project. New projects start with these tools turned off, and your choices travel with the project. **Save features** updates the recovery draft; use **Save project** as well to update the named library copy.

Enable **Fingal mode** to prepare your novel for Fingal 2.0. Open **Fingal Studio** beside **Save** to group scenes into chapters, choose the cold-open handover, and edit the GM's invitation and rehearsal notes. **Back to manuscript** returns to your writing.

You can enter everything by hand. **Suggest setup & opening with AI** sends the opening and supporting notes to your configured model and shows its suggestions for review. When using a remote model, Verwrity asks before sending the text. **Apply to form** fills the studio fields for you to edit.

Under **AI Dramaturg & GM Rehearsal Notes**, click **Ask Dramaturg questions**. Answer as many as you like, then click **Draft GM notes from answers**. Read the proposal and apply or discard it. To change a detail, type a direction in **Nudge the GM notes** and click **Refine with AI**.

You can also write the notes yourself. **Use default notes** puts the sample text in the box so you can edit it or add to it. If you leave the box empty, the exported cartridge uses those defaults.

**Mark all chapters as reviewed** tells Studio you've checked the notes against the manuscript. It clears the revision flags. If you edit a chapter later, Studio flags it so you can ask about just that chapter.

The status bar stays in view as you scroll. While the model works it shows how long you've been waiting. **Stop waiting** lets you carry on editing and discards any later reply. The model may still process the request.

The **Voice Casting Room** finds speaking roles and uses actual dialogue for auditions where it can. Choose a local voice sample or Pocket preset, set a Kokoro fallback and review who is **Known at start**. The AI Casting Director can also discover supporting speakers from the current manuscript and GM rehearsal notes, even before you have character Wiki pages. Review and apply the proposed cast before saving. You can also add your own speakers, aliases and STT vocabulary.

**Suggest cast voices with AI** can take several minutes for a whole book. If the model suggests an unavailable voice, shares a clone between characters or gives someone the player's name as an alias, **Suggestions to check** explains what Studio changed or left out. **Apply to cast** puts the proposal into the speaker cards. You can then adjust individual choices with the list still in view below the cards. **Discard proposal** keeps your existing cast.

**Play sample** plays a WAV directly. **Audition line** and **Listen to Cold Open** use local Pocket TTS or local Kokoro when available. Uploaded voices live with this project on this machine. Cartridge export bundles the referenced samples and adds AUDIO_CREDITS.md for VCTK voices. Keep the exported cartridge with a project backup you want to move between machines.

**Save studio setup** saves those fields to the recovery draft. **Save project** or **Ctrl+S / Cmd+S** also updates the named library copy. **Download .fingal.zip** bundles the manuscript prose and the studio setup. From the local Verwrity server, you can export to an existing cartridges folder as well. Exporting to the same folder replaces a matching Fingal 2.0 cartridge after the new files are ready.

Older Verwrity archives still open with their manuscript and wiki. The retired grid maps, game record fields and format-1 transfer data are dropped when saving them in the new format.

### Focus and workspace layout

Drag the separators to resize the side panels, or focus a separator and use the arrow keys. The panels scroll independently, which helps on a small screen. Narrow screens use a stacked layout.

Click **Focus** to enter your saved Focus layout. Click the leftmost **Exit focus** icon above the manuscript to return to your normal workspace.

The **Layout** menu and the icons above the manuscript control the same five settings. The **Main toolbar** contains File, Save and Layout. The **Manuscript toolbar** contains View, Edit and the scene tools. **Storyboard** and **Wiki** each control one side panel. **Ask AI and text map** shows or hides the question box and the outline together. When the main toolbar is hidden, you can still use the icons above the manuscript.

The typewriter icon turns on typewriter drafting. With the caret locked, you can type, press Return and use Backspace. Unlock it to move, select text, delete or undo. You can lock it again at your new position. This leaves your layout alone.

Verwrity remembers Normal and Focus separately in this browser. All five settings start on in Normal and off in Focus. Focus also remembers the caret lock. **Layout → Restore default layout** resets both layouts and unlocks the caret without changing your manuscript or page settings.

### Creativity Gym

Press **Ctrl+Shift+Space** or click **Spark** (the little star on the toolbar) and start typing. You go straight into a random exercise. The games are shuffled, so one with a bigger pile of prompts doesn't get more turns. Your browser remembers which games are left in the shuffle, even if you only play one a day. Boss battles, expeditions and exercises with your novel's characters are yours to choose. Press **Ctrl+Shift+Space** again to go back to your novel. On Windows and Linux, **Alt+G** still works if your browser leaves it alone. No extra setup, AI model or internet connection needed. The planets use Three.js and WebGL 2. If your browser can't draw them, you can still write.

**On a Mac**, press **Control+G** to pop in or out of Spark. Use **Control** wherever you see **Alt** below. Try **Control+T** for the star map or **Control+H** for your history. There are two exceptions. **Control+U** goes up one answer and **Control+D** branches down from an answer. **Command+Enter** flies on.

Enter on the last answer takes you straight on. Start typing during the flight if you're impatient. **Fly on** (Ctrl+Enter or Cmd+Enter) skips to another game at any point. Want a particular game? Press **Alt+T** for the star map. Type the start of a game's name and press Enter, or use the left and right arrows to change region, then the number beside a planet to fly there. You can leave out the ‘The’ in a name. Try **Alt+Q** for **How are you feeling?** Pick a mood and you'll get a few matching games before you go back to random. The star map or a trip back to the desk ends that run. Nobody keeps a record of the mood you picked.

Press Escape or click the sliders for **Game options**. That's where you'll find **New prompt** and the extras below. Tab and Shift+Tab move between choices. The arrow keys work in the menus too. Enter picks one. Escape closes the panel.

- **Five Words** gives you five goes at a question. A word, a phrase, something completely daft, whatever you like. Press Enter to move on, or pass. Use **Alt+Up** to go back one answer in a short game, or click a star.
- **Character in a Flash** asks for a name, a nationality and two more details. **Classic four** always finishes with a personality trait and a turning point. On the fourth question press **+** for an extra question, or Enter to fly on. The number pad works too. If you need a literal plus sign in that fourth answer, paste it.
- **Into the Void** lets you ramble on for as long as you like. Hide the prompt, try a minute's sprint or switch on **Fade lines** if you keep fiddling with the last paragraph. Enter starts a paragraph. You decide when to fly on.

Press **Alt+R** to read back your last stop. **Alt+L** loves that piece, even if you've already started typing the next one. **Love it** saves a scene in a separate **Writing Exercises** project in your library. Your novel stays open. While reading a piece back, **Alt+C** copies it to your clipboard and takes you straight back to your novel. If you miss the heart, click the little clock or press **Alt+H**. **Recent** includes unfinished attempts you've moved on from. Press Down to browse, Enter to read and **Alt+L** to keep the selected piece. Right takes you to **Loved** and Left brings you back to Recent. Escape returns to the game.

Recent only lasts while this page is open. You can go back to your novel and pop into the gym again, but changing scene, reloading or closing the tab can lose anything you haven't loved. **Clear and return** forgets the unsaved pieces straight away once you confirm. It leaves Loved alone.

Sound and motion both start on, even if your computer's set to reduce motion. **Alt+S** switches sound on or off. **Alt+M** does the same for motion. While sound is on, your typing quietly joins the score: letters play soft harmonic taps, each space adds another note to the current chord (starting again from a single note whenever the music changes chord), commas and dashes turn the phrase, quotation marks brighten the air, and full stops, question marks, exclamation marks and paragraph breaks land on full chords in key with your sky and music. Backspace stays silent so editing doesn't nag you. The Gym remembers your choices until you leave or reload the desk page.

The scenery slows down when you stop to think. Start typing and it picks up again. If your computer's busy, Spark cuts back on the 3D detail and how often it redraws the scene. Your words and the cursor stay sharp. Press **Alt+Shift+F** or pick **Frame rate** from the Escape menu to see how many frames you're getting each second and how long the slowest one took. The figures stay on this page.

#### Your galaxy

Each game you finish with a bit of writing lights a star, even if you bin the writing afterwards. **Alt+F** adds the game to your favourites or takes it off again. It's quite possible to love a game and think what you've just written is absolutely bloody awful.

Press **Alt+Z** from a game or the star map for **My galaxy**. Behind the panel, a 3D constellation dome maps all seventeen regions and lights up as you explore them. Up and Down pick a setting, Left and Right change it. Try a different sky — including **Aurora**, **Rain on glass** and the candlelit **Infinite Library** — change the sparks from your pen or stick a propeller cap on a spaceship. Pick a companion and it'll follow your ship round the planet and on to the next game. It grows at 5, 20 and 60 stars. Stars you've already earned count, even if you swap companions. You don't have to save a word. You can put music on (including **Library hearth**), revisit a favourite and see which medals and crowns you've earned.

Open **Loved stars** to see your Writing Exercises. Each heart opens one piece. Use Left and Right to browse, Enter to read and Enter again to go back to the stars. Home jumps to the newest, End to the oldest. **Reset galaxy** clears the stars you've earned, medals, crowns, favourites and decorations. Your writing and the list of prompts you've seen stay put.

This browser remembers game counts, favourites, decorations and which cards you've seen. It doesn't put your answers in browser storage. If storage's blocked you can still play, but the cards can come round again next time. If you run through a pack, you can choose to replay it. The character name and nationality fields are always the same. The rest of the questions change unless you've chosen Classic four.

#### A few games to try

- **The Pursuit** starts chasing when you start writing. **Alt+P** changes the pace or turns the chase off. The black hole swallows your words as it goes. If it catches you, you get them all back. **Alt+J** tries again. Escape, History and switching windows pause the chase.
- **Meteor Shower** gives you a word to work into the writing, eight words to a round. **Alt+J** passes a word or gives you eight more. **Alt+P** changes the interval. In **Escape Velocity**, keep writing to get past the moon.
- **Into the Void** has a blind writing option. **Alt+V** hides your words and the same keys bring them back. In **Deep Space**, try full stops and paragraph breaks to grow a garden or build a solar system.
- **Subtext** gives you a conversation and something neither of you can mention. **Alt+W** adds two more games about the same incident. You can keep any of the three separately.
- In **Colliding Worlds**, lock the bits you like with **Alt+1**, **Alt+2** and **Alt+3**. **Alt+0** spins the others again. In **The Butterfly Effect**, **Alt+0** switches the suggested ending off or on.
- In **The Fractal Tree** and **Evolution**, **Alt+Down** makes a branch from your answer. **Alt+0** takes you back up. You can keep the whole tree with one heart.
- **Alt+0** also shrinks you to six inches tall in **Unusual Uses**, or hides the matches in **Forbidden Word**. In **The Last Train**, press it at the ninth stop to write a scene using the words you've collected. **Alt+1** to **Alt+9** put a word at the caret. **Alt+0** shows you the next set.
- At the end of **Word Association**, press **Alt+0** to write a scene with the first and last words. In **The Bottomless Pit**, press it on your tenth answer for another ten. Repeat until you've had enough. In **Diamond Mine** it changes the shape of your poem.
- In **Story Forge**, tap **Alt+0** at a fork in **The Sentence Serpent** to change what happens next. See how much trouble you can cause in twelve sentences in **The Escalator**.
- In **The Vortex**, try building a city with your words, taking a shipwreck to the surface or keeping a volcano quiet. **One Breath** turns a sentence into a ribbon. If you type a full stop in an abbreviation, just carry on.
- In **The Dark Side**, **The Redactor** asks you to bash out a quick paragraph first, then strike words out with clicks or **Alt+1** to **Alt+9** (**Alt+0** flips your selection) until a secret message shows through the blackout bars. **Margin Notes** alternates between an official printed page and biro scribbles in the margin. **The Alibi** takes two suspiciously neat witness statements and one physical object that gives the game away. **Empty Room** visits the same room three times — before anyone arrives, five seconds after the event, and twenty years later — with nobody in shot.
- In **Emergency Workshop**, **Break Something** helps you unstick a scene. **Awful First Draft** gives you five minutes to make a mess. **Step into the Frame** drops you into one of five 3D miniatures — the floating island door, the lighthouse whale, the clockwork railway, the orbital glass conservatory or the starlit junction signal box — and asks three questions about it.
- In **Chain Reaction** your first word starts a 90-second clock. Keep an eye on the words in gold. Press **Alt+Y** to start a fresh piece from those words, now or when time's up. **Alt+J** offers a different phrase. Or hold Shift and use the arrow keys to select exactly the bit you want. Your previous piece goes into Recent. Each heart keeps just one piece. Carry on typing after the bell if you're on a roll, or press Escape to turn the timer off.
- In **Boss battles**, try shattering **The White Page** with 50 words. Or rewrite a scene without its three clichés and press **Alt+J** to have a go at the **Cliché Kraken**. You can keep the writing whether you win or give up.
- Try **The Inner Critic** for a race against a red pencil, or **The Great Procrastinator** for three five-word sprints. **Alt+P** turns the timer off or on. **The Adverb Hydra** wants three adverbs gone. **The Word Eater** wants three lines without certain letters. Press **Alt+J** to check either one.
- Give **The God of Exposition** six lines of dialogue and **The Plot Hole** ten explanations. One per line. With **The Perfectionist**, bash out a first draft and press **Alt+J** to declare it done. We take your word for it.

#### Fancy a trip?

Press **Alt+E** and pick a number for an expedition. **Alt+U** switches the timers off before you leave. Try **The understudy** for a quick one or **The Wreck of the Persephone** for a longer trip. At a fork, **Alt+X** changes the route and what you take with you. The broken clock, for instance, stops the black hole chasing you on the way out. Try **6** for a night at the lighthouse, **7** for an art theft, **8** for a message from tomorrow, **9** for a dragon's retirement or **0** for the overnight bus. Watch for a second fork. You might end up telling quite a different story.

Each stop gets its own heart. **Ctrl+Enter** moves you on a stage. On the last one it takes you back to your novel. **Alt+K** lets you read and keep that last bit first. If you're in the middle of a trip and want out, **Alt+T** goes to the map and **Ctrl+Shift+Space** goes straight back to the desk. Both the **Six-minute warm-up** (**5**) and the **Three-minute warm-up** (**Alt+D**) draw fresh prompts from the catalogue every time you fly them, giving you a gentle nudge when each bit's up. You decide when to move on.

#### Let two characters meet — or interview the one you just met

On the last question in **Character in a Flash**, press **Alt+C** instead of Enter to make up a second character. Press Enter on their last answer and the two of them meet. The first time, one's come to apologise. The other hasn't a clue why. Next time, they'll have a different problem. Write six lines of dialogue, one at a time, then you're back in the shuffle. Or press **Alt+I** on that last question to fly straight to **Character Interview** and answer five questions in your new character's own voice.

Only the names come along. Skip a name if you like. Each character and the conversation get their own heart. You can keep the dialogue and forget both character sheets.

#### One last exercise before you go back to the book

Press **Alt+B** or **Ctrl+B** in the Gym and pick a number. Each has a pack of prompts. Here's what you get the first time.

1. **Before we met** — a promise your character might break.
2. **Three beats** — what they want, what gets in the way and what changes.
3. **Six lines** — one character needs a favour, the other won't agree. Neither can say what the favour is.
4. **The first inch** — just the first physical action of your next scene.
5. **The Object Between Them** — one physical prop in the room and how it shifts the scene between them.

You can start straight away. If you want names, press **Alt+N** before picking a number. Type the main character's name, press Enter, then do the same for the second speaker or leave it blank and press Enter. Six lines and The Object Between Them can use both names.

**Alt+I** looks up character titles from your wiki, labelled speakers and any viewpoint character or narrator you've put in the current scene details. Tab to Main or Second beside the name and press Enter. You can edit the name before you play. No AI, no reading through your manuscript and no changes to the book or wiki.

Enter on the last answer takes you straight back to your novel. For a look at the whole exercise first, press **Alt+K** instead. You can love it, press **Alt+C** to copy it and return straight to your novel, or just press Escape to go back. Missed the heart? Pop back into the Gym and press **Alt+H** while you're still on the same desk page.

### Speed reader

Open **Speed reader** from the main toolbar. It shows your manuscript a few words at a time against a black background. You can start at the caret, the beginning of the scene or the beginning of the manuscript, and stop at the scene or manuscript end. It includes unsaved writing in the active scene. Return to the current editable scene first if you're viewing an older version.

The reader opens paused. Choose **Play**, use **Space** to pause or resume, and **Escape** to return to your writing. Switching away from the tab or window pauses it too. **Restart** takes you back to your chosen starting point. Your manuscript and editing position are kept while you're reading.

Choose the number of words in each group and a speed between 30 and 2,000 words per minute. Font and size are separate from your manuscript settings. You can also change how long a group is visible and how many times it flashes before moving on. Repeating a flash gives you another look at the same words within the allotted time; it doesn't increase the reading speed. Groups stop at paragraph and scene boundaries, so the average speed may be a little lower than the setting.

Changing the reading range or group size restarts that range, and timing changes pause playback so you can check the new settings. Very short flashes depend on what your screen and browser can display. The reader accepts up to five million characters, and its preferences stay in this browser rather than in the project archive.

### Local Help and workspace tips

**Help** has a topic menu for finding instructions while you work. Its top bar stays on screen as you scroll, so **Back to your story** is always within reach. Following a Help link saves current edits first.

When there's spare room below the wiki, a **Did you know?** card offers tips and links to the relevant Help topics. Use **Next tip** to browse, or dismiss it if you'd rather have it out of the way. Dismissal lasts through navigation in that tab; a reload, a new tab or a new day can bring the cards back. They hide when the wiki needs the space or you're editing it.

Occasional support cards link to [Buy Me a Coffee](https://buymeacoffee.com/dkjroot). They don't contact an outside service unless you follow the link, and you don't need to contribute to use Verwrity.

### Chapters

Use **Chapters** beside Scenes, **Chapter** in a scene's ••• menu, or **+ Chapter** on a sticky note or grid row. Choose a name, a first scene and a last scene. They can be the same scene. You can leave scenes outside chapters. On the full storyboard, apply the change to the board and save as usual.

The bracket in the sidebar covers the whole chapter. Click its name to rename it or change the range. The arrows and sticky note grips move scenes through those brackets. To add a scene to a chapter without swapping another scene out, open that scene's chapter control and choose **Move scene to** under **Action**. The scene goes to the end of the chapter. **Ungroup whole chapter** keeps the scenes in place. Search for a chapter name in **Jump to** to find its scenes.

### Scene metadata and author intent

**Scene metadata** in the manuscript toolbar, or **Metadata** on the storyboard, opens a card for the scene name, description and optional notes about your intentions. You can record viewpoint character, narrator, perspective, tense, place, time, voice and purpose. Leave anything blank if it doesn't help you.

Viewpoint and narrator are separate because they aren't always the same person. For example, an adult narrator might be describing what they understood as a child. These notes give you somewhere to state that intention without putting an explanation into the prose.

AI scene reviews and project questions receive the relevant scene notes along with the writing. They should use the notes to understand what you're trying to do, while drawing quotations from the actual manuscript. Changing the notes clears old scene-review findings without starting another model call. Read-aloud speaks only the requested prose or answer, and speech recognition doesn't receive these notes.

### Offline thesaurus

Right-click a word in the manuscript to look it up in the local English thesaurus. You can also select words or a short phrase. Expand a sense to see its alternatives; synonyms, antonyms and related or broader terms are labelled separately, because they aren't all interchangeable. The **Word or phrase → Look up** field lets you try another spelling or the base form of a word.

Nothing changes until you click an alternative. That replaces the targeted text and can be undone. Check the result in its sentence: the dictionary doesn't choose the right sense for you or automatically turn an alternative into the right grammatical form. You can look up words in an older revision or locked Typewriter view, but replacement is unavailable there.

Press **Escape** or click outside to close the menu. **Shift+right-click** opens the browser's usual menu. The thesaurus is bundled with Verwrity and works offline without an AI model or key. It uses WordNet-derived MyThes data; see the [third-party credits](../THIRD_PARTY_NOTICES.txt). It is separate from the optional AI **Super Thesaurus** review below.

### Spelling and LLM scene reviews

#### Spelling

Verwrity has its own offline spelling checker. Turn it on in **Analysis** to check a scene. It accepts American, British, Canadian and Australian spellings together, so it won't enforce a single house style. It also recognises your saved dictionary words and accepted Project words, including wiki names and aliases.

Clicking a marked word leaves the caret in your writing. Right-click a spelling mark and choose **Add to wordlist** to save the word in **Project Words**. The Word lists dialog opens with the word in view. Closing the dialog keeps the addition. To use the word in every project, tick it, move it to **User words** and save the lists. Right-clicking unmarked text still offers **Word lists…** without adding anything. [Project words](#project-words) also lets you share names and specialist terms with dictation and OCR.

While **Spelling** is on, Verwrity checks each scene you open and checks again when you pause typing. It leaves the word you're typing alone until you finish it or move the cursor. Hover over a marked word to see suggestions, or right-click it and pick a correction under **Spelling**. This replaces just that occurrence and you can undo it in one step. If you only want spelling marks when you're editing, switch **Spelling** on then. Verwrity remembers the switch when you change scenes or reload. Colours and marking styles are personal settings rather than part of the portable story.

#### AI scene reviews

These reviews use the text model you've selected in **Settings → AI Models**. Each looks at the current scene and highlights passages with an explanation. They don't change your words. A quotation can be checked against the manuscript, but that doesn't make the model's interpretation right; you still decide whether a finding is useful.

| Review | What it can help you look for |
|---|---|
| **Cliché Detector** | Familiar expressions, worn metaphors, stock gestures and predictable descriptions. Deliberate motifs, irony and character voice still matter. |
| **Usage Detector** | Words or idioms that appear to mean something different from what the sentence needs. Its approach is inspired by Fowler's *Modern English Usage*, but it uses the model's language knowledge rather than looking entries up in Fowler or a dictionary. |
| **Grammar Checker** | Agreement, verb forms, pronouns, sentence structure and punctuation. Deliberate fragments, dialect and character speech shouldn't be treated as mistakes just because they aren't formal prose. |
| **Super Thesaurus** | Weak, vague or predictable word choices, with suggested words or short phrases and an explanation of how their meanings differ. These remain suggestions for you to consider. |
| **Tense Checker** | Apparently unintended changes of tense, while allowing speech, flashbacks, present truths and deliberate shifts in time. |

Each review has **Run**, **Cancel**, **Clear**, colour and marking-style controls. You can edit its prompt to ask for something more suited to your writing. **Restore default** removes your custom prompt and returns to the version supplied with Verwrity.

You can also create up to 20 custom reviews, with names up to 80 characters and prompts up to 8,000 characters. These belong to your local user settings, so you can use them across projects without putting them in story archives.

Use a review's Run control to request that review, or **Rerun analysis** to run spelling and the enabled reviews again. Several enabled reviews mean several model requests, which matters if you're paying for an API. Opening a scene, restoring a preference or typing doesn't start paid reviews automatically.

If you edit after a review, findings on unchanged passages can remain to help you work through them, while findings on changed passages disappear. The remaining findings are still from the earlier review. Switching prose versions or changing scene notes clears them, and a result that arrives after you've changed its source is discarded. Run another review when you want an assessment of the new draft.

Overlapping highlights keep the explanations from each enabled review. The findings list can take you to the passage, and the colour or style controls help you distinguish tools. Results are temporary and aren't stored in the project archive. A scene review accepts up to 200,000 characters and returns at most 100 findings; your chosen model may have a smaller limit.

### Wiki editing and navigation

The wiki is for your story knowledge, research and plans. You can write things the reader hasn't learned yet, things a character doesn't know, or facts that never need to appear in the manuscript. Your notes don't become wrong just because the prose hasn't stated them.

Create pages with titles, comma-separated tags and alternative names or aliases. Use `[[Page title]]` to link a page, or `[[Page title|words to display]]` when you want different link text. A link to a missing page offers to create it. Backlinks show which other wiki pages refer to the page you're reading.

The formatting preview supports headings, lists, quotations, bold, emphasis, inline code and web links. **Character card** opens a board of notes about the character. Click one to edit its answers. The card recognises the old profile questions too. **Save card** adds the character tag and saves your answers as ordinary wiki text. If you're in the page editor, **Apply to wiki draft** lets you check everything before you save the page. Open **Character cards** below the wiki search box to find the card again.

Choose a local JPEG, PNG or WebP for the portrait. Verwrity keeps a small JPEG copy with the wiki page and its history. Click a colour to change it or use the curved arrow to try a different palette.

Wiki edits need to be saved; saving a changed page keeps the previous version in its history, up to the latest 100 versions. Restoring an older page also keeps the version being replaced.

Renaming a page updates explicit links in current wiki pages, but doesn't rewrite the manuscript. Titles and aliases can also act as links from your prose, even when wiki highlighting is turned off. Following one reveals the wiki if you've hidden it. You can select manuscript text and create a blank wiki page from the context menu; that doesn't copy the passage into your notes.

Wiki search covers titles, aliases, tags and page text, with matching passages highlighted. It doesn't search your manuscript or old page versions.

#### Asking AI to help with a wiki page

Give a page a purpose if you want the model to know what belongs there. You can write this yourself or ask **Suggest purpose** for a starting point and edit it. Population and refresh use the current manuscript to find material for the page. They don't run when you simply open or edit it.

Text you've written stays protected. AI-maintained sections can be updated when you ask for a refresh, while proposed changes to your own notes appear as suggestions for you to accept or dismiss. That means an explicit refresh can update AI-maintained text directly; it doesn't require a separate acceptance click for every such paragraph. Page history lets you recover an earlier version.

The wiki marks AI-generated text and provides its source details. Editing an AI paragraph makes that paragraph yours, protecting it from later automatic replacement. Other AI paragraphs can remain available for refresh. At the end of an AI block, **Enter** starts a new human paragraph; **Shift+Enter** adds a line break within the block. **Add human paragraph** is available at the end of the page too.

If you want the model to maintain part of your own notes, select that part and use **Mark as AI maintained**. Use **Mark as human owned / protected** to take control back. Save the page after changing those permissions. Giving permission doesn't itself call a model, and a section you handed over can still be identified as originally written by you.

The instruction box lets you ask for a particular job, choosing page-only, current-scene, scene-range or whole-manuscript context. For example, you might ask it to organise existing notes or prepare provisional ideas. Current scene and page edits are saved before that request. AI work without verified manuscript evidence carries **Warning: no citation**, including creative suggestions you accepted. That warning is shown beside the content rather than inserted into your prose.

Read a proposed replacement carefully before choosing **Accept suggestion**. Acceptance replaces that part of the page, records it as AI-generated and keeps the previous version in history. **Dismiss** leaves your text in place. Source links help you check what the model relied on, but they don't prove its reasoning.

Cancel a pending request or move away from the page to discard a result that hasn't been applied. The provider may still finish its work. Changes you've already saved can be recovered through wiki History. If a save fails, keep the editor open and copy your unsaved text before reloading or trying a different version.

Wiki requests accept up to one million manuscript characters, including scene notes, a 100,000-character wiki page and 100 proposed changes. Your model also needs enough capacity for the request. An oversized manuscript isn't reduced to a sample and presented as a complete review.

### Useful shortcuts

| Action | Shortcut |
|---|---|
| Save the project, active scene and pending wiki edits | **Ctrl+S / Cmd+S** |
| Open manuscript find and replace | **Ctrl+F / Cmd+F**; **Escape** closes it |
| Send a project question | **Enter**; **Shift+Enter** adds a new line |
| Dictate into the focused writing field | Hold and release **Right Ctrl**, or double-press it to keep recording |
| Cancel quick dictation | **Escape** |
| Pause or resume the speed reader | **Space**; **Escape** returns to writing |

Typewriter's caret lock intentionally disables navigation and undo shortcuts until you choose **Unlock caret**.

## AI and speech capabilities

Text models, read-aloud, speech recognition and OCR have separate settings in **Settings → AI Models**. You can use any combination, or none. A local model runs on your computer after you've downloaded its files; an online service receives the text, audio or images needed for the job you request.

Verwrity asks you to acknowledge the exact remote service address before using it. Changing that address clears the saved key and permission, so check both when you switch services. A subscription to a provider's chat website doesn't necessarily include API access. You may need an API account, a key and paid usage separately.

Install optional packages into the same Python environment you use to start Verwrity. The [README installation tables](../README.md#run-locally) give Windows and Linux commands for each feature. Stop the server before installing packages, then start it again afterwards. Installing a package or selecting a provider doesn't run a review.

Provider settings and API keys stay on this computer, outside project archives. Keys are stored in local JSON rather than an encrypted password vault, so keep your `user_files/` directory private.

AI Models also offers tests for saved settings. These use sample text or an image, or an audio file you choose, rather than your story. Tests and model downloads only start when you request them, and online tests may incur provider charges.

### Read-aloud and TTS providers

Choose a text-to-speech provider, voice and speed in **AI Models**. **Read scene** above the manuscript saves and reads the active scene. It doesn't read the whole manuscript, wiki notes or scene metadata. You can pause, seek through the recording or clear it. Generated audio isn't part of your project archive.

For local speech, **Kokoro** uses your CPU or a supported NVIDIA CUDA setup. Install `local-tts` for CPU or `local-tts-cuda` for CUDA, choosing one of the two. **Download Kokoro files** offers the roughly 338 MiB model and voice download; you can instead point Verwrity at files you already have. Once those files are available, speech is generated locally without sending your text online. CUDA also needs compatible drivers and libraries.

For **Microsoft Edge TTS**, install `remote-tts`. It needs no API key, but it is an online Microsoft service and receives the text you ask it to read. Availability depends on that service. **Google Cloud TTS** is another online option and needs a Google Cloud API key and the appropriate account setup.

Each remote voice has its own disclosure in AI Models. Saving your acknowledgement authorises later reads with that configuration, without another confirmation for every scene. If you enable reading completed AI answers, that answer goes to the voice provider you've selected too, even when the text model itself runs locally.

### LLM configuration and project questions

In **Settings → AI Models → LLM**, choose the API format your text-model server supports. Enter its address, model name and any required key. The OpenAI-compatible option also works with local servers that use that format.

For **OpenAI**, use a key from the organisation where you claimed your API credits. On Windows or Linux, set `OPENAI_API_KEY` before starting Verwrity. If you already keep the key in a private file as a single `OPENAI_API_KEY=...` line, you can put that file’s full path in `.env.openai-path` in Verwrity’s working folder instead. While that file is present Verwrity only uses the key it points to. Choose OpenAI, keep `gpt-6.2-sol` or enter another Responses API model, tick the box if you’re happy to send text to OpenAI, then save. Check your API billing settings as usage beyond your credits may cost money.

If you use **OpenRouter**, choose it in the dropdown and Verwrity fills in the API address. Enter your OpenRouter API key and copy the full model ID, including the part before the slash. Tick the box to allow Verwrity to send the selected project text to OpenRouter, then save your settings. [OpenRouter model list](https://openrouter.ai/models)

For example, a local llama.cpp server may listen at `http://localhost:8081`; Verwrity handles the usual API path for that configuration. You still need to start the model server separately. Verwrity connects to it rather than loading a GGUF model itself.

#### Asking about your story

Use the Q&A dock to ask questions about the selected story context. **Enter** sends the question and **Shift+Enter** adds a line. Verwrity saves the active scene draft first so the question can include your latest writing.

The earlier/later-scene controls decide how much manuscript context to include, with both initially set to 100%. You can also include wiki context. This is a direct selection of material for the question, so a large selection needs a model that can handle it. It isn't a search system that secretly picks a few passages and treats those as the whole story.

Click a citation to inspect the quoted passage. Verwrity checks those quotations against the selected writing, but a model can still draw a poor conclusion from a real quotation. Treat an answer as something to consider, especially when it makes a claim about your intentions.

The current tab keeps up to eight turns of conversation for the project. **Clear** removes that conversation; clearing manuscript AI highlights is a separate action. Answers aren't saved into your manuscript or wiki. **Read completed answers** is optional and uses the configured voice provider. Use **Ask AI and text map** to show or hide the question box in either layout.

#### Asking about a selected passage

Select manuscript text and use the question action in its context menu when you want the answer to focus just on those words. Capturing the selection doesn't call a model; you still send the question yourself. This scope excludes other scenes, wiki notes, metadata and previous conversation. If you edit the captured text, select it again rather than rely on the old capture. Whole-manuscript Tasks keep their own scope.

**Suggest alternatives** is a separate shortcut that does call the text model immediately. It asks for a few possible alternatives to the selected wording, using the containing sentence and nearby sentences to understand the context. It doesn't include other scenes or wiki notes, and it doesn't insert the suggestions. The selection can be up to 4,000 characters, with bounded context on either side. Read the choices in your sentence and make any change yourself.

### Whole-manuscript tasks

The **Manuscript tools** menu beside Scene tools offers dedicated reviews, starting with narrative voice consistency. These look at every current scene and its author notes, regardless of the ordinary Q&A sliders. They don't include removed scenes, older revisions, wiki pages or earlier conversation.

A whole-manuscript review needs a model that can accept the complete input. If it won't fit, Verwrity reports that rather than silently reviewing a sample. The report can link you to quoted passages, but remains a temporary answer in the tab. It doesn't change your manuscript or create permanent story facts.

### Speech-to-text and dictation

There are two ways to dictate: quick dictation into the field you're using, and **Dictate draft** for a longer session that you want to review in sections.

#### Setting up speech recognition

For offline recognition, install `local-stt` and choose **Faster Whisper** in AI Models. Download a complete model through the explicit download controls, or select files you already have. Recognition doesn't download missing files while processing a recording and doesn't send the audio online. CPU recognition is available; CUDA needs a working NVIDIA setup and the required runtime libraries.

Hosted options include OpenAI and Groq Whisper, both of which need the provider's API key, even where a free allowance is available. A custom compatible server may have different authentication requirements. Online recognition sends audio to the configured endpoint after you grant permission. It doesn't receive your manuscript or scene notes as transcription context.

Your browser also needs microphone permission. Localhost works for local use; a remotely opened browser page generally needs HTTPS for microphone access.

#### Quick dictation

Put the caret where you want the words, then use the microphone control or hold **Right Ctrl** while speaking and release it to transcribe. Double-press Right Ctrl to keep recording without holding the key. Press **Escape** to cancel. Quick recordings have a five-minute limit; use Dictate draft for longer work.

Quick dictation works in the manuscript, wiki editor, question box and wiki instruction box. You can choose a different shortcut, such as Right Alt, Right Shift or F8–F10, if Right Ctrl clashes with something you use.

Recognised text is inserted at the captured caret position and can be undone. It doesn't replace a selection. If you've changed the destination while recognition was running, Verwrity keeps the transcript available so you can copy it or explicitly insert it where you now want it. Dictating into the wiki still leaves a page to save; dictating a question doesn't send it automatically.

#### Dictating a script

Set up **Speech-to-text** and **LLM** in **AI Models**. Click **Script** beside the manuscript microphone. Type the names of the characters in this scene, separated by commas or on separate lines, and choose **Use script mode**. This browser remembers the names and the setting for this scene. They aren't saved in the project archive.

Use the microphone or hold **Right Ctrl** as usual. Say “Maeve are you ready” for **Maeve: Are you ready?** You can leave out “colon”. Say “It starts to rain” for a line of scene setting. Each recording starts a new line and you can dictate several turns in one go.

The LLM gets the transcript and your list of names. If you use an online LLM, confirm the address in **Script** first. Check the result, particularly where a name could be part of a stage direction. If cleanup fails, you can still copy or insert the original transcript.

Click **Script on** to edit the cast or **Turn off** to go back to prose. To forget the cast as well, clear the names before turning it off. Script mode only affects quick dictation in the manuscript.

#### Recording a longer draft

Open **Dictate draft** from **Scene tools**. Choose the manuscript position where you eventually want the draft, then start recording. **Pause** lets you take a break, **Resume** continues, and **Finish recording** ends recording while allowing queued sections to finish transcription. **Cancel queued work** stops pending processing and keeps completed text and pending audio for an explicit retry. There isn't the quick recorder's five-minute limit.

The recorder divides the session into sections around pauses in your speech, with a time limit on each section so a long stretch can be processed. Use **Page turn / chunk boundary** when you want to end a section yourself. If recognition falls behind, the browser loses access to the device or the page is suspended, recording may pause; check the status and resume when you're ready. The microphone won't resume automatically. A draft holds up to 500 sections, and dictation buffers share a 128 MiB storage limit in this browser, so finish and save your work periodically during long sessions.

#### Importing an audio file

You can also import an existing voice note or recording. The desktop app reads mono and stereo PCM WAV files with 8, 16, 24 or 32 bits per sample and sample rates from 1 to 192 kHz. For other recordings, including compressed WAVs, MP3s and M4As, [install FFmpeg separately](FFMPEG.md). There’s no per-file size limit. Verwrity uses temporary disk space to decode and split the recording locally, leaving the original file alone.

If you're running from source and haven't installed local speech recognition, add WAV support from the project folder.

**Windows PowerShell**

```powershell
venv\Scripts\python.exe -m pip install -e ".[audio-import]"
```

**Linux, macOS or WSL**

```sh
venv/bin/python -m pip install -e '.[audio-import]'
```

Imported sections are added to the current draft. If an import fails partway through, completed sections remain; check them before importing the same file again, or you may repeat the beginning.

#### Reviewing the transcript

Each section keeps the raw transcript. You can use that directly or ask the text model for cleanup, then compare the result. Cleanup tries to recover plausible words from imperfect speech recognition and improve punctuation, capitals and paragraphing. It can still misunderstand you, particularly with names, so read changed wording rather than assume it heard correctly.

Cleanup receives the current section and your saved [Project words](#project-words), not the rest of your manuscript or every earlier recording. If recognition and cleanup use different remote services, audio and text permissions are separate.

Automatic cleanup starts enabled when a text model is configured and applies to new sections. You can turn it off, review a section individually or use **Run cleanup for all sections** for available, unapproved sections. Existing approved or inserted choices are protected. Changing Project words lets you explicitly rerun an unapproved section; it doesn't start another paid request by itself. If the model has no useful changes, the raw transcript is still available.

Choose **Keep raw** or **Use reviewed cleanup** for each section, and edit that choice if needed. Once recording, import and processing have finished, **Auto-approve all** becomes available. It uses completed cleanup where available and raw text otherwise for sections you haven't chosen yourself. It doesn't make another model call or insert anything into the manuscript.

#### Inserting and keeping your work

**Insert approved sections at caret** inserts the approved, not-yet-inserted sections in recording order, as one undoable change. If you want a different destination, hide the dialog, place the caret and reopen it before inserting.

Check **Clear recordings** before inserting: it starts enabled, and after a successful insertion it removes the whole current dictation buffer, including unapproved sections. Turn it off if you still need any of them. A failed insertion doesn't clear the buffer. Later cleanup doesn't change words you've already inserted into the manuscript.

The draft buffer is stored in this browser and can survive closing and reopening the dialog or tab. Completed transcripts are kept before their audio is removed; pending or failed recordings can retain audio for another attempt. Reopening doesn't automatically send those recordings to a provider. Clearing browser data can remove the buffer, and a crash may lose the current recording or unsaved edits, so insert reviewed text into your manuscript and save the project when you want to keep it. The buffer isn't part of a project export.

If an insertion is interrupted, inspect the manuscript before trying again to avoid adding the same text twice. **Clear / start fresh** removes the current dictation buffer after confirmation; it doesn't remove manuscript text or your saved Project words.

### Project words

Open **Settings → Word lists** to keep names and specialist spellings consistent across this story's spelling checker, dictation cleanup and OCR correction. The list is part of the project, so it travels with exports and backups. Words from your project dictionary and wiki titles or aliases are also recognised.

You can type terms yourself or scan the saved current manuscript for possible words. A scan groups candidates for you to review; it doesn't accept them automatically or search old scene versions. Save the writing first if you want the scan to include your latest edits. Choose which spellings belong in Project Words; user words are accepted by spelling across all your projects.

You can also explicitly create a blank wiki page for a selected term. Existing titles and aliases prevent duplicate pages; the scan doesn't invent facts or fill the new page with generated prose. The scan runs locally without a model.

The shared list accepts up to 1,500 terms, each up to 100 characters. Local scanning accepts up to two million manuscript characters; scanning stays on this computer and does not call an LLM. Saving words refreshes spelling automatically if it's on. It doesn't start dictation or OCR cleanup. Use **Save project** to include the latest list in your named library copy.

For OCR, you can collect likely words from raw results, including unchecked pages, before running correction. Both OCR correction and dictation cleanup receive the saved list with the particular page or section being reviewed. If you change it, rerun the unapproved results you want checked again. Approved and inserted choices aren't rewritten.

### Import manuscript pages with OCR

Open **Import manuscript pages** from the scene tools to turn photographed or filmed pages into text. You choose which captures to recognise, review the results and decide what to insert. It can be useful for typewritten pages and printed drafts; handwriting recognition is more experimental and needs careful checking.

#### Importing photos and video

Photos can be JPEG, PNG or WebP, up to 24 MiB and 48 megapixels per image. Convert HEIC photos first. Video import needs [a separate copy of FFmpeg](FFMPEG.md) and accepts files up to 1 GiB, including MP4 and MOV where their codecs are supported. A buffer can hold up to 500 captures, and OCR buffers share a 256 MiB storage limit in this browser.

Importing a video picks still images for you to inspect before running OCR. Check that every page is represented and that a hand, page turn or blurred frame hasn't hidden the words. Duplicate detection helps reduce repeated captures, but it isn't a guarantee of completeness. The thumbnail numbers remain useful for spotting gaps even when some captures are unchecked.

You can choose one of four orientations before importing or rotate existing uninserted pages. Crop and fine rotation let you straighten a page and remove its surroundings. Use earlier or later video frames when a selected still isn't clear enough. **Keep this video frame** retains the new capture and leaves the old one unchecked; **Keep this capture instead** changes which nearby capture is selected while keeping both available. You can reorder pages or add a photo after the selected page if something is missing.

The video timeline is available while that video is open in the tab. After reloading, reselect the original video if you want to find another frame. The original video isn't stored in the recovery buffer. An interrupted import can leave useful captures already loaded, so inspect those before reimporting the whole video.

**Show unchecked thumbnails** reveals captures excluded from processing. The duplicate threshold starts at 75%, with lower settings excluding more similar captures and higher settings retaining more. Rechecking duplicates respects captures you've chosen manually or already processed. Checking a page decides whether it participates; it doesn't immediately run OCR.

#### Making the image easier to read

The image profile offers brightness, contrast, sharpness, image size, greyscale and black-and-white threshold controls. Adjust these while looking at the preview. A setting that makes faint letters clearer can help recognition; pushing contrast or shrinking the image too far can lose punctuation and fine strokes.

Every preview is made from the saved original image. For example, increasing brightness twice doesn't brighten an already brightened copy each time. **Apply to this page** makes those settings the image that OCR will receive. Applying a profile to all uninserted pages also lets you use it for future captures, while keeping each page's own crop and rotation.

If a page has already been recognised, changing its image asks you to discard that page's OCR result and review first. Confirming removes its raw recognised text, correction, review edits and approval, so you'll need to recognise and check it again. The original photo remains available, and text you've already inserted into the manuscript isn't changed.

Removing a profile removes its image adjustments while keeping crop and rotation. Stopping its use for future captures doesn't undo profiles already applied to existing pages. The default longest-edge size is 1,288 pixels; increase it if letters are too small, while allowing for more processing time and memory. Greyscale alone doesn't necessarily reduce an online model's image charge.

#### Choosing local or online recognition

Local OCR keeps page images on your computer. **olmOCR 2** is the main local option; **PaddleOCR-VL 1.6** is experimental. A capable NVIDIA GPU helps substantially. CPU recognition is possible but can be very slow, and larger images require more memory. There's no automatic fallback to an online service if local recognition fails.

Online choices include Mistral OCR, Azure Read and Google Cloud Vision. They require the appropriate provider account and key, and may charge for use. Configure the service and acknowledge its address in **AI Models**, then enable online image processing in the import tool. Only selected page images are uploaded, not the whole video, wiki or other scenes.

Cancelling stops waiting and prevents further queued pages from being sent. A request already sent to an online provider may still finish and be charged for. Failed requests aren't automatically resubmitted.

| Provider | Address and setup |
|---|---|
| Mistral OCR | Use `https://api.mistral.ai/v1/ocr` and the configured OCR model, currently `mistral-ocr-4-1`. |
| Azure Read | Use your resource's base address, such as `https://YOUR-RESOURCE.cognitiveservices.azure.com`, without adding an API path. Verwrity uses the prebuilt Read model. |
| Google Cloud Vision | Use `https://vision.googleapis.com/v1/images:annotate` and a key enabled for Cloud Vision. This is distinct from Google's Document AI service. |

For hosted OCR, photo import is already included. If you’re running from source, you can also install the photo import package on its own.

**Windows PowerShell**

```powershell
venv\Scripts\python.exe -m pip install -e ".[ocr-import]"
```

**Linux, macOS or WSL**

```sh
venv/bin/python -m pip install -e '.[ocr-import]'
```

The next subsection covers local installation. If you're using a hosted provider, you can go straight to [recognising and reviewing pages](#recognising-and-reviewing-pages).

#### Installing local OCR

Stop Verwrity before installing. These commands install local OCR support, explicitly download the olmOCR model and check whether PyTorch can see a CUDA GPU. The model download itself needs internet access; recognising your pages afterwards doesn't.

**Windows PowerShell**

```powershell
venv\Scripts\python.exe -m pip install -e ".[local-ocr]"
$env:HF_HUB_DISABLE_TELEMETRY = "1"
venv\Scripts\python.exe -c "from huggingface_hub import snapshot_download; snapshot_download('allenai/olmOCR-2-7B-1025', local_dir='user_files/models/olmocr2')"
venv\Scripts\python.exe -c "import torch; print(torch.cuda.is_available()); print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU only')"
```

**Linux or WSL**

```sh
venv/bin/python -m pip install -e '.[local-ocr]'
HF_HUB_DISABLE_TELEMETRY=1 venv/bin/python -c "from huggingface_hub import snapshot_download; snapshot_download('allenai/olmOCR-2-7B-1025', local_dir='user_files/models/olmocr2')"
venv/bin/python -c "import torch; print(torch.cuda.is_available()); print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU only')"
```

In **AI Models**, choose the local provider and point it at `user_files/models/olmocr2`, or use Verwrity's own download controls instead of the manual download command. You can choose a different folder for existing model files. A complete download needs the model's configuration, processor and weights, not just one weight file. Verwrity won't download missing files during recognition.

Allow substantial disk space and memory. olmOCR's weights are roughly 17 GB, and loading it on CPU can need around 34 GB of memory for the weights alone. Paddle's download is smaller, around 2 GB, but its integration is experimental; don't assume it will produce the same results as its full upstream pipeline. Try a representative page before committing to a long batch.

If you've chosen CUDA but the check prints `False` or `CPU only`, first check that you have a supported NVIDIA GPU and driver. You may have installed a CPU build of PyTorch. The following commands replace Torch and Torchvision with a matching CUDA 12.8 pair; use them only if that is appropriate for your system. Check the [official PyTorch installation instructions](https://pytorch.org/get-started/locally/) if you need a different platform or CUDA build.

**Windows PowerShell**

```powershell
venv\Scripts\python.exe -m pip install --force-reinstall torch==2.11.0 torchvision==0.26.0 --index-url https://download.pytorch.org/whl/cu128
venv\Scripts\python.exe -m pip check
venv\Scripts\python.exe -c "import torch, torchvision; print('Torch:', torch.__version__); print('CUDA runtime:', torch.version.cuda); print('CUDA available:', torch.cuda.is_available()); print('GPU:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'unavailable'); print('GPU calculation:', torch.ones(4, device='cuda').sum().item())"
```

**Linux or WSL**

```sh
venv/bin/python -m pip install --force-reinstall torch==2.11.0 torchvision==0.26.0 --index-url https://download.pytorch.org/whl/cu128
venv/bin/python -m pip check
venv/bin/python -c "import torch, torchvision; print('Torch:', torch.__version__); print('CUDA runtime:', torch.version.cuda); print('CUDA available:', torch.cuda.is_available()); print('GPU:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'unavailable'); print('GPU calculation:', torch.ones(4, device='cuda').sum().item())"
```

The final check should report CUDA as available, name the GPU and print `4.0` for the calculation. If `pip check` reports a conflicting optional Torch package, resolve that version conflict before restarting Verwrity. A download or successful import alone doesn't prove that recognition is using the GPU.

The optional sample test can check that a model loads and returns text. It isn't a speed estimate for a full manuscript page. The first real page may take longer while the model loads; later pages can reuse it. On CPU, allow minutes rather than assuming the interface has frozen. Status messages tell you what stage it's at, but can't promise an exact finish time. Cancel stops the local worker and releases its model memory, which means the next run must load it again.

#### Recognising and reviewing pages

Choose **Run OCR for checked pages** when you've selected the captures you want to process. You can also enable **Review each page with the LLM after OCR** to ask the text model for correction after recognition. That second step receives the recognised text and saved Project words, not the page image. It can repair likely mistakes, but it can't look at the paper to prove what an unclear letter says. Keep the image beside the result and check it yourself.

Online text correction needs its own consent, separately from permission to upload images to an OCR provider. If correction fails, the raw OCR remains available and you can retry correction without recognising the image again. Adding Project words can help with names and unusual terms, but doesn't rerun anything until you ask.

For each page, keep the raw result or choose the reviewed correction, editing your review where needed. Approval records your choice; it doesn't insert it yet. **Approve all ready pages** uses available results for pages without a choice while preserving choices you've already made, and doesn't start another paid review.

When you're ready, **Insert approved pages** adds checked, approved pages that haven't already been inserted, in thumbnail order, as one undoable manuscript change. Pages are separated by paragraph breaks. Verwrity doesn't decide how to join a sentence across pages, remove every header or split your manuscript into scenes, so check page boundaries, hyphens and headings as part of your review. If you find a missing page later, choose the right manuscript position before inserting it.

Changing or rerunning OCR after insertion doesn't revise manuscript text you've already accepted. If an insertion is interrupted, inspect the manuscript before trying again. Undoing an insertion doesn't automatically make the same pages eligible for a second insertion, so check the tool's status as well as the manuscript before proceeding.

#### Keeping or clearing an OCR session

This browser keeps captures, OCR results, review edits, approvals and insertion records for recovery. They're separate from your project archive. Reopening the tool doesn't automatically resume model calls. Keep the original photos or video yourself, and use the text download for a portable copy of the recognised writing. Clearing browser data can remove this recovery material.

**Clear / start fresh** removes the current OCR buffer after confirmation. Stop active work and download anything you need first. It doesn't remove text already inserted into the manuscript or your saved provider settings. The duplicate threshold returns to its starting value for the new session.

### Logging and troubleshooting

If a feature won't start, check that you installed its optional package into the environment you're actually running, then restart Verwrity. Check the selected provider, model path or service address in **AI Models**. Local models need complete files and enough memory; online services may need a valid key, available credit and permission for the exact configured address.

The server terminal reports progress and useful failure information without including manuscript text, recordings or API keys in Verwrity's logs. Don't paste private settings files into a public issue. When reporting a problem, the action you took, the message shown and whether you were using a local or hosted provider are usually more useful than a copy of your writing.

If the server connection is lost, keep the browser tab open and restart the server. The connection dialog can recover without a page reload. Don't refresh unsaved writing to fix a connection problem. Retry any failed wiki or named-project save once the server is back; see the recovery section below.

## Project files and recovery

### Importing an existing manuscript

Open **File operations → Import manuscript** to create a new, named project from a LibreOffice `.odt`, Word `.docx`, unencrypted `.epub`, Markdown `.md` or plain text `.txt` file. The document title is used if available, or you can give the new project its own name.

In LibreOffice, use **Heading 1** for each chapter, and put `----` or `***` on a line by itself where you want a scene break. Three or more dashes work, so you don't need to make the dividers an exact length. Word Heading 1, Markdown chapter headings and ordinary chapter headings in plain text are also recognised.

Choose **Chapters & scene breaks** for individual scenes, **Chapters only** to keep scene dividers within each chapter, or **Keep as one scene** for the whole manuscript. Imported chapter headings appear on the storyboard. Fingal Studio starts with the imported groups too. Its chapter settings are separate, so rearranging the storyboard won't rewrite your game preparation. Project Gutenberg text imports skip its header and licence and unwrap its hard-wrapped prose. For your own text files, tick **Unwrap hard-wrapped .txt lines** if needed.

### Printing

Open **Scene tools → Print scene** for the scene you’re writing, or **File operations → Print manuscript** for all current scenes in storyboard order. Both pick up what’s in the editor, including any text you’ve just typed. If you’re looking at an older version of a scene, return to the current version first.

Choose a font, a size in points and single, one-and-a-half or double line spacing. With indentation on, paragraphs marked as running paragraphs get a first-line indent and fresh sections start at the margin. Untick **Include manuscript and scene headings** to leave the titles out of the main text. The running title, date and page number each have their own checkbox under **Headers and footers**.

The print layout uses A4 portrait with 25 mm margins. Choose **Print…** to check the layout in your browser’s print preview, then send it to a printer or save it as a PDF.

### What is stored today

Your named projects and recovery files live under `user_files/` in the Verwrity folder. User settings, dictionaries, keys and downloaded models live there too, but aren't all part of the portable project. The current local user is called `local-user`; this isn't a password-protected account system.

If you want to locate those files for a backup or to move computers, the layout is:

```text
user_files/
  <user>/                       # currently local-user
    <title>.verwrity.zip           # named projects
    drafts/<project-id>/
      current.verwrity.zip
      previous-1.verwrity.zip
      previous-2.verwrity.zip
    preferences.json            # manuscript appearance and annotation display
    spelling_dictionary.json    # user-wide accepted words
    text_analyses.json           # custom reviews, built-in overrides, styles
    ai_models.json              # provider configuration and API secrets
    ai_models/kokoro-v1.0/       # explicitly downloaded TTS assets
    ai_models/whisper/           # explicitly downloaded STT model cache
```

Back up project archives and any separate recordings or OCR originals you want to keep. Treat the settings directory as private because it can contain credentials. Copying a project archive gives you the story; copying browser recovery data is a separate matter.

### Opening an older project

Run **run.cmd** on Windows, **run.command** on a Mac or `venv/bin/python -m scripts.start` from the project folder on Linux. The launcher checks your saved projects and recovery copies. If any need upgrading, it tells you how many there are and where it'll put the originals.

Type **Y** and press Enter. Verwrity keeps the originals in a dated backup folder under `user_files` and checks the new copies before replacing anything. Your projects keep their names. Keep the backup somewhere private, particularly if you've got early drafts in there. **N** starts Verwrity without upgrading. You can work on current projects and you'll be asked again next time. **Q** quits without changing anything.

If you've got an old backup on a memory stick or in another folder, choose **Open a project ZIP from elsewhere** on the opening screen or **File → Import project** while you're writing. Choose the ZIP and click **Import**. There's no need to unzip it first.

Even if the ZIP is already up to date, Verwrity checks whether you've got that project on this computer. If you have, choose **Open a separate copy**. You'll find it in your library with “Copy of” in front of the title. You can edit and save it without disturbing the original project or its recovery drafts. Verwrity recognises the project by an ID inside the ZIP, so it doesn't matter what you've called the file.

If it needs upgrading, click **Upgrade and open a copy**. Verwrity saves a separate project in your library with “ - upgraded” added to its name. You can have a look at the old ending of your novel without losing the one you wrote yesterday! The original ZIP stays where it was, unchanged. If the backup includes private writing history, the copy keeps it with recording paused.

You can also do this with a saved project if you skipped the upgrade when you started Verwrity. Choose it from **Open project** and you'll get the same offer.

If you'd prefer to make an upgraded ZIP alongside the old one without opening it, you can still run the converter yourself. From the Verwrity folder, run the command for your computer, substituting the path to your file.

| System | Command |
| --- | --- |
| Windows | `.\venv\Scripts\python.exe scripts\convert_project.py "D:\My novel.verwrity.zip"` |
| Mac or Linux | `venv/bin/python scripts/convert_project.py "/path/to/My novel.verwrity.zip"` |

You'll find `My novel.v12.verwrity.zip` alongside the original. Open the new copy in Verwrity. If there's already a file with that name, give the command a second filename for the new copy. You can do the same with an old recovery ZIP. The converter understands versions 1 to 11. Retired prototype map and character editor fields stay in the original file.

### Portable archive contents

**Export project** downloads a `.verwrity.zip` with readable text and JSON files. You can open the ZIP without Verwrity to recover the writing. It includes scenes, wiki pages, comments, history, dialogue labels, Project words and Fingal Studio settings.

If you're looking inside an archive, these are the main files:

```text
manifest.json                # format version, project ID, title
project_words.json           # human-approved shared vocabulary
scene_changes.json           # explicit split/join relationships
project_features.json        # project-scoped Fingal mode
fingal_studio.json           # chapter groups, prep notes, handover, and voice casting
manuscript.txt               # generated readable view of current scenes
scenes.json                  # canonical prose, metadata, comments, revisions
wiki.json                    # pages, authorship/evidence and history
wiki_portraits.json          # small pictures shared by wiki pages and their revisions, if used
storyboard.json              # chapter ranges, custom columns and scene-cell values
spelling_dictionary.json     # project-specific accepted words
study.json                   # research and Study records, if used
sources/                     # attached originals in full portable exports
```

Verwrity opens and saves version 12 projects. The separate launcher takes care of older versions. Provider keys, personal appearance settings, model downloads, generated read-aloud audio, browser dictation/OCR buffers and temporary AI answers aren't included. Tutor replies you've chosen to keep are private project records.

There's no fixed project archive size or file count limit. You still need space for the originals, temporary copies and the ZIP, and enough memory for the manuscript, notes, history and file list. Only open archives you trust. Limits on separate manuscript import and individual reading tools still apply.

For a backup you can take elsewhere, use **Export project** and leave **Without source files** unticked. A named library save and a recovery draft both share originals in the library user's hidden `.study-files` folder. Copy the whole library including hidden folders for disaster recovery. Removing a reading from the list leaves its original available for other saves. If you open a copy without its files, keep the project and use **Read → Details → Relink file** with the matching original. If saving fails, leave the tab open, check available space and retry. A conflict means another tab has changed the project. Copy your unsaved text before reloading.

### Working heads, named saves, and recovery

The current editable version of a scene is sometimes called its **working head**. It means the writing you're working on now, rather than an older checkpoint. There are several ways to keep that work, each useful for a different reason:

| What you use | What it gives you |
|---|---|
| Automatic recovery draft | A recent working snapshot if you leave without a named save or something interrupts the session. |
| **Save project** | An updated named project in the local library, ready to open next time. |
| **Export project** | A portable archive you can copy elsewhere as a backup or move to another computer. |
| **Manuscript backup → Download .txt** | Your current manuscript in an ordinary text file, easy to read without Verwrity. |
| **Versions → Record revision** | A checkpoint of one scene for comparison or restoration while you revise. |
| Wiki **History** | Earlier versions of a particular wiki page. |

Save regularly, export backups and keep copies somewhere other than the Verwrity folder. Recovery is helpful, but it isn't a long-term backup system or a complete record of every keystroke.

Verwrity keeps a current recovery draft and two fallback snapshots for each project. If there's newer recoverable work when you open a saved project, it asks which version to use. Read that choice carefully. Continuing from recovery lets you inspect the newer work and save it; discarding recovery chooses the named saved copy. If you're unsure which you need, keep the recoverable work long enough to inspect and back it up.

Renaming a project updates its named library entry. Duplicating makes a separate project; open that copy when you want to work on it. Importing an archive opens it with recovery protection, but you should save it under a name to keep it in the library.

If another tab has changed the project, Verwrity may refuse your save rather than overwrite newer work. Copy unsaved writing somewhere safe before opening the latest version and deciding which changes to keep. Avoid editing the same project in several tabs at once.

If the server stops, leave the tab open, restart the server and let the connection dialog reconnect. Scene autosave can retry, but failed wiki edits and named saves may need your explicit retry. If a save still fails, copy your text before reloading. A failed save isn't a backup, even when the writing is still visible on screen.

## Dialogue, scene structure and plain-text backups

Dialogue labels link spoken passages to character wiki pages. You can add them yourself or use **Analysis → Dialogue speakers** to propose labels for the current scene. Review and accept those proposals before they become saved labels; the model doesn't rewrite speech or establish new character facts. Speaker filters start with character pages, with an option to choose another wiki page when needed.

The per-speaker review helps you read a character's dialogue together and listen for a consistent voice. Scene split and join tools let you change the structure of the manuscript while keeping history available. These operations deserve a little care, particularly around comments and dialogue crossing a split. See [Dialogue and scene operations](DIALOGUE_AND_SCENES.md) for the controls and examples.

**Manuscript backup → Download .txt** includes the current manuscript, scene titles and descriptions, including unsaved text in the active scene. It doesn't include wiki notes, removed scenes or older revisions, and downloading it doesn't update your named project save. Keep a full project export alongside it when you want those other parts of the story as well.
