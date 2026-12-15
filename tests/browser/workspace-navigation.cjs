/* Exercise navigation through the same save guards as the sidebar controls. */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = process.env.VERWRITY_TEST_URL || 'http://127.0.0.1:8765';
    assert.equal((await (await page.request.get(url + '/__browser_test__')).json()).isolated, true);
    await page.request.post(url + '/__browser_test__/reset');
    await page.goto(url);
    await page.waitForFunction(() => window.verwrityEditor && window.verwrityWiki);
    const jump = page.locator('#jump-dialog');
    const input = jump.getByRole('combobox');
    const options = jump.getByRole('option');
    await page.keyboard.press('Control+k');
    assert(!await jump.isVisible(), 'Leave the project chooser in charge');
    await page.keyboard.press('Escape');
    await page.locator('[data-jump=wiki]').click();
    assert.deepEqual(await options.locator('small').allTextContents(), ['Wiki', 'Wiki']);
    await input.fill('no such entry');
    assert.equal(await options.count(), 0);
    await input.press('Enter');
    assert(await jump.isVisible());
    await input.press('Escape');
    assert(await page.locator('[data-jump=wiki]').evaluate(button => document.activeElement === button));

    await page.locator('[data-panel-toggle=wiki]').click();
    await page.locator('.ProseMirror').focus();
    await page.keyboard.press('Control+k');
    await input.fill('NOTES');
    await input.press('Enter');
    const current = page.locator('[data-wiki-current-page]');
    await current.getByRole('heading', { name: 'Project notes', exact: true }).waitFor();
    await current.getByRole('button', { name: 'Edit page', exact: true }).click();
    const body = page.locator('[data-wiki-page-editor] textarea[name=body]');
    await body.fill('A thought worth keeping.');
    await body.press('Control+k');
    await input.fill('characters');
    await options.first().click();
    await page.locator('#app-dialog [data-app-dialog-cancel]').click();
    assert.equal(await body.inputValue(), 'A thought worth keeping.');
    assert(await body.isVisible(), 'Declining to discard edits leaves the wiki editor open');

    await page.evaluate(() => {
      window.verwrityEditor.setText('A line to come back to.');
      window.dispatchEvent(new Event('verwrity-editor-change'));
    });
    async function changeScene(index) {
      await page.locator('.jump-open').click();
      await jump.locator('[data-scope=scene]').click();
      assert.equal(await options.count(), 3);
      if (index) await input.press('ArrowDown');
      assert.equal(await input.getAttribute('aria-activedescendant'), 'jump-option-' + index);
      await Promise.all([page.waitForNavigation(), input.press('Enter')]);
      await page.waitForFunction(() => window.verwrityEditor && window.verwrityWiki);
      await page.evaluate(() => document.querySelector('#start-dialog')?.close());
    }
    await changeScene(1);
    assert.equal(await page.locator('.scene-row.selected .scene').innerText(), 'The discovery');
    assert.equal(await body.inputValue(), 'A thought worth keeping.');
    await changeScene(0);
    assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), 'A line to come back to.');
    const actions = page.locator('.scene-row.selected summary');
    await actions.click();
    assert(await page.getByRole('button', { name: 'Move Opening down' }).isVisible());
    await page.keyboard.press('Escape');
    assert(await actions.evaluate(button => document.activeElement === button && !button.parentNode.open));

    for (const width of [1024, 390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      for (const menu of await page.locator('.editor-toolbar > .editor-menu').all()) {
        await menu.locator(':scope > summary').click();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const bounds = await menu.locator(':scope > .editor-menu-content').boundingBox();
        const panel = await page.locator('.manuscript').boundingBox();
        assert(bounds.x >= panel.x && bounds.x + bounds.width <= panel.x + panel.width + 1,
          'The menu fits the manuscript at ' + width + 'px');
        await page.keyboard.press('Escape');
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS: keyboard navigation, draft protection, scene actions and narrow menus');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
