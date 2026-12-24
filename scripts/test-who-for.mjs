// Every piece sorted by age and gender, and the accessories on their shelves (the owner, 19 Dec 2026: "kindly sort the
// accesories and categorize all jewelry by gender and age").
//   npm run test:who-for
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACCESSORY_SHELVES, AGES, CUSTOM_DESIGNS, EDIT, ageOf, designsFor, designsForWearer, genders, gendersFor, whoFor } from '../src/lib/custom-designs.ts';
import { customiseFromChat } from '../src/lib/chat-customise.ts';
const TABS = ['ring', 'earrings', 'necklace', 'bracelet', 'watch', 'accessory'];

test('women, men, girls and boys: each half of Kids and Seniors is as full as the other, and no list repeats', () => {
  for (const tab of TABS) for (const g of ['women', 'men']) { const codes = EDIT[tab][g]; assert.ok(codes.length >= 3, `${tab} ${g}`); assert.equal(new Set(codes).size, codes.length); assert.equal(designsFor(tab, 'adults', g).length, codes.length, `${tab} ${g} names a design that does not exist`); }
  const full = w => designsForWearer(w).reduce((n, k) => n + k.designs.length, 0); for (const w of ['boys', 'women', 'men']) assert.equal(full(w), full('girls'), w);
});
test('every design can be found, and each tile says who it is for', () => {
  for (const d of CUSTOM_DESIGNS) {
    const tab = d.category === 'cufflinks' ? 'accessory' : d.category;
    assert.ok(AGES.some(a => designsFor(tab, a.key, 'all').includes(d)), d.code);
    if (d.wearer) assert.ok(designsFor(tab, ageOf(d), genders(d)[0]).includes(d), d.code);
    assert.match(whoFor(d), /^(Women|Men|Girls|Boys|Women and men|Girls and boys)$/, d.code);
  }
  assert.deepEqual(gendersFor('kids').map(x => x.label), ['All', 'Girls', 'Boys']);
});
test("the children's pieces come in children's sizes, and only they do", () => {
  for (const tab of ['ring', 'watch', 'necklace']) for (const d of designsFor(tab, 'kids', 'all')) {
    const o = d.options.find(x => ['size', 'wrist', 'length'].includes(x.key)); assert.ok(o.choices.includes({ ring: 'A', watch: '12 cm', necklace: '35 cm' }[tab]), d.code);
  }
  for (const d of CUSTOM_DESIGNS.filter(x => x.category === 'ring' && x.audience !== 'kids')) assert.ok(!d.options.find(o => o.key === 'size').choices.includes('A'), d.code);
});
test('every accessory stands on one shelf', () => {
  const shelved = ACCESSORY_SHELVES.flatMap(s => s.codes);
  assert.equal(new Set(shelved).size, shelved.length);
  assert.deepEqual([...shelved].sort(), CUSTOM_DESIGNS.filter(d => ['accessory', 'cufflinks'].includes(d.category) && !d.audience).map(d => d.code).sort());
  assert.deepEqual([...shelved].sort(), [...EDIT.accessory.all].sort());
});
test('SAME suggests a piece usually made for the person named', () => {
  const code = q => customiseFromChat(q)?.design?.code ?? customiseFromChat(q)?.code;
  assert.equal(code('a gold watch for my husband'), 'W5'); assert.ok(genders(CUSTOM_DESIGNS.find(d => d.code === code('a gold bracelet for my wife'))).includes('women'));
  assert.equal(CUSTOM_DESIGNS.find(d => d.code === code('a gold necklace for my daughter')).wearer, 'girls');
});
test('the Boutique has no age or gender buttons above the pieces (the owner, 20 Dec 2026: "this is unnecesary make it like the old one")', () => {
  const panel = readFileSync(new URL('../src/components/EngineBoutiquePanel.tsx', import.meta.url), 'utf8'), tiles = readFileSync(new URL('../src/components/CustomDesigns.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(panel, /WhoRow|data-who-for|data-see-all|gendersFor/); assert.doesNotMatch(tiles, /data-who-for-tile/);
  assert.match(panel, /designsFor\(category, 'adults', 'all'\)/);          // each tab opens its whole range, in order
  assert.match(panel, /designsForWearer\(wearer\[category\]\)/);             // Kids and Seniors keep their own tabs
  assert.match(readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8'), /first-child:has\(> \[data-shelf\]\) \{ padding-top/);   // the first shelf's name is not under the page tabs
});
