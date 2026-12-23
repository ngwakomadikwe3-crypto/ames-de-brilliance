// The Dec 2026 jewellery pass: white dials and polished backs on every house watch, the Altair-style bracelet finish
// (polished centre links, a clean underside, polished end-link edges), every clasped piece opens (N2 unclasps, B2 opens
// on its hinge), the made-to-order designs' choices shown live, and the view never zooms through a necklace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const json = f => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
const WATCHES = ['public/atelier/designs/W1/W1-classic-pave-watch.glb', 'public/atelier/designs/W2/W2-square-boutique-watch.glb',
  'public/ames-engine/ames-iced-watch/web/watch-iced-v3.glb', 'public/ames-engine/ames-iced-watch/web/watch-gem-rect-v3.glb', 'public/ames-engine/ames-iced-watch/web/watch-gem-slim-v3.glb'];

test('every house watch: white lacquer dial, no dial pavé, satin case back, Altair bracelet finish', () => {
  for (const f of WATCHES) {
    const j = json(f), names = j.nodes.map(n => n.name), mats = j.materials.map(m => m.name);
    assert.ok(mats.includes('White lacquer dial'), `${f}: white dial`);
    assert.ok(!mats.some(m => /Dial pavé base/.test(m)), `${f}: no pavé dial base`);
    assert.ok(!names.some(n => /Pavé · dial|Dial petal outlines/.test(n)), `${f}: no dial pavé or petals`);
    const back = j.meshes[j.nodes.find(n => n.name === 'Case back').mesh].primitives[0].material;
    // satin since Dec 2026: a mirror back reflected the dark studio and read as see-through glass
    assert.match(j.materials[back].name, /^Brushed white gold \| satin case back/, `${f}: satin case back`);
    assert.ok(names.some(n => /^Bracelet link \d+ centre$/.test(n)), `${f}: polished centre links`);
    assert.ok(names.includes('End link 1 polished edges') && names.includes('End link 2 polished edges'), `${f}: polished end-link edges`);
  }
  const parts = readFileSync('scripts/blender/ames_watch_parts.py', 'utf8');
  assert.ok(parts.includes('-HC / 2 + 0.38') && parts.includes('1.04'), 'the underside link sits below the upper links (no coincident faces)');
});

test('every clasped piece opens: N2 unclasps link by link, B2 opens on its hinge', () => {
  const n2 = json('public/atelier/designs/N2/N2-solitaire-pendant.glb');
  const info = n2.nodes.map(n => n.extras?.ames_bracelet).find(Boolean);
  assert.equal(info?.kind, 'necklace'); assert.equal(info?.lay, 'hang'); assert.equal(info?.clasp, 'spring-ring clasp');
  const links = n2.nodes.filter(n => typeof n.extras?.ames_link === 'number');
  assert.equal(links.length, info.links); assert.deepEqual(links.map(n => n.extras.ames_link).sort((a, b) => a - b), [...Array(info.links).keys()]);
  assert.ok(n2.nodes.some(n => n.extras?.ames_dangle && n.name === 'Pendant hinge'), 'the pendant swings from the chain');
  const b2 = json('public/atelier/designs/B2/B2-pave-bangle.glb');
  const hinge = b2.nodes.find(n => n.extras?.ames_open);
  assert.equal(hinge?.extras.ames_open.label, 'bangle');
  assert.ok(hinge.children.some(c => b2.nodes[c].name === 'Bangle band (opening half)'), 'the plain half swings on the hinge');
  for (const f of ['public/atelier/designs/B1/B1-tennis-line.glb', 'public/atelier/designs/N1/N1-riviere-drop.glb', 'public/atelier/designs/W1/W1-classic-pave-watch.glb',
    'public/atelier/designs/W2/W2-square-boutique-watch.glb', 'public/ames-engine/ames-tennis-bracelet/web/tennis-bracelet-v5.glb', 'public/ames-engine/ames-pear-fringe-necklace/web/pear-fringe-necklace-v3.glb'])
    assert.ok(json(f).nodes.some(n => typeof n.extras?.ames_bracelet?.pitch === 'number'), `${f} unclasps`);
});

