// The app's fourth page (Dec 2026). It was the read-only Auction room until the rough-gemstone Catalogue replaced it
// (ea2b101, Nov 2026): the Gemstones page. This checks the four pages, the Gemstones gallery, a stone's detail and its
// hand-over to SAME, and moving between pages with the keys, on desktop Chrome and the iPhone profile.
//   AMES_APP_URL=http://localhost:3100 node scripts/test-auction-browser.mjs
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { devices, launchMobile, launchDesktop, openApp } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL ?? 'http://127.0.0.1:3000';
const output = process.env.AMES_QA_DIR ?? join(tmpdir(), 'ames-gemstones-qa');
await mkdir(output, { recursive: true });
const results = [];
for (const mobile of [false, true]) {
  const browser = await (mobile ? launchMobile() : launchDesktop());
  try {
    const page = await browser.newPage(mobile ? devices['iPhone 13'] : { viewport: { width: 1440, height: 1000 } });
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/chats', route => route.fulfill({ json: [] }));
    await openApp(page, base, 3);
    // four pages, in this order
    assert.deepEqual(await page.locator('[data-page-tab]').evaluateAll(b => b.map(x => x.textContent.replace(/^\d+\s*/, '').trim())), ['Boutique', 'Chat', 'Videos', 'Gemstones']);
    assert.equal(await page.locator('[data-panel]').count(), 4);
    assert.equal(await page.locator('[data-page-tab="3"]').getAttribute('aria-current'), 'page');
    // the gallery: the house's stones, each a button that opens it
    const gallery = page.locator('[data-panel="3"] [data-gemstone-gallery]'); await gallery.waitFor({ timeout: 60000 });
    const stones = gallery.locator('button.ames-stone-option'); await stones.first().waitFor({ timeout: 60000 });
    const count = await stones.count(); assert.ok(count > 5, 'the gallery shows the stones: ' + count);
    await stones.first().scrollIntoViewIfNeeded(); await stones.first().click();
    // a stone opens its detail (a loose stone's page, or a stone with its settings): both name it and offer Ask SAME
    const detail = page.locator('[data-panel="3"]'); const ask = detail.locator('button[aria-label^="Ask SAME about"]').first();
    await ask.waitFor({ state: 'attached', timeout: 60000 });
    // the stone's choices and Ask SAME sit in its details, opened from the chevron (as in the Boutique)
    if (!(await ask.isVisible())) { const show = detail.locator('button[aria-label="Show details"]').first(); if (await show.count()) await show.click(); await ask.waitFor({ timeout: 30000 }); }
    const name = (await ask.getAttribute('aria-label')).replace(/^Ask SAME about /i, '').trim(); assert.ok(name, 'the detail names the stone');
    await page.screenshot({ path: join(output, `gemstone-${mobile ? 'mobile' : 'desktop'}.png`) });
    // Ask SAME carries the stone to the chat, a question ready to send
    await ask.scrollIntoViewIfNeeded(); await ask.click();
    await page.locator('[data-panel="1"]:not([hidden])').waitFor({ timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector('[data-panel="1"] [data-chat-input]')?.value ?? '').length > 0);
    const draft = await page.locator('[data-panel="1"] [data-chat-input]').inputValue();
    assert.ok(draft.includes(name) || /gemstone|stone/i.test(draft), 'the question is about the stone: ' + draft);
    // the keys turn the pages (outside a text field)
    await page.locator('[data-panel="1"] [data-chat-input]').evaluate(input => input.blur());
    await page.keyboard.press('ArrowRight'); await page.waitForFunction(() => document.querySelector('[data-page-tab="2"]')?.getAttribute('aria-current') === 'page');
    await page.keyboard.press('ArrowLeft'); await page.waitForFunction(() => document.querySelector('[data-page-tab="1"]')?.getAttribute('aria-current') === 'page');
    assert.deepEqual(errors, []);
    results.push({ browser: mobile ? 'iPhone profile' : 'Chrome desktop', stones: count, stone: name, draft, errors });
    console.log('ok: the Gemstones page, a stone and its hand-over to SAME, page keys: ' + results.at(-1).browser);
  } finally { await browser.close(); }
}
await writeFile(join(output, 'results.json'), JSON.stringify(results, null, 2));
console.log('PASS: the fourth page (Gemstones) on desktop and phone. ' + output);
