// The made-to-order journey (personal price, accept, deposit, production, follow-ups), sharing a creation, and
// wearing the chosen stone in try-on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './ts-resolve.mjs';   // app modules import each other without extensions
const D = await import('../src/lib/deposit.ts');
const C = await import('../src/lib/creation.ts');

test('the deposit is 20% of a shown price, rounded up; without a price, of the price AMES confirms', () => {
  assert.deepEqual(D.depositOn({ amount: 9900, currency: 'BWP' }), { amount: 1980, currency: 'BWP' });
  assert.deepEqual(D.depositOn({ amount: 1234.5, currency: 'USD' }), { amount: 247, currency: 'USD' });
  assert.equal(D.depositOn(null), null);
  assert.match(D.depositLine({ amount: 1980, currency: 'BWP' }), /^20% deposit: P\s?1,980$/);
  assert.equal(D.depositLine(null), '20% of the price AMES confirms');
});
test('how to pay comes from the house settings, with line breaks; none means AMES emails the details', () => {
  assert.equal(D.depositInstructions({ AMES_DEPOSIT_INSTRUCTIONS: 'Bank: X\\nOrange Money: Y' }), 'Bank: X\nOrange Money: Y');
  assert.equal(D.depositInstructions({}), null);
});
test('the journey: request, personal price, accept, deposit, production; each step emails the customer', () => {
  const request = readFileSync('src/app/api/manufacturing-enquiries/route.ts', 'utf8');
  assert.ok(!request.includes('deposit'), 'nothing to pay when asking for a price');
  const lib = readFileSync('src/lib/stone-requests.ts', 'utf8');
  for (const rule of ['Add the lead time and how long the price holds before sending it.', 'The customer has accepted this price; it can no longer change.',
    'Record the deposit before the piece goes into production.', 'This price has expired. Ask AMES for a new one.', 'This deposit is already recorded.'])
    assert.ok(lib.includes(rule), rule);
  assert.match(lib, /deposit: \{ requestedAt: at, estimate: due \}/, 'accepting makes the deposit due: 20% of the accepted price');
  assert.match(lib, /timingSafeEqual\(Buffer\.from\(own\), Buffer\.from\(key\)\)/, 'the private link is checked in constant time');
  assert.match(lib, /accessKey,\.\.\.customer\}=r\.data/, 'the key never leaves in a view');
  const desk = readFileSync('src/app/api/catalogue-requests/[id]/route.ts', 'utf8');
  for (const send of ['sendPriceOffer(', 'sendDepositReceipt(', 'sendStageUpdate(']) assert.ok(desk.includes(send), send);
  const own = readFileSync('src/app/api/quote/[id]/route.ts', 'utf8');
  assert.ok(own.includes('sendDepositInstructions(') && own.includes("'Price accepted'") && own.includes('customerQuoteView('));
  const view = lib.slice(lib.indexOf('export function customerQuoteView'), lib.indexOf('export async function acceptOwnQuote'));
  for (const secret of ['supplierQuote', 'makerCost', 'note', 'accessKey']) assert.ok(!view.includes(secret), `the customer view shows no ${secret}`);
});
test('follow-ups run daily with the cron secret, once per request and kind', () => {
  const cron = readFileSync('src/app/api/cron/follow-ups/route.ts', 'utf8');
  assert.ok(cron.includes("if (!secret) return") && cron.includes('timingSafeEqual(given, want)') && cron.includes('markFollowUp(record.id, kind)'));
  assert.ok(JSON.parse(readFileSync('vercel.json', 'utf8')).crons.some(c => c.path === '/api/cron/follow-ups'));
  const lib = readFileSync('src/lib/stone-requests.ts', 'utf8');
  assert.match(lib, /!d\.reminders\?\.quote && d\.offer\.sentAt < cutoff/); assert.match(lib, /!d\.reminders\?\.deposit && d\.acceptedAt < cutoff/);
});
test('a creation travels as a link (pieces, stone, metal) and unknown pieces are dropped', () => {
  const cat = [{ code: 'W1', category: 'watch', options: [{ key: 'metal', choices: ['18k yellow gold'] }] }, { code: 'B2', category: 'bracelet', options: [] },
    { code: 'B3', category: 'bracelet', options: [] }];
  const link = C.creationLink('https://houseofames.com', ['W1', 'B2'], 'Ruby', '18k yellow gold');
  assert.equal(link, 'https://houseofames.com/app?creation=W1%2CB2&stone=Ruby&metal=18k+yellow+gold');
  assert.deepEqual(C.readCreation(new URL(link).search, cat), { picks: ['W1', 'B2'], gem: 'Ruby', metal: '18k yellow gold' });
  assert.deepEqual(C.readCreation('?creation=W1,GONE,B2,B3&stone=Opal&metal=Tin', cat), { picks: ['W1', 'B3'], gem: 'Diamond' });
  assert.equal(C.readCreation('?other=1', cat), null);
  assert.equal(C.gemOfChoice('None'), 'Diamond'); assert.equal(C.gemOfChoice('Emerald'), 'Emerald');
});
test('try-on wears the set: metal and stone ride on the model URL; every stone for Boutique pieces', () => {
  const dress = readFileSync('src/lib/ar/jewel-dress.ts', 'utf8');
  assert.ok(dress.includes("u.searchParams.set('stone', chosen.stone)") && dress.includes("if (worn && (worn.all || accent)) m.color.set(worn.colour)"));
  // worn as configured: the piece's own variant model (designModel), carrying the metal and stone
  const view = readFileSync('src/components/CollectionView.tsx', 'utf8');
  assert.ok(view.includes('glb: wornUrl(scenePieces.find(p => p.code === d.code)?.glb ?? d.glb!, {') && view.includes('glb: designModel(d, r.choice) ?? d.glb!'));
  for (const f of ['CloneTryOn', 'PortraitTryOn', 'FittingHandScene']) assert.ok(readFileSync(`src/components/${f}.tsx`, 'utf8').includes('wornFrom('), f);
});