test('made-to-order designs: metal, accents and strap shown live', async () => {
  const src = readFileSync('src/lib/design-live.ts', 'utf8');
  assert.ok(src.includes("'gold'") && src.includes("'rose-gold'") && src.includes("gems', 'accent'") && src.includes("q.set('leather', (choice.leather ?? 'Cognac')"))   // the customer's leather colour, cognac by default;
  const page = readFileSync('src/components/CustomDesigns.tsx', 'utf8');
  assert.ok(page.includes('designLiveUrl(design, choice)') && page.includes('src={live || design.glb}'));
  const pkg = readFileSync('package.json', 'utf8');
  for (const s of ['prepare-gem-accent.mjs', 'prepare-view-bounds.mjs']) assert.equal(pkg.split(s).length - 1, 2, `${s} runs before dev and build`);
  const accent = readFileSync('scripts/prepare-gem-accent.mjs', 'utf8');
  assert.ok(accent.includes("/accent/i.test(o.name)"));
});

test('the view stays on the piece: no zooming through a necklace', () => {
  const s = readFileSync('scripts/prepare-view-bounds.mjs', 'utf8');
  assert.ok(s.includes('box.containsPoint(cam)') && s.includes('controls.zoomToCursor=ray.intersectObject'), 'camera kept outside, zoom heads to the piece only');
  assert.ok(!s.includes('__dbg'), 'no debug hooks');
});

test('W1, W2 and The Oval (W3): copy matches the white dial', () => {
  const d = readFileSync('src/lib/custom-designs.ts', 'utf8');
  assert.ok(d.includes("choices: ['White lacquer', 'Pavé']") && (d.match(/white lacquer dial with black Roman numerals/g) ?? []).length === 3);
});

// The owner, 20 Dec 2026: "why des white gold look like that": a pale, even room left polished white metal nothing dark to mirror
test('white metal has its own dim room with deep gaps, and white chains their own shading', () => {
  const s = readFileSync('scripts/prepare-ivory-studio.mjs', 'utf8');
  assert.match(s, /if \(white\) \{/); assert.match(s, /setRGB\(\.885,\.875,\.855\)/); assert.doesNotMatch(s, /'setRGB\(\.93,\.935,\.94\)'/);
  assert.match(s, /amesWire/); assert.match(s, /envMapIntensity=1\.5;p\.roughness=\.5/, 'the white dial keeps its light');
});

// The owner, 20 Dec 2026: the golds and the dials, given the same care as white gold
test('yellow and rose gold see dark gaps too, every chain is shaded, and the white dial has depth', () => {
  const s = readFileSync('scripts/prepare-ivory-studio.mjs', 'utf8');
  assert.match(s, /if \(!white\) \{/); assert.match(s, /'setRGB\(\.92,\.53,\.385\)'/);
  assert.match(s, /p\.envMap!==studio\.photoWhite&&p\.envMap!==studio\.photoMetal/, 'gold chains as well as white');
  assert.match(s, /The white dial was one even disc/);
});

// The owner, 20 Dec 2026: "pay attention to detail so that the jewelry really looks hyper realistic"
test('contact shadows: stones, prongs, links and hands shade what they touch, on every install and after every other studio step', () => {
  const s = readFileSync('scripts/prepare-contact-shadows.mjs', 'utf8'), pkg = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  for (const step of ['predev', 'prebuild']) assert.match(pkg[step], /prepare-ivory-studio\.mjs && node scripts\/prepare-contact-shadows\.mjs/, step);
  assert.match(s, /amesContact\(/); assert.match(s, /amesHue/, 'bright gold keeps its colour'); assert.match(s, /amesSatin/, 'satin metal is in the same room');
  assert.match(s, /contactShade\(p,true\)/, "a watch's hands shade its dial"); assert.match(s, /phone \? 8 : 14/, 'lighter on a phone');
});
