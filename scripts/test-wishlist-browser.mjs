// The wishlist in the browser (Dec 2026): every customised version a customer hearts is kept as its own item, changing
// the choices afterwards never rewrites a saved one, it survives a reload, and opening it from the wishlist brings the
// piece back exactly as customised (a made-to-order design and a Boutique piece). The category row is one Category
// button with a list. Needs the app running: AMES_APP_URL=http://localhost:3100 node scripts/test-wishlist-browser.mjs
import assert from 'node:assert/strict';
import { chromium } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL || 'http://localhost:3100';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => sessionStorage.setItem('ames_intro_seen', '1'));
await page.goto(base + '/app'); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
let n = 0; const step = label => console.log(`# ${++n} ${label}`);
page.setDefaultTimeout(20000);
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('ames-wishlist') || '[]'));
const category = async name => { await page.locator('[data-category-menu]').evaluate(b => b.click()); await page.locator('[data-category-list] button', { hasText: new RegExp(`^${name}$`) }).evaluate(b => b.click()); };
const sheet = page.locator('[data-make-it-yours-sheet]');
// a piece's choices sit in its folded details: show them, then open Make it yours
// (pressed in the page: a headless browser redraws the 3D after a change slowly, and a pointer click waits on it)
const done = () => sheet.getByRole('button', { name: 'Done' }).evaluate(b => b.click());
const makeItYours = async () => { const show = page.getByRole('button', { name: 'Show details' }); if (await show.count()) await show.first().evaluate(b => b.click()); await page.getByRole('button', { name: 'Make it yours' }).evaluate(b => b.click()); await sheet.waitFor(); };
const pick = async (label, value) => { await sheet.locator('fieldset', { has: page.locator('legend', { hasText: label }) }).locator('button', { hasText: new RegExp(`^${value}$`) }).evaluate(b => b.click()); };

step('category list');
// the category list: closed, opens, picks, closes
await page.locator('[data-category-menu]').waitFor({ timeout: 60000 });
assert.equal(await page.locator('[data-category-list]').isHidden(), true);
await page.locator('[data-category-menu]').evaluate(b => b.click());
assert.equal(await page.locator('[data-category-menu]').getAttribute('aria-expanded'), 'true');
assert.deepEqual(await page.locator('[data-category-list] button').allTextContents(), ['Rings', 'Earrings', 'Necklaces', 'Bracelets', 'Watches', 'Collections', 'Accessories', 'Kids', 'Seniors']);
await page.keyboard.press('Escape'); assert.equal(await page.locator('[data-category-list]').isHidden(), true);

step('design versions');
// a made-to-order design: two versions hearted, then a third change that is not hearted
await page.locator('[data-design-tile="R1"]').evaluate(b => b.click());
await makeItYours();
await pick('Metal', '18k yellow gold');
await done();
const heart = page.locator('[data-boutique-detail], [data-design-detail], main').locator('[data-wish-heart^="design:R1#"]').first();
await heart.evaluate(b => b.click());
await makeItYours(); await pick('Metal', 'Platinum'); await done();
assert.equal(await heart.getAttribute('aria-pressed'), 'false', 'a new configuration is a new, unsaved version');
await heart.evaluate(b => b.click());
await makeItYours(); await pick('Metal', '18k rose gold'); await done();
let list = await stored();
assert.equal(list.filter(w => w.code === 'R1').length, 2, 'both hearted versions are kept');
assert.deepEqual(list.filter(w => w.code === 'R1').map(w => w.choice.metal), ['Platinum', '18k yellow gold'], 'changing choices afterwards rewrites neither');

step('boutique piece');
// a Boutique piece, customised and hearted
await category('Rings');
await page.locator('[data-boutique-tile="demo-pave-solitaire"]').evaluate(b => b.click());
await makeItYours();
await sheet.locator('details', { hasText: 'Metal' }).locator('summary').evaluate(b => b.click());
await sheet.getByRole('group', { name: 'Metal' }).getByRole('button', { name: 'Gold', exact: true }).evaluate(b => b.click());
await done();
await page.locator('[data-wish-heart^="piece:demo-pave-solitaire#"]').first().evaluate(b => b.click());
list = await stored();
const piece = list.find(w => w.code === 'demo-pave-solitaire');
assert.equal(piece?.choice?.metal, 'gold', 'the Boutique piece keeps its choices');

step('reload and reopen');
// it survives a reload, and the wishlist opens each version as it was saved
await page.reload(); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
await page.locator('[data-wishlist-tab]').evaluate(b => b.click());
await page.locator('[data-wish-item]').first().waitFor();
assert.equal(await page.locator('[data-wish-item]').count(), 3);
await page.locator(`[data-wish-item="${piece.id}"] button`).first().evaluate(b => b.click());
await makeItYours();
assert.match(await sheet.locator('details', { hasText: 'Metal' }).locator('summary').textContent(), /Gold/, 'the Boutique piece reopens in gold');
await done();
await page.locator('[data-wishlist-tab]').evaluate(b => b.click());
const yellow = list.find(w => w.code === 'R1' && w.choice.metal === '18k yellow gold');
await page.locator(`[data-wish-item="${yellow.id}"] button`).first().evaluate(b => b.click());
await makeItYours();
assert.equal(await sheet.locator('fieldset', { has: page.locator('legend', { hasText: 'Metal' }) }).locator('button[aria-pressed="true"]').textContent(), '18k yellow gold', 'the design reopens in yellow gold');
await done();

step('tile heart');
// the heart on a tile is filled while any version is saved, and removes them all
await category('Rings');
const tileHeart = page.locator('[data-design-tile="R1"]').locator('xpath=..').locator('[data-wish-heart]');
assert.equal(await tileHeart.getAttribute('aria-pressed'), 'true');
await tileHeart.evaluate(b => b.click());
assert.equal((await stored()).filter(w => w.code === 'R1').length, 0);

assert.deepEqual(errors, []);
await browser.close();
console.log('PASS: each customised version is saved on its own, survives a reload and reopens as saved; tile hearts remove every version; the Category list works');
