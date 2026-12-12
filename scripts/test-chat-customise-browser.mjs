// Customising through the chat, in the browser (Dec 2026): the customer describes a piece in words, the chat shows it
// as one of the house designs with those choices at once (even with SAME unreachable), a follow-up changes it, the
// heart saves that version, and "See it in 3D" opens it in the Boutique exactly so.
// AMES_APP_URL=http://localhost:3100 node scripts/test-chat-customise-browser.mjs
import assert from 'node:assert/strict';
import { chromium } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL || 'http://localhost:3100';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
page.setDefaultTimeout(30000);
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => sessionStorage.setItem('ames_intro_seen', '1'));
await page.goto(base + '/app'); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
// buttons are pressed in the page: a headless browser redraws the 3D slowly and a pointer click waits on it
const press = locator => locator.first().evaluate(b => b.click());
await press(page.locator('[data-page-tab="1"]'));
const box = page.locator('[data-panel="1"]:not([hidden]) [data-chat-input]').first();
const send = async text => { await box.fill(text); await box.press('Enter'); };

await send('I would like a halo ring in rose gold with a ruby, size 7');
const card = page.locator('[data-chat-design]').last();
await card.waitFor();
assert.equal(await card.getAttribute('data-chat-design'), 'R2');
let choices = await card.locator('[data-chat-design-choices]').textContent();
assert.match(choices, /18k rose gold/); assert.match(choices, /Ruby/); assert.match(choices, /\bN\b/);
// the stage shows the piece being designed, live
await page.locator('[data-chat-design-stage="R2"]').waitFor();

await send('make it platinum, with sapphires around the ruby');
await page.locator('[data-chat-design]').nth(1).waitFor();
choices = await page.locator('[data-chat-design]').last().locator('[data-chat-design-choices]').textContent();
assert.match(choices, /Platinum/); assert.match(choices, /Ruby/); assert.match(choices, /Sapphire/);
assert.doesNotMatch(choices, /rose gold/);

// an ordinary question is not a design
const before = await page.locator('[data-chat-design]').count();
await send('how long does delivery take?');
await page.waitForTimeout(1500);
assert.equal(await page.locator('[data-chat-design]').count(), before);

// save this version, then see it in 3D in the Boutique
await press(page.locator('[data-chat-design]').last().locator('[data-wish-heart]'));
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ames-wishlist') || '[]'));
assert.equal(saved[0].code, 'R2'); assert.equal(saved[0].choice.metal, 'Platinum'); assert.equal(saved[0].choice.side, 'Sapphire');
await press(page.locator('[data-chat-design]').last().locator('[data-chat-design-open]'));
await page.locator('[data-design-detail="R2"]').waitFor();
const show = page.getByRole('button', { name: 'Show details' }); if (await show.count()) await press(show);
await press(page.getByRole('button', { name: 'Make it yours' }));
const sheet = page.locator('[data-make-it-yours-sheet]');
const pressed = async label => sheet.locator('fieldset', { has: page.locator('legend', { hasText: label }) }).locator('button[aria-pressed="true"]').textContent();
assert.equal(await pressed('Metal'), 'Platinum');
assert.equal(await pressed('Centre stone'), 'Ruby');
assert.equal(await pressed('Side stone colour'), 'Sapphire');
assert.equal(await pressed('Ring size'), 'N');
// the hearted version shows as saved on the piece's own page
assert.equal(await page.locator('[data-design-detail="R2"] [data-wish-heart^="design:R2#"]').first().getAttribute('aria-pressed'), 'true');

// a ring the app does not have: a bespoke order, the closest house ring on the stage, and a message to the house
await press(page.locator('[data-page-tab="1"]'));
await send('I want a marquise ruby ring on a knife edge band with six claws, rose gold, size 7');
const bespoke = page.locator('[data-chat-bespoke]').last();
await bespoke.waitFor();
const words = await bespoke.locator('[data-chat-bespoke-words]').textContent();
assert.match(words, /marquise cut/); assert.match(words, /6 claws/); assert.match(words, /knife-edge band/);
assert.match(await bespoke.locator('[data-chat-bespoke-beyond]').textContent(), /The bench makes yours exactly as written, with the marquise cut, 6 claws, the knife-edge band/);
assert.match(decodeURIComponent(await bespoke.locator('[data-chat-bespoke-send]').getAttribute('href')), /"cut":"MARQUISE","stone":"RUBY"/);
await page.locator('[data-chat-design-stage="R1"]').waitFor();
assert.match(await page.locator('[data-chat-design-stage]').textContent(), /closest house ring/);
assert.deepEqual(errors, []);
await browser.close();
console.log('PASS: a piece described in the chat appears as a house design with those choices, a follow-up changes it, the heart saves it, and it opens in the Boutique exactly so');
