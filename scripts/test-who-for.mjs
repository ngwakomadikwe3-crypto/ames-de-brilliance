// Every piece sorted by age and gender, and the accessories on their shelves (the owner, 19 Dec 2026: "kindly sort the
// accesories and categorize all jewelry by gender and age").
//   npm run test:who-for
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACCESSORY_SHELVES, AGES, CUSTOM_DESIGNS, EDIT, ageOf, designsFor, designsForWearer, genders, gendersFor, whoFor } from '../src/lib/custom-designs.ts';
import { customiseFromChat } from '../src/lib/chat-customise.ts';
const TABS = ['ring', 'earrings', 'necklace', 'bracelet', 'watch', 'accessory'];

test('every category is equal: women, men, girls, boys and older women and men see the same number of pieces', () => {
  for (const tab of TABS) {
    const counts = AGES.flatMap(a => ['women', 'men'].map(g => designsFor(tab, a.key, g).length));
    assert.ok(counts[0] >= 4 && counts.every(n => n === counts[0]), `${tab}: ${counts}`);
    for (const a of AGES) for (const g of ['women', 'men']) { const codes = EDIT[tab][a.key][g]; assert.equal(new Set(codes).size, codes.length, `${tab} ${a.key} ${g} repeats`); assert.equal(designsFor(tab, a.key, g).length, codes.length, `${tab} ${a.key} ${g} names a design that does not exist`); }
  }
  for (const w of ['girls', 'boys', 'women', 'men']) assert.equal(designsForWearer(w).reduce((n, k) => n + k.designs.length, 0), designsForWearer('girls').reduce((n, k) => n + k.designs.length, 0), w);
});
test('every design can be found, and each tile says who it is for', () => {
  for (const d of CUSTOM_DESIGNS) {
    const tab = d.category === 'cufflinks' ? 'accessory' : d.category;
    assert.ok(AGES.some(a => designsFor(tab, a.key, 'all').includes(d)), d.code);
    if (d.wearer) assert.ok(designsFor(tab, ageOf(d), genders(d)[0]).includes(d), d.code);
    for (const a of AGES) assert.match(whoFor(d, a.key), /^(Women|Men|Girls|Boys|Women and men|Girls and boys)$/, d.code);
  }
  assert.deepEqual(gendersFor('kids').map(x => x.label), ['All', 'Girls', 'Boys']);
});
test("a general design shown to children comes in a child's size", () => {
  for (const tab of ['ring', 'watch', 'bracelet', 'necklace']) for (const d of designsFor(tab, 'kids', 'all')) {
    const o = d.options.find(x => ['size', 'wrist', 'length', 'chain'].includes(x.key)); if (!o) continue;
    if (tab === 'ring') assert.ok(o.choices.includes('A'), d.code); if (tab === 'watch') assert.ok(o.choices.includes('12 cm'), d.code); if (tab === 'necklace') assert.ok(o.choices.includes('35 cm'), d.code);
  }
  assert.ok(!CUSTOM_DESIGNS.find(d => d.code === 'R1').options.find(o => o.key === 'size').choices.includes('A'), 'engagement rings stay in adult sizes');
});
test('every accessory stands on one shelf', () => {
  const shelved = ACCESSORY_SHELVES.flatMap(s => s.codes);
  assert.equal(new Set(shelved).size, shelved.length);
  assert.deepEqual([...shelved].sort(), CUSTOM_DESIGNS.filter(d => ['accessory', 'cufflinks'].includes(d.category)).map(d => d.code).sort());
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
