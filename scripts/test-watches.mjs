// The house watches (W1, W2, AMES iced): built in Blender (scripts/build-watches.sh), tapered bracelets, the house
// mark on every dial, hands the viewers set to the time (steel and black, never painted navy), W1's date wheel
// showing today's date, an engraved screw-down back and clasp, and the Boutique's iced watch on the new model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const WATCHES = {
  W1: 'public/atelier/designs/W1/W1-classic-pave-watch.glb',
  W2: 'public/atelier/designs/W2/W2-square-boutique-watch.glb',
  ICED: 'public/ames-engine/ames-iced-watch/web/watch-iced.glb',
};
const json = f => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };

for (const [code, file] of Object.entries(WATCHES)) test(`${code}: a real watch`, () => {
  const j = json(file), names = j.nodes.map(n => n.name);
  const hands = j.nodes.filter(n => n.extras?.ames_watch_hand);
  assert.deepEqual(hands.map(n => n.extras.ames_watch_hand).sort(), ['hour', 'minute', 'second']);
  for (const h of hands) assert.ok(!h.mesh && !(h.translation ?? [0, 0, 0]).slice(0, 2).some(v => Math.abs(v) > 1e-3), `${h.name} pivots at the dial centre`);
  assert.ok(!names.some(n => /^(Hour|Minute|Second)[_ ]hand[_ ]mesh$/i.test(n)), 'no hand named so the studio paints it navy');
  for (const part of ['Dial name AMES', 'Dial mark', 'Bracelet links', 'End links', 'Case back engraving', 'Clasp engraving', 'Hour hand lacquer'])
    assert.ok(names.includes(part), `${code} has ${part}`);
  const root = j.nodes.find(n => n.name === 'AMES piece (authored in mm)');
  assert.ok(Math.abs(root.scale[0] - 0.001) < 1e-8, 'authored in millimetres');
});
test('W1 shows the date: 31 numbers on one wheel, the viewers show today\'s', () => {
  const j = json(WATCHES.W1);
  assert.ok(j.nodes.some(n => n.name === 'Date wheel' && n.extras?.ames_watch_date));
  assert.deepEqual(j.nodes.filter(n => n.extras?.ames_date_digit).map(n => n.extras.ames_date_digit).sort((a, b) => a - b), Array.from({ length: 31 }, (_, i) => i + 1));
  assert.ok(!j.nodes.some(n => n.name === 'Date print'), 'no fixed date');
  const engine = readFileSync('node_modules/ames-engine/src/engine/jewelry/PhysicalStudioModel.tsx', 'utf8');
  assert.ok(engine.includes('amesDates'), 'run scripts/prepare-watch-date.mjs');
  const dress = readFileSync('src/lib/ar/jewel-dress.ts', 'utf8');
  assert.ok(dress.includes("typeof day === 'number') o.visible = day === now.getDate()") && dress.includes("hand === 'hour' ? hours / 12"));
});
test('the iced watch: coloured pavé, the Boutique on the new model and poster', () => {
  const j = json(WATCHES.ICED);
  const gems = new Set(j.nodes.filter(n => n.extras?.ames_pave).map(n => n.extras.ames_gemstone_id));
  for (const g of ['stone-diamond', 'house-pink-sapphire', 'house-yellow-sapphire']) assert.ok(gems.has(g), g);
  for (const name of ['house-pink-sapphire', 'house-yellow-sapphire']) assert.ok(j.materials.find(m => m.name === name)?.extensions?.KHR_materials_volume, `${name} has its colour`);
  const listing = JSON.parse(readFileSync('public/ames-engine/ames-iced-watch/app/boutique.json', 'utf8'));
  assert.equal(listing.interactiveGlb, 'web/watch-iced.glb'); assert.equal(listing.poster, 'web/poster-v4.webp');
});
test('the bracelet tapers and its links are thin (shared parts)', () => {
  const parts = readFileSync('scripts/blender/ames_watch_parts.py', 'utf8');
  assert.match(parts, /HC, HS = 2\.6, 2\.35/); assert.match(parts, /width_at = lambda t: 1 - taper \* math\.sin\(t \/ 2\) \*\* 2/);
  for (const s of ['create_w1_classic_pave.py', 'create_w2_square_boutique.py']) assert.ok(readFileSync('scripts/blender/' + s, 'utf8').includes('parts.bracelet(H, loop_point, arc_param, T_LUG'), s);
});
