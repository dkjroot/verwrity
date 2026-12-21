const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {}) });
  const exportFolder = await fs.mkdtemp(path.join(os.tmpdir(), 'verwrity-v2-browser-'));
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = process.env.VERWRITY_TEST_URL || 'http://127.0.0.1:8765';
    const marker = await page.request.get(`${url}/__browser_test__`);
    assert(marker.ok() && (await marker.json()).isolated, 'Use the isolated browser server');
    await page.request.post(`${url}/__browser_test__/reset`);
    const ready = async () => {
      await page.waitForFunction(() => window.verwrityEditor);
      await page.evaluate(() => { document.querySelector('#start-dialog')?.close(); document.querySelector('#recovery-dialog')?.close(); });
    };
    await page.goto(url);
    await ready();
    const original = await page.evaluate(() => window.verwrityEditor.getText());
    const dialog = page.getByRole('dialog', { name: 'Prototype features', exact: true });
    const mode = dialog.getByRole('checkbox', { name: 'Enable Fingal mode' });
    async function settings() {
      await page.locator('summary').filter({ hasText: /^Settings$/ }).click();
      await page.getByRole('button', { name: 'Prototype features', exact: true }).click();
      await dialog.locator('[data-save-project-features]:enabled').waitFor();
    }
    const studio = page.getByRole('button', { name: 'Fingal Studio', exact: true });
    assert.equal(await studio.isVisible(), false);
    await settings();
    assert.equal(await mode.isChecked(), false);
    await mode.check();
    await dialog.getByRole('button', { name: 'Save features' }).click();
    await dialog.getByText(/Features saved/).waitFor();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: /^(Map|New character|New item)$/ }).count(), 0);
    await studio.click();
    const desk = page.locator('#fingal-studio');
    await desk.getByRole('heading', { name: 'Book & Chapters' }).waitFor();
    const status = desk.locator('[data-fingal-status]');
    const stop = desk.getByRole('button', { name: 'Stop waiting' });
    const notes = desk.getByLabel('GM rehearsal notes (Markdown)');
    let capture;
    await page.route(/\/fingal-studio\/(suggest|dramaturg\/(questions|compile))$/, route => capture(route));
    async function holdModelRequest(path, control, message) {
      const intercepted = new Promise(resolve => { capture = resolve; });
      await control.click();
      await Promise.all([
        page.waitForRequest('**/fingal-studio/' + path),
        page.getByRole('button', { name: 'Send to model' }).click(),
      ]);
      await desk.locator('.draft-progress-spinner').waitFor();
      assert.match(await status.textContent(), message);
      return intercepted;
    }
    const setup = desk.locator('[data-fingal-suggest]');
    assert((await setup.boundingBox()).y < (await desk.locator('.fingal-stations').boundingBox()).y);
    const opening = await holdModelRequest('suggest', setup, /Suggesting/);
    await opening.fulfill({ json: { suggestions: { chapters: [], opening_cast: [] } } });
    await desk.getByRole('button', { name: 'Dismiss', exact: true }).click();
    await desk.locator('[data-dramaturg-use-defaults]').click();
    const defaults = await notes.getAttribute('placeholder');
    assert.equal(await notes.inputValue(), defaults);
    await notes.fill(defaults + 'Keep the river nearby.');
    assert.equal(await desk.locator('[data-dramaturg-use-defaults]').isVisible(), false);
    const questions = await holdModelRequest('dramaturg/questions', desk.locator('[data-dramaturg-ask]'), /interview/);
    await questions.fulfill({ json: { questions: [
      { id: 'abc123', topic: 'Voice', question: 'What can Mara hear?', answer: '', chapter_act_id: '' },
    ] } });
    const answer = desk.getByLabel('What can Mara hear?');
    await answer.fill('A bell.');
    const drafting = await holdModelRequest('dramaturg/compile', desk.locator('[data-dramaturg-draft]'), /Drafting/);
    await desk.evaluate(node => { node.scrollTop = node.scrollHeight; });
    await desk.locator('[data-fingal-elapsed]').filter({ hasText: /0:0[1-9]/ }).waitFor();
    const banner = await status.boundingBox();
    assert(banner.y >= 0 && banner.y + banner.height < 900);
    if (process.env.FINGAL_BUSY_SCREENSHOT) await page.screenshot({ path: process.env.FINGAL_BUSY_SCREENSHOT });
    await drafting.fulfill({ status: 504, json: { error: 'The Dramaturg timed out.' } });
    await status.getByText(/timed out/).waitFor();
    assert.equal(await stop.isVisible(), false);
    assert.equal(await answer.inputValue(), 'A bell.');
    await desk.locator('[data-dramaturg-direction]').fill('Make it quieter.');
    const refine = desk.locator('[data-dramaturg-refine]');
    const stopped = await holdModelRequest('dramaturg/compile', refine, /Refining/);
    await page.setViewportSize({ width: 700, height: 850 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const narrowBanner = await status.boundingBox();
    assert(narrowBanner.y >= 0 && narrowBanner.y + narrowBanner.height < 850);
    await stop.click();
    await status.getByText(/Stopped waiting/).waitFor();
    await page.setViewportSize({ width: 1400, height: 900 });
    await stopped.abort();
    assert.equal(await notes.inputValue(), defaults + 'Keep the river nearby.');
    const retry = await holdModelRequest('dramaturg/compile', refine, /Refining/);
    await retry.fulfill({ json: { prep_notes: 'A quieter bell.', stamped_hashes: {} } });
    await desk.locator('[data-dramaturg-apply]').click();
    assert.equal(await notes.inputValue(), 'A quieter bell.');
    await desk.getByLabel('Author', { exact: true }).fill('Jane Vale');
    await desk.getByLabel('Title-screen summary').fill('A key opens a hidden door.');
    await desk.getByLabel('Protagonist name').fill('Mara Vale');
    await desk.getByLabel('Protagonist role').fill('A clerk on the run.');
    await desk.getByRole('button', { name: 'Merge with next chapter' }).first().click();
    assert.equal(await desk.locator('[data-fingal-chapters] > li').count(), 2);
    await desk.getByRole('button', { name: 'Split before this scene' }).click();
    assert.equal(await desk.locator('[data-fingal-chapters] > li').count(), 3);
    await desk.getByLabel('Chapter 1 heading').fill('The river');
    const handover = desk.locator('[data-fingal-handover] button');
    await handover.first().click();
    assert.equal(await handover.first().getAttribute('aria-pressed'), 'true');
    assert.equal(await handover.nth(1).getAttribute('data-in-opening'), 'false');
    await desk.getByLabel('Spoken GM invitation').fill('Hold Space to speak when ready.');
    await desk.getByRole('button', { name: 'Add person' }).click();
    await desk.getByLabel('Name', { exact: true }).fill('Iona');
    await desk.getByLabel('Role', { exact: true }).fill('Mara’s sister');
    const voiceRoom = desk.getByRole('region', { name: 'Voice Casting Room' });
    await voiceRoom.waitFor();
    await voiceRoom.getByRole('button', { name: 'Refresh cast from manuscript' }).click();
    await voiceRoom.getByRole('region', { name: 'Iona voice' }).waitFor();
    const wav = Buffer.alloc(44 + 16000);
    wav.write('RIFF', 0);
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(8000, 24);
    wav.writeUInt32LE(16000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(16000, 40);
    await voiceRoom.getByLabel('Upload custom .wav').setInputFiles({ name: 'studio_test.wav', mimeType: 'audio/wav', buffer: wav });
    await voiceRoom.getByRole('button', { name: 'Upload voice', exact: true }).click();
    await desk.getByText(/Project voice uploaded/).waitFor();
    const narrator = voiceRoom.getByRole('region', { name: 'Narrator voice' });
    await narrator.getByLabel('Cloned voice').selectOption('studio_test.wav');
    const [played] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/voices/sample/studio_test.wav')),
      narrator.getByRole('button', { name: 'Play sample', exact: true }).click(),
    ]);
    assert.equal(played.ok(), true);
    await desk.locator('[data-voice-player]').waitFor();
    const spoken = [];
    await page.route('**/fingal-studio/voices/audition', async route => {
      spoken.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: 'audio/wav', body: wav });
    });
    await desk.getByRole('button', { name: 'Listen to Cold Open', exact: true }).click();
    await desk.getByText('The local audio preview is ready.', { exact: true }).waitFor();
    assert.match(spoken[0].text, /Hold Space to speak when ready/);
    assert.equal(spoken[1].text, (await handover.first().textContent()).trim());
    assert.equal(spoken[1].clone_voice, 'studio_test.wav');
    await page.unroute('**/fingal-studio/voices/audition');
    await page.route('**/fingal-studio/voices/suggest', route => route.fulfill({ json: {
      warnings: ['Skipped alias “Mara” for “Visitor” because the player uses that name.'],
      excluded_names: ['mara vale', 'mara', 'vale'],
      casting: { default: 'bm_daniel', voices: { Narrator: 'bm_fable', GM: 'bf_emma', Iona: 'bf_lily', Visitor: 'bm_george' },
        public_speakers: ['Narrator', 'GM', 'Iona'], default_clone: '', clones: { Narrator: 'studio_test.wav' }, aliases: { Stranger: 'Visitor' }, vocabulary: ['Visitor'] },
      discovered_speakers: [{ name: 'Visitor', role: 'A traveller', first_scene: 2, first_chapter: 'Chapter 2', t0_known: false,
        aliases: ['Stranger'], line: 'May I come in?' }],
    }}));
    await voiceRoom.getByRole('button', { name: 'Suggest cast voices with AI' }).click();
    const consent = page.getByRole('dialog', { name: 'Use remote Casting Director' });
    await consent.getByText(/Send manuscript prose or excerpts, rehearsal notes/).waitFor();
    await consent.getByRole('button', { name: 'Send to model' }).click();
    try {
      await voiceRoom.locator('[data-voice-review]').waitFor({ timeout: 7000 });
    } catch (error) {
      console.error('Casting status:', await desk.locator('[data-fingal-status]').textContent(), 'Dialog:',
        await page.locator('#app-dialog').evaluate(dialog => dialog.open ? dialog.textContent : 'closed'), 'Errors:', errors);
      throw error;
    }
    assert.equal(await voiceRoom.getByRole('region', { name: 'Visitor voice' }).count(), 0);
    const issues = voiceRoom.getByRole('region', { name: 'Casting issues' });
    await issues.getByText(/Mara.*Visitor.*player/).waitFor();
    if (process.env.FINGAL_CAST_SCREENSHOT) await page.screenshot({ path: process.env.FINGAL_CAST_SCREENSHOT });
    await voiceRoom.getByRole('button', { name: 'Discard proposal' }).click();
    assert.equal(await issues.isVisible(), false);
    assert.equal(await voiceRoom.getByRole('region', { name: 'Visitor voice' }).count(), 0);
    await voiceRoom.getByRole('button', { name: 'Suggest cast voices with AI' }).click();
    await consent.getByRole('button', { name: 'Send to model' }).click();
    await issues.waitFor();
    await narrator.getByLabel('Fallback Kokoro voice').selectOption('bm_george');
    await voiceRoom.getByRole('button', { name: 'Apply to cast' }).click();
    await status.getByText(/fresh proposal/).waitFor();
    assert.equal(await narrator.getByLabel('Fallback Kokoro voice').inputValue(), 'bm_george');
    await voiceRoom.getByRole('button', { name: 'Suggest cast voices with AI' }).click();
    await consent.getByRole('button', { name: 'Send to model' }).click();
    await voiceRoom.getByRole('button', { name: 'Apply to cast' }).click();
    const visitor = voiceRoom.getByRole('region', { name: 'Visitor voice' });
    assert.equal(await issues.isVisible(), true);
    await visitor.getByLabel('Aliases').fill('Mara');
    await visitor.getByLabel('Aliases').blur();
    assert.equal(await visitor.getByLabel('Aliases').inputValue(), 'Stranger');
    await visitor.getByLabel('Aliases').fill('Stranger, Traveller');
    await visitor.getByLabel('Aliases').blur();
    await issues.getByRole('button', { name: 'Dismiss casting issues' }).click();
    assert.equal(await issues.isVisible(), false);
    assert.equal(await visitor.getByLabel('Audition text').inputValue(), 'May I come in?');
    assert.equal(await visitor.getByLabel('Known at start').isChecked(), false);
    await visitor.getByText(/First appears in Chapter 2/).waitFor();
    await page.unroute('**/fingal-studio/voices/suggest');
    await notes.fill('## Voice and stance\n\nThe river should sound near.');
    await desk.getByRole('button', { name: 'Mark all chapters as reviewed' }).click();
    await desk.getByText(/Chapter review recorded/).waitFor();
    await desk.getByLabel('Local cartridges folder').fill(exportFolder);
    for (let i = 0; i < 2; i++) {
      const [exported] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/fingal-studio/directory')),
        desk.getByRole('button', { name: 'Export to local cartridges folder' }).click(),
      ]);
      assert(exported.ok(), exported.ok() ? '' : await exported.text());
      await desk.getByText(/Cartridge exported to/).waitFor();
    }
    assert.match(await fs.readFile(path.join(exportFolder, 'untitled_story.fingal', 'bible', 'prep_notes.md'), 'utf8'), /river should sound near/);
    assert.deepEqual(await fs.readFile(path.join(exportFolder, 'untitled_story.fingal', 'audio', 'voices', 'studio_test.wav')), wav);
    const namedSave = page.waitForResponse(response => response.url().endsWith('/project/library-save') && response.request().method() === 'POST');
    await page.keyboard.press('Control+s');
    assert.equal((await namedSave).ok(), true);
    const downloaded = page.waitForEvent('download');
    downloaded.catch(() => {});
    const [downloadResponse] = await Promise.all([
      page.waitForResponse(response => response.url().includes('/fingal-studio/download?')),
      desk.getByRole('button', { name: 'Download .fingal.zip' }).click(),
    ]);
    assert(downloadResponse.ok(), downloadResponse.ok() ? '' : await downloadResponse.text());
    const download = await downloaded;
    assert.equal(download.suggestedFilename(), 'untitled_story.fingal.zip');
    await desk.getByRole('button', { name: 'Back to manuscript' }).click();
    assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), original);
    await page.reload();
    await ready();
    await settings();
    assert.equal(await mode.isChecked(), true);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await studio.click();
    await desk.getByRole('heading', { name: 'Book & Chapters' }).waitFor();
    assert.equal(await desk.getByLabel('Author', { exact: true }).inputValue(), 'Jane Vale');
    assert.equal(await notes.inputValue(), '## Voice and stance\n\nThe river should sound near.');
    assert.equal(await desk.locator('[data-dramaturg-use-defaults]').isVisible(), false);
    assert.equal(await desk.getByLabel('Chapter 1 heading').inputValue(), 'The river');
    assert.equal(await handover.first().getAttribute('aria-pressed'), 'true');
    await voiceRoom.waitFor();
    assert.equal(await narrator.getByLabel('Cloned voice').inputValue(), 'studio_test.wav');
    assert.equal(await visitor.getByLabel('Aliases').inputValue(), 'Stranger, Traveller');
    await page.setViewportSize({ width: 700, height: 850 });
    const stationColumns = await desk.locator('.fingal-stations').evaluate(node => getComputedStyle(node).gridTemplateColumns);
    assert.equal(stationColumns.split(' ').length, 1);
    if (process.env.FINGAL_SCREENSHOT) {
      await voiceRoom.getByRole('heading', { name: 'Voice Casting Room' }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: process.env.FINGAL_SCREENSHOT });
    }
    await settings();
    await mode.uncheck();
    await dialog.getByRole('button', { name: 'Save features' }).click();
    await dialog.getByText(/Features saved/).waitFor();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    assert.equal(await studio.isVisible(), false);
    assert.equal(await desk.isVisible(), false);
    assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), original);
    assert.deepEqual(errors, []);
    console.log('PASS: Fingal mode, Studio progress and timeout recovery, default notes, save and reload, chapter grouping, handover, voices, export and manuscript preservation.');
  } finally {
    await browser.close();
    await fs.rm(exportFolder, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
