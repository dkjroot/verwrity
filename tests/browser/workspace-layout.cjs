/* Viewport sizing and writing modes must never change the author's text. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const screenshotRoot = process.env.VERWRITY_TEST_ARTIFACT_ROOT || fs.mkdtempSync(path.join(os.tmpdir(), 'verwrity-layout-'));
fs.mkdirSync(screenshotRoot, { recursive: true });
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = process.env.VERWRITY_TEST_URL || 'http://127.0.0.1:8765';
    const marker = await page.request.get(`${url}/__browser_test__`);
    assert(marker.ok() && (await marker.json()).isolated, 'Use the isolated browser server');
    await page.request.post(`${url}/__browser_test__/reset`);
    const ready = async () => {
      await page.waitForFunction(() => window.verwrityEditor && document.querySelector('.editor-stage')?.style.getPropertyValue('--view-width'));
      await page.evaluate(() => document.querySelector('#start-dialog')?.close());
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    const fits = async () => {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const bounds = await page.evaluate(() => {
        const viewport = document.querySelector('.editor-viewport');
        return {
          bodyHeight: document.documentElement.scrollHeight, bodyWidth: document.documentElement.scrollWidth,
          height: innerHeight, width: innerWidth,
          editorBottom: viewport.getBoundingClientRect().bottom,
          editorHeight: viewport.clientHeight,
          manuscriptScroll: document.querySelector('.manuscript').scrollHeight - document.querySelector('.manuscript').clientHeight,
        };
      });
      assert(bounds.bodyHeight <= bounds.height + 1, `No outer vertical scrolling: ${JSON.stringify(bounds)}`);
      assert(bounds.bodyWidth <= bounds.width + 1, `No outer horizontal scrolling: ${JSON.stringify(bounds)}`);
      assert(bounds.editorBottom <= bounds.height && bounds.editorHeight > 100, `Editor fits and remains usable: ${JSON.stringify(bounds)}`);
      assert(bounds.manuscriptScroll <= 1, 'The manuscript panel does not need a second scrollbar');
    };
    const layout = async selector => {
      await page.locator('.layout-menu > summary').click();
      await page.locator(selector).click();
    };
    const toggle = key => page.locator(`.writing-actions [data-layout-toggle="${key}"]`).click();
    const toggleMenu = key => layout(`.layout-menu [data-layout-toggle="${key}"]`);
    const reset = async () => {
      if (!await page.locator('.toolbar').isVisible()) await toggle('toolbar');
      await layout('[data-restore-default-layout]');
    };
    const visibility = () => page.evaluate(() => {
      const visible = selector => document.querySelector(selector).getClientRects().length > 0;
      return {
        toolbar: visible('.toolbar'), manuscript: visible('.editor-toolbar'),
        storyboard: visible('#storyboard-panel'), wiki: visible('#wiki-panel'),
        tools: visible('.project-question-dock'), map: visible('.text-overview'),
      };
    });
    await page.goto(url); await ready();
    const layoutState = () => page.evaluate(() => {
      const workspace = document.querySelector('[data-workspace]');
      return {
        mode: workspace.dataset.focusMode,
        typewriter: workspace.dataset.typewriterMode,
        tools: workspace.dataset.toolsHidden,
        toolbar: document.body.dataset.toolbarHidden,
        controls: document.body.dataset.manuscriptControlsHidden,
        panels: ['storyboard', 'wiki'].map(name => ({
          hidden: document.querySelector(`#${name}-panel`).hidden,
          width: document.querySelector(`#${name}-panel`).getBoundingClientRect().width,
          override: workspace.style.getPropertyValue(`--${name}-width`),
        })),
        caretLocked: document.querySelector('[data-caret-movement-toggle]').getAttribute('aria-pressed'),
      };
    });
    const defaultLayout = await layoutState();
    assert.equal(defaultLayout.mode, 'normal', 'Fresh installations start in Normal mode');
    assert.equal(defaultLayout.typewriter, 'false');
    for (const flag of ['tools', 'toolbar', 'controls', 'caretLocked']) {
      assert.equal(defaultLayout[flag], 'false', `Fresh default ${flag} remains disabled`);
    }
    assert(defaultLayout.panels.every(panel => !panel.hidden && !panel.override), 'Fresh defaults show both panels at responsive widths');
    const original = await page.evaluate(() => window.verwrityEditor.getText());
    for (const [width, height] of [[1920, 900], [1920, 720], [1366, 620], [1024, 500], [3840, 2160]]) {
      await page.setViewportSize({ width, height }); await fits();
      assert.equal(await page.locator('.footer').count(), 0, 'The slogan footer is removed');
      assert(await page.locator('#storyboard-panel').isVisible());
      assert(await page.locator('#wiki-panel').isVisible());
      assert.equal(await page.locator('[data-file-operations]').evaluate(button => button.closest('.toolbar') !== null), true);
      await page.screenshot({ path: path.join(screenshotRoot, `layout-${width}x${height}.png`) });
    }
    await page.setViewportSize({ width: 1920, height: 720 });
    await fits();
    assert.equal(await page.locator('[data-footer-toggle]').count(), 0, 'No footer toggle remains');
    await page.evaluate(() => {
      const notice = document.createElement('p');
      notice.className = 'notice'; notice.textContent = 'Layout test notification';
      document.body.prepend(notice);
      const list = document.querySelector('.storyboard ol');
      for (let i = 0; i < 40; i += 1) list.append(list.firstElementChild.cloneNode(true));
    });
    await fits();
    assert.equal(await page.locator('#storyboard-panel').evaluate(panel => panel.scrollHeight > panel.clientHeight), true, 'Long scene lists scroll inside the sidebar');
    await page.evaluate(() => { document.querySelector('.notice').remove(); });
    await page.locator('.view-menu > summary').click();
    await page.locator('[data-view-mode]').selectOption('pages');
    await page.locator('[data-page-layout]').selectOption('single');
    await page.locator('[data-fit-view="width"]').click();
    await page.locator('.view-menu > summary').click();
    await page.locator('[data-panel-toggle="wiki"]').click();
    await fits();
    const beforeToolbar = await visibility();
    await toggleMenu('toolbar'); await fits();
    assert.deepEqual(await visibility(), { ...beforeToolbar, toolbar: false });
    await page.reload(); await ready();
    assert.deepEqual(await visibility(), { ...beforeToolbar, toolbar: false });
    await page.locator('[data-enter-focus]').click();
    await page.locator('[data-exit-focus]').click();
    assert.deepEqual(await visibility(), { ...beforeToolbar, toolbar: false }, 'Normal can also remember a hidden toolbar');
    await page.locator('.writing-actions [data-layout-toggle="toolbar"]').press('Enter');
    assert.deepEqual(await visibility(), beforeToolbar);
    await toggleMenu('manuscript');
    assert.deepEqual(await visibility(), { ...beforeToolbar, manuscript: false });
    assert(await page.locator('[data-save-status]').isVisible());
    await toggleMenu('manuscript');
    await page.locator('[data-focus-toggle]').click();
    await fits();
    assert.equal(await page.locator('[data-workspace]').getAttribute('data-focus-mode'), 'focus');
    const minimal = { toolbar: false, manuscript: false, storyboard: false, wiki: false, tools: false, map: false };
    assert.deepEqual(await visibility(), minimal);
    const focusViewport = page.viewportSize();
    const rerun = page.locator('[data-rerun-analysis]');
    await rerun.evaluate(button => { button.hidden = false; });
    for (const width of [focusViewport.width, 390]) {
      await page.setViewportSize({ ...focusViewport, width });
      const controls = await page.evaluate(() => [
        '.panel-heading .writing-actions', '.focus-scene-navigation',
        '[data-rerun-analysis]',
      ].map(selector => {
        const { left, right, top, height } = document.querySelector(selector).getBoundingClientRect();
        return { left, right, centreY: top + height / 2 };
      }));
      assert(controls.every(control => Math.abs(control.centreY - controls[1].centreY) < 4), 'Focus controls share a single row');
      assert(controls[0].right <= controls[1].left && controls[1].right <= controls[2].left, 'Focus controls fit without overlap');
      assert(controls[2].right <= width, 'Rerun analysis stays within the viewport');
      const icons = page.locator('.panel-heading .writing-actions button:visible');
      assert.equal(await icons.count(), 8);
      assert.equal(await icons.first().getAttribute('aria-label'), 'Exit focus');
      assert.equal(await icons.nth(6).getAttribute('aria-label'), 'Typewriter caret lock');
      assert.equal(await icons.last().getAttribute('aria-label'), 'Save project');
      assert(await icons.evaluateAll(buttons => buttons.every(button =>
        button.title && button.getAttribute('aria-label') && button.querySelector('svg') && !button.innerText.trim())));
      assert.equal(await page.locator('.focus-word-counts').count(), 0, 'Focus has no separate count row');
      await page.waitForFunction(() => {
        const footers = [...document.querySelectorAll('.rm-page-break .rm-page-footer-right')];
        const total = document.querySelector('[data-manuscript-word-count]').textContent;
        return footers.length && footers.every(footer =>
          /^\d+ \/ \d+ \/ \d+ \/ \d+$/.test(footer.textContent.trim()) &&
          footer.querySelector('.verwrity-project-word-count')?.textContent === total);
      });
    }
    await rerun.evaluate(button => { button.hidden = true; });
    await page.setViewportSize(focusViewport);
    assert.equal(await page.locator('.toolbar').isVisible(), false);
    assert.equal(await page.locator('.text-overview').isVisible(), false);
    assert.equal(await page.locator('.project-question-dock').isVisible(), false);
    assert.equal(await page.locator('[data-workspace]').getAttribute('data-typewriter-mode'), 'false');
    await page.evaluate(() => { window.verwrityEditor.focus(); });
    const focusProjectCount = page.locator('.rm-page-footer .verwrity-project-word-count').first();
    const initialProjectCount = Number(await focusProjectCount.textContent());
    await page.keyboard.press('Control+Home');
    await page.keyboard.type('Focus test ');
    assert((await page.evaluate(() => window.verwrityEditor.getText())).startsWith('Focus test '), 'Standard focus allows normal caret navigation');
    await page.waitForFunction(expected => document.querySelector('.rm-page-footer .verwrity-project-word-count')?.textContent === String(expected), initialProjectCount + 2);
    await page.keyboard.press('Control+z');
    assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), original);
    await page.reload(); await ready(); await fits();
    assert.equal(await page.locator('[data-workspace]').getAttribute('data-focus-mode'), 'focus');
    await toggle('manuscript'); await fits();
    assert.deepEqual(await visibility(), { ...minimal, manuscript: true });
    await toggle('toolbar');
    assert.deepEqual(await visibility(), { ...minimal, manuscript: true, toolbar: true });
    const activeColors = await page.evaluate(() => {
      const focus = getComputedStyle(document.querySelector('[data-focus-toggle]'));
      const fit = getComputedStyle(document.querySelector('[data-fit-view="width"]'));
      return { focus: focus.color, fit: fit.color, border: focus.borderTopColor };
    });
    assert.equal(activeColors.focus, activeColors.fit, 'Focus uses the existing active orange');
    assert.equal(activeColors.border, activeColors.fit);
    await page.locator('.view-menu').evaluate(el => { el.open = true; });
    const fontSize = page.locator('[data-manuscript-setting="font_size"]');
    const originalSize = await fontSize.inputValue();
    const originalRenderedSize = await page.locator('.ProseMirror').evaluate(editor => parseFloat(getComputedStyle(editor).fontSize));
    const changedSize = originalSize === '18' ? '20' : '18';
    await fontSize.selectOption(changedSize);
    assert.equal(await fontSize.inputValue(), changedSize, 'Text size can be changed in restored Focus Mode');
    await page.waitForFunction(size => parseFloat(getComputedStyle(document.querySelector('.ProseMirror')).fontSize) !== size, originalRenderedSize);
    await fontSize.selectOption(originalSize);
    await page.locator('.view-menu').evaluate(el => { el.open = false; });
    await page.screenshot({ path: path.join(screenshotRoot, 'layout-focus-restored.png') });
    await page.reload(); await ready(); await fits();
    // Regression: hiding the main toolbar in Focus must not hide it in Normal.
    await toggleMenu('toolbar');
    await page.locator('[data-exit-focus]').click();
    assert.deepEqual(await visibility(), beforeToolbar);
    await page.locator('[data-focus-toggle]').click();
    assert.deepEqual(await visibility(), { ...minimal, manuscript: true });
    await toggle('tools');
    await toggle('wiki');
    const custom = { ...minimal, manuscript: true, tools: true, map: true, wiki: true };
    assert.deepEqual(await visibility(), custom);
    const lock = page.locator('[data-caret-movement-toggle]');
    for (const state of ['true', 'false', 'true']) {
      await lock.click();
      assert.equal(await lock.getAttribute('aria-pressed'), state);
      assert.equal(await page.locator('[data-workspace]').getAttribute('data-typewriter-mode'), state);
      assert.deepEqual(await visibility(), custom, 'Locking the caret leaves all five choices alone');
    }
    await page.locator('[data-exit-focus]').click();
    assert.deepEqual(await visibility(), beforeToolbar);
    assert.equal(await page.locator('[data-workspace]').getAttribute('data-typewriter-mode'), 'false');
    await page.reload(); await ready();
    await page.locator('[data-focus-toggle]').click();
    assert.deepEqual(await visibility(), custom);
    assert.equal(await lock.getAttribute('aria-pressed'), 'true');
    await page.setViewportSize({ width: 1920, height: 900 });
    await toggle('toolbar');
    const unrelatedPreferences = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key !== 'verwrity-workspace-layout-v1')));
    await page.locator('.layout-menu > summary').click();
    await page.locator('[data-restore-default-layout]').press('Enter');
    await fits();
    assert.deepEqual(await layoutState(), defaultLayout);
    assert.equal(await page.evaluate(() => localStorage.getItem('verwrity-workspace-layout-v1')), null);
    assert.deepEqual(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key !== 'verwrity-workspace-layout-v1'))), unrelatedPreferences);
    assert(await page.locator('.layout-menu > summary').evaluate(el => document.activeElement === el));
    await page.reload(); await ready();
    assert.deepEqual(await layoutState(), defaultLayout);
    assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), original);
    await page.locator('[data-focus-toggle]').click();
    assert.deepEqual(await visibility(), minimal);
    assert.equal(await lock.getAttribute('aria-pressed'), 'false');
    await page.locator('[data-exit-focus]').click();

    // A mouse drag and keyboard resizing must survive reload without consuming
    // the manuscript's minimum width or reviving pre-reset focus preferences.
    const sidebar = page.locator('#storyboard-panel');
    const beforeDrag = (await sidebar.boundingBox()).width;
    const splitter = await page.locator('[data-column-resizer="storyboard"]').boundingBox();
    await page.mouse.move(splitter.x + splitter.width / 2, splitter.y + 40);
    await page.mouse.down();
    await page.mouse.move(splitter.x + splitter.width / 2 + 48, splitter.y + 40, { steps: 4 });
    await page.mouse.up();
    assert(Math.abs((await sidebar.boundingBox()).width - beforeDrag - 48) <= 1, 'Dragging resizes the intended panel');
    await page.locator('[data-column-resizer="wiki"]').focus();
    const wikiBefore = (await page.locator('#wiki-panel').boundingBox()).width;
    await page.keyboard.press('ArrowLeft');
    assert(Math.abs((await page.locator('#wiki-panel').boundingBox()).width - wikiBefore - 16) <= 1, 'Keyboard resizing uses the right-hand panel direction');
    const resized = await layoutState();
    await page.reload(); await ready(); await fits();
    assert.deepEqual(await layoutState(), resized, 'Both custom widths persist after reload');
    await page.locator('[data-focus-toggle]').click();
    await toggle('wiki');
    await page.locator('[data-column-resizer="wiki"]').press('ArrowLeft');
    await page.locator('[data-exit-focus]').click();
    assert.deepEqual(await layoutState(), resized, 'Resizing in Focus preserves Normal widths');
    await page.locator('[data-focus-toggle]').click();
    await toggle('wiki');
    await page.locator('[data-exit-focus]').click();
    for (let step = 0; step < 80; step += 1) await page.locator('[data-column-resizer="storyboard"]').press('ArrowRight');
    await fits();
    assert((await page.locator('.manuscript').boundingBox()).width >= 359, 'Resizing leaves space for the manuscript');
    await layout('.layout-menu [data-restore-default-layout]');
    await fits();
    assert.deepEqual(await layoutState(), defaultLayout, 'Reset clears custom widths in Normal mode');

    // Leaving Focus on mobile must return to the stacked page,
    // where document scrolling is intentional and horizontal overflow is not.
    for (const [width, height] of [[760, 600], [390, 700]]) {
      await page.setViewportSize({ width, height });
      await page.locator('[data-focus-toggle]').click(); await fits();
      await page.locator('[data-exit-focus]').click();
      const stacked = await page.evaluate(() => {
        const panelNames = ['.manuscript', '#storyboard-panel', '#wiki-panel'];
        const panels = panelNames.map(name => {
          const box = document.querySelector(name).getBoundingClientRect();
          return { top: box.top, bottom: box.bottom, width: box.width };
        });
        return { panels, width: document.querySelector('[data-workspace]').clientWidth,
          pageWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth,
          pageHeight: document.documentElement.scrollHeight, viewportHeight: innerHeight };
      });
      assert(stacked.panels.every(panel => Math.abs(panel.width - stacked.width) <= 1), 'Mobile panels use the full available width');
      assert(stacked.panels[1].top >= stacked.panels[0].bottom && stacked.panels[2].top >= stacked.panels[1].bottom, 'Mobile restores manuscript, storyboard, and wiki as a stack');
      assert(stacked.pageWidth <= stacked.viewportWidth + 1, 'Restored mobile layout has no horizontal document scroll');
      assert(stacked.pageHeight > stacked.viewportHeight, 'The restored stack can scroll as an ordinary mobile page');
      assert.equal(await page.locator('[data-column-resizer="storyboard"]').isVisible(), false);
      assert.equal(await page.locator('[data-column-resizer="wiki"]').isVisible(), false);
    }
    await page.setViewportSize({ width: 1920, height: 900 }); await fits();

    // A hidden heading must not conceal a failed save or its retry action.
    // Reset while a draft is unsaved must preserve the live text as well.
    const saveRoute = '**/scene/*/text';
    let acceptSaves = false;
    await page.route(saveRoute, route => acceptSaves ? route.continue() : route.fulfill({ status: 503, body: 'Unavailable' }));
    for (const mode of ['normal', 'standard-focus', 'typewriter']) {
      if (mode === 'normal') {
        await toggleMenu('manuscript');
        await toggleMenu('toolbar');
      } else {
        await page.locator('[data-focus-toggle]').click();
        if (mode === 'typewriter') await lock.click();
      }
      acceptSaves = false;
      const draft = `${original}\nUnsaved ${mode} layout draft.`;
      const saved = await page.evaluate(async text => {
        window.verwrityEditor.setText(text);
        window.dispatchEvent(new CustomEvent('verwrity-editor-change'));
        return window.verwritySaveActiveScene();
      }, draft);
      assert.equal(saved, false);
      // A focus change can already have started a retry. Wait for the
      // simulated outage to reach the UI before checking the retry control.
      await page.waitForFunction(() => document.querySelector('[data-save-status]').dataset.state === 'error',
        null, { timeout: 5000 });
      assert.equal(await page.locator('[data-save-status]').getAttribute('data-state'), 'error');
      assert(await page.locator('[data-save-status]').isVisible(), `${mode} exposes save failure feedback`);
      assert(await page.locator('[data-retry-save]').isVisible(), `${mode} exposes the retry action`);
      await fits();
      acceptSaves = true;
      await page.locator('[data-retry-save]').click();
      await page.waitForFunction(() => document.querySelector('[data-save-status]').dataset.state === 'saved');
      assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), draft, `${mode} retry works while its controls remain hidden`);
      let expectedDraft = draft;
      if (mode === 'typewriter') {
        expectedDraft += ' Still unsaved.';
        acceptSaves = false;
        assert.equal(await page.evaluate(async text => {
          window.verwrityEditor.setText(text);
          window.dispatchEvent(new CustomEvent('verwrity-editor-change'));
          return window.verwritySaveActiveScene();
        }, expectedDraft), false);
      }
      await reset();
      assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), expectedDraft, 'Reset keeps live manuscript edits, including an unsaved draft');
      if (mode === 'typewriter') {
        await page.waitForFunction(() => document.querySelector('[data-save-status]').dataset.state === 'error');
        acceptSaves = true;
        await page.locator('[data-retry-save]').click();
        await page.waitForFunction(() => document.querySelector('[data-save-status]').dataset.state === 'saved');
      }
      await page.reload(); await ready(); await fits();
      assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), expectedDraft, 'Retry persists the draft through reload');
      await page.evaluate(async text => {
        window.verwrityEditor.setText(text);
        window.dispatchEvent(new CustomEvent('verwrity-editor-change'));
        await window.verwritySaveActiveScene();
      }, original);
    }
    await page.unroute(saveRoute);
    assert.deepEqual(errors, []);

    const legacyPage = await browser.newPage({ viewport: { width: 1920, height: 900 } });
    await legacyPage.addInitScript(() => localStorage.setItem('verwrity-workspace-layout-v1', JSON.stringify({
      typewriterMode: false, preferredFocus: 'typewriter', toolbarHidden: true, maximized: false,
      normalPanels: { storyboard: true, wiki: false },
      typewriterPanels: { storyboard: false, wiki: true },
    })));
    await legacyPage.goto(url);
    await legacyPage.waitForFunction(() => Boolean(window.verwrityEditor));
    await legacyPage.evaluate(() => document.querySelector('#start-dialog')?.close());
    if (await legacyPage.locator('[data-recovery-dialog]').isVisible()) {
      await legacyPage.locator('[data-recovery-dialog] button').filter({ hasText: 'Continue recovered draft' }).click();
      await legacyPage.waitForFunction(() => !document.querySelector('[data-recovery-dialog]'));
      await legacyPage.waitForFunction(() => Boolean(window.verwrityEditor));
    }
    assert(await legacyPage.locator('.toolbar').isVisible(), 'Retired global toolbar flags do not leak into Normal');
    await legacyPage.locator('[data-focus-toggle]').click();
    assert.equal(await legacyPage.locator('[data-caret-movement-toggle]').getAttribute('aria-pressed'), 'true');
    assert(await legacyPage.locator('#storyboard-panel').isVisible(), 'Older Typewriter panel preferences survive migration');
    assert.equal(await legacyPage.locator('#wiki-panel').isVisible(), false);
    await legacyPage.locator('[data-exit-focus]').click();
    assert.equal(await legacyPage.locator('#storyboard-panel').isVisible(), false, 'Older normal panel preferences also survive');
    assert(await legacyPage.locator('#wiki-panel').isVisible());
    await legacyPage.close();
    console.log('PASS: viewport fit, footer/bars, focus/typewriter restoration, default reset, resizing/reload, stacked mobile, hidden save failure/retry, unsaved text safety, and 4K layout');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
