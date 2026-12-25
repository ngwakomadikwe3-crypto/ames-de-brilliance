// Owner, 22 Dec 2026: metals that did not change, diamonds on the dial, the case's lettering, and Kids and Seniors that
// borrowed other jewellery. Each fault pinned where it came from.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync } from 'node:fs';
import { Mesh, BoxGeometry, MeshPhysicalMaterial, Group } from 'three';
import { HOUSE_METALS, WHITE_TONES, toneWhiteMetals, whiteMetalOf } from '../src/lib/metal-tone.ts';
import { CUSTOM_DESIGNS, EDIT, SHELVES } from '../src/lib/custom-designs.ts'; import { designLiveUrl } from '../src/lib/design-live.ts';
const read = f => readFileSync(f, 'utf8'), pkg = JSON.parse(read('package.json'));

test('rhodium, white gold and platinum are told apart at a glance', () => {
  const t = Object.values(WHITE_TONES).map(x => x.rgb), apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) assert.ok(apart(t[i], t[j]) > 0.35, `${i} ${j}`);
  const part = name => { const m = new Mesh(new BoxGeometry(), new MeshPhysicalMaterial({ metalness: 1, roughness: 0.1 })); m.material.name = name; return m; };
  const root = new Group(), metal = part('White Gold 18K Pd (white metal)::enhanced'), hand = part('Blued hands | polished metal'), gold = part('Yellow gold'); root.add(metal, hand, gold);
  assert.equal(toneWhiteMetals(root, '/x.glb'), 1); const rh = metal.material.color.getHex();
  toneWhiteMetals(root, '/x.glb?metal=palladium'); assert.notEqual(metal.material.color.getHex(), rh);
  toneWhiteMetals(root, '/x.glb'); assert.equal(metal.material.color.getHex(), rh); assert.equal(metal.material.roughness, 0.1);   // and back again
  assert.equal(whiteMetalOf('/x.glb?metal=gold'), null); assert.equal(whiteMetalOf('/ames-wedding-bands/a.glb'), 'platinum');
});
test('every design offers the five metals, each its own address; so do the Boutique pieces', () => {
  for (const d of CUSTOM_DESIGNS) { const m = d.options.find(o => o.key === 'metal'); if (!m) { assert.equal(d.code, 'A1'); continue; }
    assert.equal(new Set(m.choices.map(c => designLiveUrl(d, { metal: c }))).size, 5, d.code); }
  assert.equal(Object.keys(HOUSE_METALS).length, 5);
});
test('a new metal on a still piece is drawn: materials count as a change, patched in every build', () => {
  for (const k of ['predev', 'prebuild']) assert.ok(pkg.scripts[k].includes('prepare-look-redraw.mjs'), k);
  assert.ok(read('node_modules/ames-engine/src/engine/renderer/StudioBloom.tsx').includes('amesLook'));
});
test('no diamonds on the dial, cleared last in every build', () => {
  for (const k of ['predev', 'prebuild']) assert.ok(pkg.scripts[k].replace(' && node scripts/verify-look.mjs', '').endsWith('scripts/iced-watch/clear-dial.mjs'), k)   /* the check of the finished look follows it */;
  for (const s of ['square', 'slim', 'round', 'pink-yellow']) { const f = `public/ames-engine/ames-iced-watch/web/watch-${s}.glb`; if (!existsSync(f)) continue;
    const b = readFileSync(f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); assert.ok(!j.nodes.some(n => /^Dial diamond/.test(n.name ?? '')), s); }
});
test('Kids and Seniors are ranges of their own: nothing borrowed, nothing lent', () => {
  const adult = new Set(Object.values(EDIT).flatMap(e => [...e.all, ...e.women, ...e.men]));
  for (const [who, shelves] of Object.entries(SHELVES)) { const codes = shelves.flatMap(s => s.codes); assert.equal(new Set(codes).size, codes.length); assert.equal(codes.length, 9, who);
    for (const c of codes) { const d = CUSTOM_DESIGNS.find(x => x.code === c); assert.equal(d.audience, ['girls', 'boys'].includes(who) ? 'kids' : 'seniors', c); assert.ok(!adult.has(c), c); assert.ok(existsSync('public' + d.glb), c); assert.ok(existsSync(`public/atelier/designs/${c}/tile-v5.webp`), c); } }
  const shelved = new Set(Object.values(SHELVES).flat().flatMap(s => s.codes)); for (const d of CUSTOM_DESIGNS) if (d.audience) assert.ok(shelved.has(d.code), `${d.code} is on no shelf`);
  for (const w of ['girls', 'boys']) for (const c of SHELVES[w][0].codes) assert.equal(CUSTOM_DESIGNS.find(d => d.code === c).category, 'bracelet');   // the youngest: no chains, no earrings
});
test('every new design passed the casting checks at a believable weight', () => {
  const r = JSON.parse(read('scripts/blender/order/generations-report.json'));
  for (const [c, x] of Object.entries(r)) { assert.ok(!x.errors, `${c} ${x.errors}`); assert.ok(x.weight_g > 0.5, `${c} ${x.weight_g}`); }
  assert.equal(Object.keys(r).length, 16);
});
test('the case carries the jewellery’s name, AMES, live over the photographs', () => {
  const stands = read('src/lib/boutique-stands.ts'), view = read('src/components/CollectionView.tsx');
  assert.ok(!/GABORONE/.test(stands)); assert.match(stands, /fillText\('AMES'/); assert.match(view, /data-lid-wordmark[\s\S]{0,260}<AmesMark/);
});
