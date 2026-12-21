// "Done" speaks (Dec 2026): after customising a made-to-order piece, tapping Done in Make it yours describes the
// finished piece once, in the voice last chosen (else the first). Tapping Done again with nothing changed stays quiet;
// a new choice and Done describes the new piece. Escape closes without speaking.
// Needs the app running: AMES_APP_URL=http://localhost:3100 node scripts/test-done-voice-browser.mjs
import assert from 'node:assert/strict';
import { chromium } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL || 'http://localhost:3100';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  sessionStorage.setItem('ames_intro_seen', '1');
  // record what the device voices would say (no studio voices are set up locally)
  window.__said = [];
  const s = window.speechSynthesis;
  s.speak = u => { window.__said.push({ text: u.text, pitch: u.pitch }); };
  s.cancel = () => {};
  window.Audio = class { constructor(src) { window.__said.push({ src }); } play() { return Promise.resolve(); } pause() {} };
});
await page.goto(base + '/app'); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
page.setDefaultTimeout(20000);
const sheet = page.locator('[data-make-it-yours-sheet]');
const said = () => page.evaluate(() => window.__said);
const done = () => sheet.getByRole('button', { name: 'Done' }).evaluate(b => b.click());
const makeItYours = async () => { const show = page.getByRole('button', { name: 'Show details' }); if (await show.count()) await show.first().evaluate(b => b.click()); await page.getByRole('button', { name: 'Make it yours' }).evaluate(b => b.click()); await sheet.waitFor(); };
const pick = async (label, value) => { await sheet.locator('fieldset', { has: page.locator('legend', { hasText: label }) }).locator('button', { hasText: new RegExp(`^${value}$`) }).evaluate(b => b.click()); };

await page.locator('[data-category-menu]').waitFor({ timeout: 60000 });
await page.locator('[data-design-tile="R1"]').evaluate(b => b.click());
await page.locator('[data-piece-voice-button]').first().waitFor({ state: 'attached' });

await makeItYours(); await pick('Metal', 'Platinum'); await done();
let s = await said();
assert.equal(s.length, 1, 'Done describes the piece once');
assert.match(s[0].text, /platinum/i, 'it describes the piece as customised');

await makeItYours(); await done();
assert.equal((await said()).length, 1, 'Done with nothing changed stays quiet');

// the customer picks the third voice; the next Done uses it
await page.locator('[data-piece-voice-button]').nth(2).evaluate(b => b.click());
await page.locator('[data-piece-voice-button]').nth(2).evaluate(b => b.click());   // stop it again
const before = (await said()).length;
await makeItYours(); await pick('Metal', '18k rose gold'); await done();
s = await said();
assert.equal(s.length, before + 1, 'a new choice and Done: described once more');
assert.match(s.at(-1).text, /rose gold/i);
assert.ok(Math.abs(s.at(-1).pitch - 0.7) < 1e-3, 'in the voice the customer last chose');

await makeItYours(); await pick('Metal', '18k yellow gold'); await page.keyboard.press('Escape');
assert.equal((await said()).length, before + 1, 'Escape closes without speaking');

assert.deepEqual(errors, []);
await browser.close();
console.log('ok — Done describes the customised piece once');
