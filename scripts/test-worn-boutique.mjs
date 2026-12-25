// node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-worn-boutique.mjs
// Every section of the Boutique, photographed (24 Dec 2026), with starting prices and a hero chosen by hearts.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, statSync } from 'node:fs';
import { CUSTOM_DESIGNS, defaultChoice } from '../src/lib/custom-designs.ts';
import { PHOTO_STONE, STORIES, TONES, wornPhoto } from '../src/lib/accessory-story.ts';
import { pula, startsFrom, startsIn } from '../src/lib/starting-price.ts';
import { LOVED_AT, cleanHearts, countHearts, heroOf } from '../src/lib/hearts.ts';
import { CURRENCY, FROM } from '../src/lib/starting-prices.ts';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), prices = { from: FROM, currency: CURRENCY };
test('every piece in the shop is photographed worn, in yellow, rose and white', () => {
  for (const d of [...CUSTOM_DESIGNS, ...['demo-pave-solitaire', 'ames-iced-watch', 'ames-pear-drop-earrings', 'ames-pear-fringe-necklace', 'ames-tennis-bracelet'].map(code => ({ code, name: '' }))]) {
    const s = STORIES[d.code]; assert.ok(s, d.code); assert.ok(s.hook.length <= 48, `${d.code}: one short line`); assert.ok(s.worn.includes(d.name.replace(/^The /, '')), d.code);
    for (const t of TONES) { const f = 'public' + wornPhoto(d.code, t.metal); assert.ok(existsSync(f), f); assert.ok(statSync(f).size < 260_000, f + ' is light enough for a phone'); }
  }
});
test('the photograph shows the stone the piece opens with', () => { for (const d of CUSTOM_DESIGNS) { const c = defaultChoice(d), stone = c.accent ?? c.colour; assert.equal(PHOTO_STONE[d.code] ?? 'Diamond', !stone || stone === 'None' ? 'Diamond' : stone, d.code); } });
test('Gemstones keeps its own stones: no photographs, hearts or hero there (the owner, 25 Dec 2026)', () => { assert.doesNotMatch(read('src/components/EngineCataloguePanel.tsx'), /atelier\/worn|useHearts|heroOf|data-hero/); });
test('no line claims sales, scarcity or popularity: only real hearts may say a piece is loved', () => {
  assert.doesNotMatch(Object.values(STORIES).map(s => s.hook).join(' | '), /best.?sell|selling|only \d|hurry|last chance|trending|viral|everyone|most loved|\d+ (people|customers)|limited|%/i);
});
test('a starting price for every piece, the cheapest metal first, worked out with one house cut', () => {
  assert.equal(prices.currency, 'BWP'); for (const k of ['MARKUP', 'MAKING_MARKUP', 'STONE_MARKUP']) assert.match(read('scripts/value-catalogue.py'), new RegExp(`^${k} = [1-9]`, 'm')); assert.doesNotMatch(['starting-prices', 'starting-price', 'live-price'].map(f => read(`src/lib/${f}.ts`)).join() + read('src/components/PiecePrice.tsx') + read('src/components/TodaysPrice.tsx'), /markup|margin\b/i, 'the cut never reaches the browser');
  for (const code of Object.keys(STORIES)) { const r = prices.from[code]; assert.ok(r, code); if (r.only) continue; assert.ok(r.silver > 500 && r.silver < r.platinum && r.platinum < r.gold, code); assert.ok(startsFrom(code).price); }
  assert.equal(startsIn('R1', '18k yellow gold'), pula(prices.from.R1.gold)); assert.equal(startsIn('R1', '925 silver, rhodium plated'), pula(prices.from.R1.silver)); assert.equal(startsIn('R1', ''), null); assert.match(startsFrom('R1').metal, /silver/);
  assert.match(read('src/components/PiecePrice.tsx'), /A guide\. AMES confirms your price before you pay anything\./);
});
test('the hero is the most hearted piece, and only once enough people have hearted it', () => {
  const codes = ['R1', 'R2', 'R3'];
  assert.deepEqual(heroOf(codes, {}), { code: 'R1', loved: 0 }); assert.deepEqual(heroOf(codes, { R3: LOVED_AT - 1 }), { code: 'R1', loved: 0 }, 'a few hearts are not a crowd');
  assert.deepEqual(heroOf(codes, { R3: 9, R2: 7, B1: 40 }), { code: 'R3', loved: 9 }, 'another section does not count'); assert.deepEqual(heroOf(codes, { R2: 9, R3: 9 }), { code: 'R2', loved: 9 }, 'a tie keeps the house order'); assert.equal(heroOf([], { R1: 9 }), null);
});
test('one device counts once, and may send only piece codes', () => {
  assert.deepEqual(countHearts([['R1', 'R1', 'B2'], ['R1']]), { R1: 2, B2: 1 }); assert.deepEqual(cleanHearts(['R1', 'R1', 'stone-ruby', 'demo-pave-solitaire', '<b>', 7, 'x'.repeat(90)]), ['R1', 'demo-pave-solitaire', 'stone-ruby']); assert.deepEqual(cleanHearts('R1'), []);
  const route = read('src/app/api/hearts/route.ts'); assert.match(route, /visitorResponse/); assert.match(route, /consumeQuota\(`hearts:/); assert.doesNotMatch(route, /email|name:|ip\b/i); assert.match(read('src/app/privacy/page.tsx'), /Hearts: which pieces/);
});
test('Kids and Seniors keep their own range in the new feed', () => { const panel = read('src/components/EngineBoutiquePanel.tsx'); assert.match(panel, /section=\{wearer\[category\]\} designs=\{designsForWearer\(wearer\[category\]\)/); });
test('hearts are kept one record a device, changed in place and taken off', async () => {
  const { mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'); process.env.AMES_ACTIVITY_ROOT = mkdtempSync(tmpdir() + '/hearts-'); delete process.env.VERCEL;
  const s = await import('../src/lib/account-activity-store.ts'), put = (who, codes) => { const id = s.activityId('hearts', who); return codes.length ? s.writeActivity({ id, kind: 'hearts', owner: id, subject: 'device', status: 'active', createdAt: new Date().toISOString(), data: { codes: cleanHearts(codes) } }) : s.deleteActivity(id); };
  const count = async () => countHearts((await s.listActivity('hearts', {}, 100)).records.map(r => cleanHearts(r.data.codes)));
  await put('a', ['R1', 'R2']); await put('b', ['R1']); await put('a', ['R1', 'stone-ruby']); assert.deepEqual(await count(), { R1: 2, 'stone-ruby': 1 }); await put('b', []); assert.deepEqual(await count(), { R1: 1, 'stone-ruby': 1 });
});
test('the price follows every choice, and is never under what the tile promised', async () => {
  const { priceOf } = await import('../src/lib/live-price.ts'), table = c => JSON.parse(read(`public/atelier/prices/${c}.json`));
  for (const d of CUSTOM_DESIGNS) {
    const t = table(d.code), least = prices.from[d.code], open = defaultChoice(d), p = priceOf(t, open); assert.ok(p >= (least.only ?? least.silver), `${d.code} opens at or over its least`);
    for (const [key] of t.axes) assert.ok(d.options.some(o => o.key === key), `${d.code}: ${key} is a real choice`);
    for (const s of t.stones ?? []) assert.ok(d.options.find(o => o.key === s.key).choices.every(c => c === 'None' || s.choices.includes(c)), `${d.code}: every ${s.key} has a price`);
    if (d.options.some(o => o.key === 'metal')) assert.ok(priceOf(t, { ...open, metal: '18k yellow gold' }) > priceOf(t, { ...open, metal: '925 silver, rhodium plated' }), d.code);
  }
  const ring = c => priceOf(table('R1'), { metal: '18k yellow gold', cut: 'Round', centre: '1 ct', count: 'One stone', stones: 'Natural diamond', accent: 'Diamond', side: 'Diamond', ...c });
  assert.ok(ring({}) > 3 * ring({ stones: 'Moissanite' })); assert.ok(ring({ centre: '2 ct' }) > 2 * ring({})); assert.ok(ring({ accent: 'Pink diamond' }) > ring({})); assert.ok(ring({ metal: 'Platinum' }) < ring({}));
});
test('the price is a button on every tile and page, true to its market day, and never hurries anyone', async () => {
  const { marketIsFresh } = await import('../src/lib/starting-price.ts'), { MARKET } = await import('../src/lib/starting-prices.ts'), sheet = read('src/components/TodaysPrice.tsx');
  assert.match(MARKET.day, /^20\d\d-\d\d-\d\d$/); assert.ok(MARKET.gold > MARKET.platinum && MARKET.platinum > MARKET.silver && MARKET.silver > 0);
  const on = n => new Date(Date.parse(MARKET.day + 'T12:00:00Z') + n * 864e5); assert.ok(marketIsFresh(on(0)) && marketIsFresh(on(5))); assert.ok(!marketIsFresh(on(8)), 'an old market is not called today');
  assert.match(read('src/components/AccessoryFeed.tsx'), /<PriceBubble code=\{p\.code\}/); assert.match(read('src/components/CustomDesigns.tsx'), /<TodaysPrice code=\{design\.code\} choice=\{choice\} onChoose/); assert.match(read('src/components/EngineBoutiquePanel.tsx'), /<TodaysPrice code=\{piece\.assetId\}/);
  assert.match(sheet, /A guide\. AMES confirms your price before you pay anything\./); assert.doesNotMatch(sheet.replace(/^\/\/.*$/gm, ''), /hurry|only \d|last chance|was P|ends (in|soon)|line-through/i);
});
test('every stone in every design carries the house cut: no stone is added to a price by itself', () => {
  const py = read('scripts/value-catalogue.py'), designs = py.slice(py.indexOf('SIZE5 = '), py.indexOf("if '--starting' in sys.argv")); assert.doesNotMatch(designs, /\)\(o\) \+ stone\(/); assert.equal((designs.match(/\+ more_centres\(o, /g) ?? []).length, 2);
});
test('a gold watch is priced at a real watch\'s weight, and its case size and pavé dial change the price', async () => {
  const { priceOf } = await import('../src/lib/live-price.ts'), table = c => JSON.parse(read(`public/atelier/prices/${c}.json`)), py = read('scripts/value-catalogue.py'), at = (c, o) => priceOf(table(c), { ...defaultChoice(CUSTOM_DESIGNS.find(d => d.code === c)), metal: '18k yellow gold', ...o });
  assert.match(py, /^HEAD_G, BRACELET_G, BUCKLE_G = 55, 125, 5$/m); const pulaAGram = 117.36 * .75 * 1.1 * 14.51 * 2.4;
  for (const d of CUSTOM_DESIGNS.filter(x => x.category === 'watch')) { const sizes = d.options.find(o => o.key === 'case').choices, by = [...sizes].sort((a, b) => parseInt(a) - parseInt(b)).map(s => at(d.code, { case: s, stones: 'Moissanite', strap: 'Leather strap' })); assert.ok(by.every((p, i) => !i || p > by[i - 1]), `${d.code}: a larger case costs more`);
    const silver = at(d.code, { metal: '925 silver, rhodium plated', strap: 'Leather strap' }), gold = at(d.code, { strap: 'Leather strap' }); assert.ok((gold - silver) / pulaAGram < 95, `${d.code}: no more gold on leather than a real watch holds`); }
  assert.ok(at('W1', { dial: 'Pavé' }) > at('W1', { dial: 'White lacquer' }));
});
