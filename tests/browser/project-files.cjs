// Saved-project labels and portable download filenames stay independent.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    const url = process.env.VERWRITY_TEST_URL || 'http://127.0.0.1:8765';
    const marker = await page.request.get(`${url}/__browser_test__`);
    assert(marker.ok() && (await marker.json()).isolated);
    await page.request.post(`${url}/__browser_test__/reset`);
    await page.goto(url);
    await page.waitForFunction(() => window.verwrityEditor);
    await page.evaluate(() => document.querySelector('#start-dialog')?.close());
    await page.click('[data-file-operations]');
    const title = 'A story.v';
    const filename = `${title}.verwrity.zip`;
    await page.fill('#project-title', title);
    await page.click('#save-project-form button[type="submit"]');
    await page.waitForFunction(value => document.querySelector('.project-name')?.textContent === value, title);
    await page.evaluate(() => document.querySelector('#start-dialog')?.close());
    await page.click('[data-file-operations]');
    assert.equal(await page.locator('#project-library option').last().textContent(), title);
    assert.equal(await page.locator('#project-library option').last().getAttribute('value'), filename);
    const downloadPending = page.waitForEvent('download');
    await page.click('#export-project-form button[type="submit"]');
    const download = await downloadPending;
    assert.equal(download.suggestedFilename(), filename);
    await page.screenshot({ path: '.test-runtime/project-files.png' });

    const importer = page.locator('[data-file-operations]');
    await page.evaluate(() => document.querySelector('#file-dialog')?.close());
    await importer.click();
    const file = page.getByLabel('Manuscript file');
    const importButton = page.getByRole('button', { name: 'Import manuscript', exact: true });
    await file.setInputFiles({ name: 'bad.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('invalid document') });
    await importButton.click();
    await page.getByText(/Choose a readable, unencrypted Word/).waitFor();
    await page.locator('#app-dialog').getByRole('button', { name: /OK|Continue|Close/i }).last().click();
    assert.equal(await page.locator('.project-name').textContent(), title);
    await file.setInputFiles({ name: 'Test book.md', mimeType: 'text/markdown',
      buffer: Buffer.from('# Opening chapter\n\nA key lies on the mat.\n\n----\n\nThe door opens.\n\n# The river\n\nThe rain falls.') });
    await page.getByLabel('Project name (optional)').fill('Imported book');
    await Promise.all([
      page.waitForFunction(() => document.querySelector('.project-name')?.textContent === 'Imported book'),
      importButton.click(),
    ]);
    await page.waitForFunction(() => window.verwrityEditor?.getText() === 'A key lies on the mat.');
    assert.deepEqual(await page.locator('.storyboard .scene').allTextContents(), ['Opening chapter · 1', 'Opening chapter · 2', 'The river']);
    assert.equal(await page.getByRole('button', { name: 'Fingal Studio', exact: true }).isVisible(), false);
    console.log('PASS: saved-project labels, portable export, safe manuscript import and three ordered scenes.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
