// Any ring in words (Dec 2026): a ring beyond the house's ten is written as an order spec the order kit can build
// (scripts/blender/order), with the closest house ring shown in 3D and what the bench builds beyond it said plainly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './ts-resolve.mjs';
const B = await import('../src/lib/bespoke-ring.ts');
const read = (q, prev) => B.bespokeRingFromChat(q, prev);
const KIT_CUTS = ['ROUND', 'OVAL', 'CUSHION', 'PEAR', 'MARQUISE', 'PRINCESS', 'BAGUETTE', 'SQUARE', 'EMERALD', 'ASSCHER', 'RADIANT', 'OCTAGON', 'HEART', 'TRILLION'];
const KIT_STONES = ['DIAMOND', 'RUBY', 'SAPPHIRE', 'EMERALD', 'TANZANITE', 'MORGANITE', 'AQUAMARINE', 'AMETHYST', 'CITRINE', 'GARNET', 'PERIDOT', 'SPINEL', 'TOPAZ', 'TOURMALINE', 'ZIRCON', 'ALEXANDRITE', 'QUARTZ'];
const KIT_METALS = ['Silver Sterling', 'Yellow Gold 9K', 'Yellow Gold 14K', 'Yellow Gold 18K', 'White Gold 18K Pd', 'Rose Gold 18K', 'Platinum 950', 'Palladium 950'];
const valid = spec => { assert.ok(KIT_CUTS.includes(spec.stone.cut)); assert.ok(KIT_STONES.includes(spec.stone.stone)); assert.ok(KIT_METALS.includes(spec.metal)); assert.match(spec.size, /^[H-Z]$/);
  assert.ok([4, 6, 8].includes(spec.prongs.count)); assert.ok(['comfort', 'd', 'flat', 'knife'].includes(spec.shank.style)); };

test('a ring the app does not have becomes an order the kit can build', () => {
  const r = read('I want a marquise ruby ring on a knife edge band with six claws, rose gold, size 7');
  valid(r.spec);
  assert.deepEqual([r.spec.piece, r.spec.stone.cut, r.spec.stone.stone, r.spec.prongs.count, r.spec.shank.style, r.spec.metal, r.spec.size], ['solitaire', 'MARQUISE', 'RUBY', 6, 'knife', 'Rose Gold 18K', 'N']);
  assert.equal(r.closest.code, 'R1');
  assert.deepEqual(r.beyond, ['the marquise cut', '6 claws', 'the knife-edge band']);
  assert.match(B.bespokeLine(r), /^Bespoke ring: solitaire ring, marquise cut \(9\.2 × 4\.6 mm\), ruby, 6 claws, knife-edge band, 18k rose gold, size UK N$/);
});
test('follow-ups change the ring; a new description starts afresh', () => {
  const a = read('a marquise ruby ring on a knife edge band with six claws');
  const b = read('make the band thinner', a);
  assert.equal(b.spec.stone.cut, 'MARQUISE'); assert.ok(b.spec.shank.width[0] < a.spec.shank.width[0]);
  assert.ok(b.beyond.includes('6 claws'), 'earlier choices stay on the list');
  const c = read('with diamonds down the band', b); assert.equal(c.spec.pave.arc_deg, 120);
  const fresh = read('a pear shaped tanzanite solitaire 2ct with round claws', c);
  assert.equal(fresh.spec.prongs.count, 4); assert.equal(fresh.spec.shank.style, 'comfort'); assert.equal(fresh.spec.pave, undefined);
  assert.equal(fresh.spec.stone.cut, 'PEAR'); assert.equal(fresh.spec.prongs.tip, 'round');
  assert.equal(read('how much is delivery?'), null);
});
test('stones the kit has no model for are sourced by the bench and said so; carats become millimetres', () => {
  const opal = read('an opal ring in 9k gold');
  assert.ok(opal.notes.some(n => /opal: the bench sources and sets it/.test(n))); assert.ok(opal.beyond.includes('the opal'));
  assert.equal(opal.spec.metal, 'Yellow Gold 9K'); valid(opal.spec);
  const one = read('a 1 carat round diamond solitaire'); assert.equal(one.spec.stone.size, 6.5);
  const two = read('a 2 carat oval sapphire ring'); assert.ok(two.spec.stone.size > two.spec.stone.width);
  assert.ok(read('a moissanite halo ring').notes.some(n => /moissanite: modelled as a diamond/.test(n)));
});
test('a ring the house already makes, with choices it offers, needs nothing beyond it', () => {
  const r = read('a halo ring in rose gold with a ruby');
  assert.equal(r.closest.code, 'R2'); assert.deepEqual(r.beyond, []); assert.deepEqual(r.notes, []);
});
test('the order kit counts a mirrored layout\'s claws for the whole stone (six on a marquise, not twelve)', () => {
  const jc = readFileSync('scripts/blender/order/ames_order/jc.py', 'utf8');
  assert.match(jc, /if getattr\(ns, 'use_symmetry', False\):[\s\S]*ns\.number = number \/\/ 2/);
});
