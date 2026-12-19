// Every piece sorted by age and gender, and the accessories on their shelves (the owner, 19 Dec 2026: "kindly sort the
// accesories and categorize all jewelry by gender and age").
//   npm run test:who-for
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACCESSORY_SHELVES, AGES, CUSTOM_DESIGNS, ageOf, designsFor, genders, gendersFor, whoFor } from '../src/lib/custom-designs.ts';
import { customiseFromChat } from '../src/lib/chat-customise.ts';
const TABS = ['ring', 'earrings', 'necklace', 'bracelet', 'watch', 'accessory'];

test('every design is found under its own age and gender, in exactly one age (cufflinks: grown men of any age)', () => {
  for (const d of CUSTOM_DESIGNS) {
    const tab = d.category === 'cufflinks' ? 'accessory' : d.category, ages = AGES.map(a => a.key).filter(a => designsFor(tab, a, 'all').includes(d));
    assert.deepEqual(ages, d.category === 'cufflinks' ? ['adults', 'seniors'] : [ageOf(d)], d.code);
    for (const g of ['women', 'men']) assert.equal(designsFor(tab, ageOf(d), g).includes(d), genders(d).includes(g), `${d.code} ${g}`);
    assert.match(whoFor(d), /^(Women|Men|Girls|Boys|Women and men)$/, d.code);
  }
});
test('women and men each have a choice in every tab; a design named for one is real', () => {
  for (const tab of TABS) for (const g of ['women', 'men']) assert.ok(designsFor(tab, 'adults', g).length >= 1, `${tab} ${g}`);
  const src = readFileSync('src/lib/custom-designs.ts', 'utf8');
  for (const [, list] of src.matchAll(/const FOR_(?:WOMEN|MEN) = new Set\(\[([^\]]+)\]/g)) for (const [, code] of list.matchAll(/'([A-Z]\d+)'/g)) assert.ok(CUSTOM_DESIGNS.some(d => d.code === code), code);
  assert.deepEqual(gendersFor('kids').map(x => x.label), ['All', 'Girls', 'Boys']);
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
