// Ordering from the chat (Dec 2026): a design card is customised further on the spot (the stage follows), engraved,
// and sent for a price; a picture of any piece becomes a made-to-order card whose price request carries the picture.
// The house's services are stood in for (no real requests are made). AMES_APP_URL=http://localhost:3100
import assert from 'node:assert/strict';
import { chromium } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL || 'http://localhost:3100';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
page.setDefaultTimeout(30000);
const errors = []; page.on('pageerror', e => errors.push(e.message));
const enquiries = [], uploads = [];
await page.route('**/api/manufacturing-enquiries', async route => { enquiries.push(route.request().postData() ?? ''); await route.fulfill({ status: 201, json: { id: 'AMES-TEST' + enquiries.length } }); });
await page.route('**/api/chat-photo', async route => { uploads.push(route.request().postData() ?? ''); await route.fulfill({ status: 201, json: { photo: 'photo-12345678-1234-1234-1234-123456789abc' } }); });
await page.addInitScript(() => sessionStorage.setItem('ames_intro_seen', '1'));
await page.goto(base + '/app'); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
const press = l => l.first().evaluate(b => b.click());
await page.locator('[data-category-menu]').waitFor({ timeout: 90000 });
await press(page.locator('[data-page-tab="1"]'));
const box = page.locator('[data-panel="1"]:not([hidden]) [data-chat-input]').first();
const send = async text => { await box.fill(text); await box.press('Enter'); };
const field = (form, name) => form.locator(`[name="${name}"]`);
async function askPrice(card) {
  const quote = card.locator('[data-sample-quote]');
  await quote.locator('summary').evaluate(s => s.click());
  await field(quote, 'name').fill('Thabo Mokoena'); await field(quote, 'contact').fill('thabo@example.com'); await field(quote, 'country').fill('Botswana');
  await quote.locator('input[name="consent"]').check();
  await press(quote.locator('[data-quote-submit]'));
  await quote.locator('[data-quote-sent]').waitFor();
}
const form = raw => Object.fromEntries([...raw.matchAll(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)].map(m => [m[1], m[2]]));

// a design card: customise further (the stage follows), engrave, ask for a price
await send('a trilogy ring in rose gold with a sapphire, size 7');
const card = page.locator('[data-chat-design="R7"]').last(); await card.waitFor();
await card.locator('[data-chat-customise] summary').evaluate(s => s.click());
await press(card.locator('[data-chat-option="Metal"] button', { hasText: /^18k yellow gold$/ }));
assert.match(await card.locator('[data-chat-design-choices]').textContent(), /18k yellow gold/);
assert.doesNotMatch(await card.locator('[data-chat-design-choices]').textContent(), /rose gold/);
await card.locator('[data-chat-engrave] summary').evaluate(s => s.click());
await card.locator('[data-engraving-toggle]').check();
await card.locator('[data-engraving] input:not([type])').first().fill('T & M');
await askPrice(card);
let sent = form(enquiries[0]);
assert.match(sent.configuration, /R7 The Trilogy/); assert.match(sent.configuration, /18k yellow gold/); assert.match(sent.configuration, /Sapphire/);
assert.match(sent.configuration, /T & M/); assert.equal(sent.shape, 'ring'); assert.equal(sent.photo, undefined);

// a picture of any piece, made to order: what it is, the metal, a price request that carries the picture
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
await page.locator('[data-panel="1"]:not([hidden]) input[type="file"]').first().setInputFiles({ name: 'necklace.png', mimeType: 'image/png', buffer: png });
await send('please make this necklace for me');
const photo = page.locator('[data-chat-photo-order]').last(); await photo.waitFor();
assert.equal(await photo.locator('[data-chat-option="What is it?"] button[aria-pressed="true"]').textContent(), 'Necklace', 'the kind is read from the words');
await press(photo.locator('[data-chat-option="Metal"] button', { hasText: /^Platinum$/ }));
await askPrice(photo);
assert.equal(uploads.length, 1, 'the picture goes up only when a price is asked for');
sent = form(enquiries[1]);
assert.equal(sent.photo, 'photo-12345678-1234-1234-1234-123456789abc');
assert.equal(sent.shape, 'necklace'); assert.match(sent.configuration, /from the customer's picture: necklace/); assert.match(sent.configuration, /Metal: Platinum/);
assert.match(sent.configuration, /please make this necklace for me/);

assert.deepEqual(errors, []);
await browser.close();
console.log('PASS: a chat design is customised further, engraved and priced; a picture of any piece is made to order, its price request carrying the picture');
