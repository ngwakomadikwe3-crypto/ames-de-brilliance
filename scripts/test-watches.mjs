// The house watches (W1, W2, AMES iced): built in Blender (scripts/build-watches.sh), tapered bracelets, the house
// mark on every dial, hands the viewers set to the time (steel and black, never painted navy), W1's date wheel
// showing today's date, an engraved screw-down back and clasp, and the Boutique's iced watch on the new model.
// Every watch unclasps and lies flat (one link per row, the head in the chain), and the Gemstones watch uses these
// same models, set with the chosen stone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const WATCHES = {
  W1: 'public/atelier/designs/W1/W1-classic-pave-watch.glb',
  W2: 'public/atelier/designs/W2/W2-square-boutique-watch.glb',
  W3: 'public/atelier/designs/W3/W3-oval-watch.glb',
  W4: 'public/atelier/designs/W4/W4-emerald-cushion-watch.glb',
  W5: 'public/atelier/designs/W5/W5-deco-watch.glb',
  W6: 'public/atelier/designs/W6/W6-snow-watch.glb',
  ICED: 'public/ames-engine/ames-iced-watch/web/watch-iced-v3.glb',
  RECT: 'public/ames-engine/ames-iced-watch/web/watch-gem-rect-v3.glb',
  SLIM: 'public/ames-engine/ames-iced-watch/web/watch-gem-slim-v3.glb',
};
const json = f => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };

for (const [code, file] of Object.entries(WATCHES)) test(`${code}: a real watch`, () => {
  const j = json(file), names = j.nodes.map(n => n.name);
  const hands = j.nodes.filter(n => n.extras?.ames_watch_hand);
  assert.deepEqual(hands.map(n => n.extras.ames_watch_hand).sort(), ['hour', 'minute', 'second']);
  for (const h of hands) assert.ok(!h.mesh && !(h.translation ?? [0, 0, 0]).slice(0, 2).some(v => Math.abs(v) > 1e-3), `${h.name} pivots at the dial centre`);
  assert.ok(!names.some(n => /^(Hour|Minute|Second)[_ ]hand[_ ]mesh$/i.test(n)), 'no hand named so the studio paints it navy');
  for (const part of ['Dial name AMES', 'Dial mark', 'Bracelet link 1 metal', 'End link 1', 'End link 2', 'Case back engraving', 'Clasp engraving', 'Hour hand lacquer'])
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
  assert.equal(listing.interactiveGlb, 'web/watch-iced-v3.glb'); assert.equal(listing.poster, 'web/poster-v8.webp');   // the Square shape it opens in (watch-square.glb), photographed 21 Dec 2026
});
test('the bracelet tapers and its links are thin (shared parts)', () => {
  const parts = readFileSync('scripts/blender/ames_watch_parts.py', 'utf8');
  assert.match(parts, /HC, HS = 2\.6, 2\.35/); assert.match(parts, /width_at = lambda t: 1 - taper \* math\.sin\(t \/ 2\) \*\* 2/);
  for (const s of ['create_w1_classic_pave.py', 'create_w2_square_boutique.py']) assert.ok(readFileSync('scripts/blender/' + s, 'utf8').includes('parts.bracelet(H, loop_point, arc_param, T_LUG'), s);
});

for (const [code, file] of Object.entries(WATCHES)) test(`${code}: unclasps and lies flat`, () => {
  const j = json(file), info = j.nodes.find(n => n.extras?.ames_bracelet)?.extras.ames_bracelet;
  assert.ok(info, 'has ames_bracelet');
  assert.equal(info.kind, 'watch'); assert.equal(info.lay, 'hang'); assert.ok(info.clasp && info.stones > 0);
  const links = j.nodes.filter(n => n.extras && 'ames_link' in n.extras).sort((a, b) => a.extras.ames_link - b.extras.ames_link);
  assert.equal(links.length, info.links, 'every link counted');
  assert.deepEqual(links.map(n => n.extras.ames_link), links.map((_, i) => i), 'links ordered from the clasp');
  assert.equal(links.filter(n => /head/i.test(n.name)).length, 1, 'the head rides in the chain');
  const flat = links.map(n => n.extras.ames_flat_x);
  for (let i = 1; i < flat.length; i++) assert.ok(flat[i] > flat[i - 1], `flat lay runs one way (${i})`);
  for (const k of [1, 2]) {
    const end = j.nodes.findIndex(n => n.name === `End link ${k}`);
    assert.ok(links.some(l => l.children?.includes(end)), `end link ${k} folds with its row`);
  }
});
test('Gemstones: the watch setting uses the house models, set with the chosen stone', () => {
  for (const [code, min] of [['W1', 20], ['W2', 10], ['RECT', 10], ['SLIM', 10]])
    assert.ok(json(WATCHES[code]).nodes.filter(n => n.extras?.ames_band_gem && n.extras.ames_gemstone_id).length >= min, `${code} has main stones to set`);
  const panel = readFileSync('src/components/EngineCataloguePanel.tsx', 'utf8');
  for (const f of ['watch-gem-rect-v3.glb', 'watch-gem-slim-v3.glb', 'W1-classic-pave-watch.glb', 'W2-square-boutique-watch.glb']) assert.ok(panel.includes(f), f);
  assert.ok(panel.includes("'?gem='+stone.id+(mixed?'':'&gems=all')"));
  const engine = readFileSync('node_modules/ames-engine/src/engine/jewelry/PhysicalStudioModel.tsx', 'utf8');
  assert.ok(engine.includes('amesGemParam') && engine.includes("q.delete('gem')"), 'run scripts/prepare-gem-param.mjs');
  assert.ok(engine.includes('end[_ ]link'), 'leather keeps the end links (scripts/prepare-watch-leather.mjs)');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  for (const k of ['prebuild', 'predev']) assert.ok(pkg.scripts[k].includes('prepare-gem-param.mjs'), k);
});
