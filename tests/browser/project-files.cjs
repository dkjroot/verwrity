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
    const legacy = await (await page.request.get(url + '/__browser_test__/wiki_legacy_archive')).body();
    const startup = page.locator('#start-dialog');
    const original = await page.locator('[data-workspace]').getAttribute('data-project-id');
    await startup.locator('input[type=file]').setInputFiles({
      name: 'My old backup.verwrity.zip', mimeType: 'application/zip', buffer: legacy,
    });
    const open = startup.getByRole('button', {name:'Import',exact:true});
    await open.click();
    await page.getByText('Upgrade this project?', {exact:true}).waitFor();
    assert.match(await page.locator('[data-app-dialog-message]').textContent(), /My old backup.*version 3.*version 12/);
    await page.click('[data-app-dialog-cancel]');
    assert.equal(await page.locator('[data-workspace]').getAttribute('data-project-id'), original);
    await open.click();
    await page.getByRole('button', {name:'Upgrade and open a copy'}).click();
    await page.waitForFunction(() => document.querySelector('.project-name')?.textContent.endsWith('- upgraded'));
    assert.notEqual(await page.locator('[data-workspace]').getAttribute('data-project-id'), original);
    assert(await page.locator('#project-library option').filter({hasText:'- upgraded'}).count());
    await page.request.post(url + '/__browser_test__/reset');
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
    const projectFile = page.locator('#project-file');
    const importProject = page.locator('#file-dialog form[action$="/project/open"] button');
    await projectFile.setInputFiles({name:'backup.zip', mimeType:'application/zip', buffer:legacy});
    await importProject.click();
    await page.getByRole('button', {name:'Upgrade and open a copy'}).waitFor();
    await page.click('[data-app-dialog-cancel]');
    assert.equal(await page.locator('.project-name').textContent(), title);
    const existing = await page.locator('[data-workspace]').getAttribute('data-project-id');
    await projectFile.setInputFiles({name:'Renamed.zip', mimeType:'application/zip',
      buffer:await require('node:fs/promises').readFile(await download.path())});
    await importProject.click();
    await page.getByText('This project already exists', {exact:true}).waitFor();
    assert.equal(await page.locator('[data-app-dialog-alternative]').isVisible(), false);
    await page.click('[data-app-dialog-cancel]');
    assert.equal(await page.locator('[data-workspace]').getAttribute('data-project-id'), existing);
    await importProject.click();
    await page.getByRole('button', {name:'Open a separate copy'}).click();
    await page.waitForFunction(value => document.querySelector('.project-name')?.textContent === value, 'Copy of ' + title);
    await page.waitForFunction(() => window.verwrityEditor);
    assert.notEqual(await page.locator('[data-workspace]').getAttribute('data-project-id'), existing);
    assert.deepEqual(await page.locator('#project-library option').allTextContents(), ['Choose a saved project', title, 'Copy of ' + title]);
    await importer.click();
    const file = page.getByLabel('Manuscript file');
    const importButton = page.getByRole('button', { name: 'Import manuscript', exact: true });
    await file.setInputFiles({ name: 'bad.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('invalid document') });
    await importButton.click();
    await page.getByText(/Choose a readable, unencrypted Word/).waitFor();
    await page.locator('#app-dialog').getByRole('button', { name: /OK|Continue|Close/i }).last().click();
    assert.equal(await page.locator('.project-name').textContent(), 'Copy of ' + title);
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
    console.log('PASS: backup upgrade, cancellation, current ZIP import, saved-project labels, portable export and manuscript import.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
