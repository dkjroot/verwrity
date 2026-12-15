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
    const notes = desk.getByLabel('GM rehearsal notes (Markdown)');
    await notes.fill('## Voice and stance\n\nThe river should sound near.');
    await desk.getByRole('button', { name: 'Mark all chapters current' }).click();
    await desk.getByText(/Chapter status updated/).waitFor();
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
    assert.equal(await desk.getByLabel('Chapter 1 heading').inputValue(), 'The river');
    assert.equal(await handover.first().getAttribute('aria-pressed'), 'true');
    await page.setViewportSize({ width: 700, height: 850 });
    const stationColumns = await desk.locator('.fingal-stations').evaluate(node => getComputedStyle(node).gridTemplateColumns);
    assert.equal(stationColumns.split(' ').length, 1);
    if (process.env.FINGAL_SCREENSHOT) await page.screenshot({ path: process.env.FINGAL_SCREENSHOT });
    await settings();
    await mode.uncheck();
    await dialog.getByRole('button', { name: 'Save features' }).click();
    await dialog.getByText(/Features saved/).waitFor();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    assert.equal(await studio.isVisible(), false);
    assert.equal(await desk.isVisible(), false);
    assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), original);
    assert.deepEqual(errors, []);
    console.log('PASS: Fingal mode, studio save and reload, chapter grouping, handover, narrow layout, download and manuscript preservation.');
  } finally {
    await browser.close();
    await fs.rm(exportFolder, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
