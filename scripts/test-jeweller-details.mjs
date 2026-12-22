// node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-jeweller-details.mjs
// The owner's jeweller's details (21 Dec 2026): earrings with their backs, every watch's leather in any colour, the
// watch shown open in a collection, the necklace laid flat, and the Chat's floating diamond in every cut.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { CUSTOM_DESIGNS, activeOptions, designConfiguration } from '../src/lib/custom-designs.ts';
import { designLiveUrl } from '../src/lib/design-live.ts';
import { DIAMOND_CUTS, CUT_STORY, CUT_VOICES } from '../src/lib/diamond-cuts.ts';

const nodes = f => { const b = readFileSync(f), n = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + n).toString()).nodes.map(x => x.name); };

test('every stud and drop earring has its back', () => {
  for (const code of ['E1', 'E2', 'E3', 'E5', 'K1', 'K8']) {
    const file = `public/atelier/designs/${code}/` + readdirSync(`public/atelier/designs/${code}`).find(f => f.endsWith('.glb'));
    const names = nodes(file);
    assert.ok(names.includes('Earring back left') && names.includes('Earring back right'), code);
  }
});

test('a watch on leather comes in any of the leather colours, offered only with leather', () => {
  for (const code of ['W1', 'W2', 'W3', 'W4', 'W5', 'W6']) {
    const d = CUSTOM_DESIGNS.find(x => x.code === code);
    assert.ok(!activeOptions(d, {}).some(o => o.key === 'leather'), `${code}: no leather colour on the iced bracelet`);
    assert.ok(activeOptions(d, { strap: 'Leather strap' }).some(o => o.key === 'leather'), `${code}: leather colour with leather`);
    assert.match(designLiveUrl(d, { strap: 'Leather strap', leather: 'Navy' }), /leather=navy/);
    assert.match(designLiveUrl(d, { strap: 'Leather strap', leather: 'Forest green' }), /leather=forest/);
    assert.doesNotMatch(designConfiguration(d, { strap: 'Iced bracelet' }), /Leather colour/);
  }
});

test('a collection is a boutique case: each piece on its own stand, every stone sparkling', () => {
  const s = readFileSync('src/components/CollectionScene.tsx', 'utf8'), stands = readFileSync('src/lib/boutique-stands.ts', 'utf8');
  assert.match(s, /buildCase\(caseMats\)/, 'the velvet case'); assert.match(s, /box\.lid\.rotation\.x = -CASE\.open/, 'its lid lifts as the set opens');
  assert.match(s, /standFor\(p\.category, scaled, caseMats\.velvet\)/, 'each piece on its stand');
  for (const f of ['drapedNecklace', 'wrappedWatch', 'braceletBar', 'earringPlaque', 'ringCushion', 'ringInCushion', 'settleChain', 'clearOfBust']) assert.match(stands, new RegExp(`function ${f}\\(`), f);
  assert.match(stands, /layOnLoop\(L, /, 'linked pieces laid link by link on their stands');
  assert.match(s, /sparkleMaterial\(mesh\.geometry, studio/, 'the Chat diamond\'s facet tracing on every stone');
  assert.match(s, /compileAsync\(root, camera, scene\)/, 'shaders compiled before a piece appears');
  assert.doesNotMatch(stands, /Math\.(min|max)\(\.\.\.pts/, 'no spread over many points');
});

test('the floating diamond takes any cut, with four voices to describe it', () => {
  assert.equal(DIAMOND_CUTS.length, 10); assert.equal(CUT_VOICES.length, 4);
  for (const c of DIAMOND_CUTS) {
    assert.ok(CUT_STORY[c].length > 120, c);
    if (existsSync('public/ames-engine/gallery-cuts')) assert.ok(existsSync(`public/ames-engine/gallery-cuts/${c}/stone-diamond.glb`), `${c} model`);
  }
  const route = readFileSync('src/app/api/cut-voice/route.ts', 'utf8');
  assert.match(route, /s-maxage=31536000/, 'each recording is made once and kept');
  assert.match(route, /never a voice made to sound like a real person/);
});

test('the visitor chooses the case colour, and can see the set unclasped', () => {
  const v = readFileSync('src/components/CollectionView.tsx', 'utf8'), s = readFileSync('src/components/CollectionScene.tsx', 'utf8');
  const stands = readFileSync('src/lib/boutique-stands.ts', 'utf8');
  for (const c of ['Ruby', 'Sapphire', 'Emerald', 'Amethyst', 'Rose', 'Onyx']) assert.match(stands, new RegExp(`\\b${c}: \\{ shell:`), c);
  assert.match(v, /<CaseSwatches \/>/); assert.match(v, /chooseCaseColour\(chosen === c \? null : c\)/, 'tap again: back to matching the silk');
  assert.match(s, /CASE_COLOURS\[caseNow\.current \?\? SILK_CASE\[b\]/);
  assert.match(v, /data-unclasp-toggle/); assert.match(s, /root = layOpen\(scaled, p\.category\)/);
});

test('a necklace settles on the bust as a real chain does: on the shoulders, never slipping off or stretching', async () => {
  const { __bust } = await import('../src/lib/boutique-stands.ts');
  const b = __bust.displayBust(1);
  for (const chain of [410, 440]) {
    const s = __bust.settleChain(b, __bust.restingLoop(b, chain).pts, chain);
    const ys = s.map(q => q.p.y); let len = 0; for (let i = 0; i < s.length; i++) len += s[i].p.distanceTo(s[(i + 1) % s.length].p);
    assert.ok(Math.max(...ys) > b.neckBase - 6, `${chain}: the back rests at the base of the neck`);
    assert.ok(Math.min(...ys) > b.base + 25, `${chain}: the front lies on the chest, not the foot`);
    assert.ok(len < chain * 1.08, `${chain}: the chain keeps its length (${len.toFixed(0)})`);
  }
});

test('the house collections lead with their photographs, and every piece can be looked at closer', () => {
  const v = readFileSync('src/components/CollectionView.tsx', 'utf8'), s = readFileSync('src/components/CollectionScene.tsx', 'utf8');
  assert.match(v, /PHOTOGRAPHED = new Set\(\['the-house-suite', 'the-everyday-suite'\]\)/);
  assert.match(v, /lookOf\(designs, resolved\) === houseLook/, 'only the set as photographed shows the photograph');
  assert.match(v, /data-turn-3d/); assert.match(v, /function CollectionPhoto\(/); assert.match(v, /touchAction: 'pan-y'/, 'a finger can still scroll the page');
  assert.match(s, /setFocus\(pick\(e\.clientX, e\.clientY\)\)/, 'hover looks closer in 3D'); assert.match(s, /onFocusRef\.current\?\.\(code\)/);
  assert.match(s, /ringCushion\(caseMats\.velvet\)/, 'every case has its ring cushion');
});

test('looking closer at a photographed piece brings in its own sharp close-up, laid exactly over it', async () => {
  const { existsSync } = await import('node:fs');
  const v = readFileSync('src/components/CollectionView.tsx', 'utf8');
  assert.match(v, /data-close-up=\{code\}/); assert.match(v, /-close-\$\{code\}\.webp/);
  assert.match(v, /near \? 4\.2 : 2\.2/, 'nearer only where a close-up keeps it sharp');
  for (const id of ['the-house-suite', 'the-everyday-suite']) for (const mode of ['stands', 'open']) {
    const spots = JSON.parse(readFileSync(`public/collections/photos/${id}-${mode}.json`, 'utf8'));
    for (const [code, v2] of Object.entries(spots)) {
      if (!v2.close) continue;
      const [a, b, c, d] = v2.close, [x0, y0, x1, y1] = v2.box;
      assert.ok(a <= x0 && b <= y0 && c >= x1 && d >= y1, `${id} ${code}: the close-up covers the piece`);
      assert.ok(existsSync(`public/collections/photos/${id}-${mode}-close-${code}.webp`), `${id}-${mode} ${code} close-up published`);
    }
  }
  const stands = readFileSync('src/lib/boutique-stands.ts', 'utf8');
  assert.match(stands, /clearOfBust\(b, L\)/, 'a pendant rests against the chest, never inside the bust');
  assert.match(readFileSync('src/lib/unclasp.ts', 'utf8'), /category === 'necklace' && layChainFlat\(scaled\)/, 'unclasped, the necklace lies flat on the velvet, never standing up off it');
  assert.match(stands, /pebble\(vGrain/, 'the case is covered in grained leather, not a plain gloss');
  const photo = readFileSync('scripts/blender/collection_photo.py', 'utf8');
  assert.match(photo, /def facet\(o\)/, 'cut stones are flat-faceted in the photographs');
  assert.match(photo, /glossy_bounces = 1[0-9]/, "a diamond's light needs many reflections to come back out");
  assert.match(photo, /ShaderNodeTexVoronoi/, 'the photographs show the leather grain too');
});

test('a set or a piece can be photographed in the browser, light-traced, and the chat box is always in reach', () => {
  const t = readFileSync('src/lib/trace-collection.ts', 'utf8'), v = readFileSync('src/components/CollectionView.tsx', 'utf8');
  const j = readFileSync('src/components/EngineJewelryViewer.tsx', 'utf8'), s = readFileSync('src/components/CollectionScene.tsx', 'utf8');
  assert.match(t, /WebGLPathTracer/); assert.match(t, /function plain\(/, 'compressed piece geometry is made plain before tracing');
  assert.match(t, /ior = clear \? 2\.417/, 'diamonds refract as diamonds'); assert.match(t, /DenoiseMaterial/);
  assert.match(t, /export async function traceCollection/); assert.match(t, /export function traceScene/);
  assert.match(v, /data-photograph-set/); assert.match(v, /photograph=\{traced && !photo\}/, 'a set without a house photograph is light-traced');
  assert.match(s, /camera\.layers\.set\(1\)/, 'under the photograph the live view keeps only the shadow');
  assert.match(j, /data-viewer-photograph/); assert.match(j, /_roots\.get\(canvas\)/);
  const page = readFileSync('src/app/app/page.tsx', 'utf8');
  assert.match(page, /position: 'sticky', bottom: 0, zIndex: 5 \}\} data-chat-composer/, 'the chat box stays on screen');
  assert.match(readFileSync('src/components/ChatVisualStage.tsx', 'utf8'), /calc\(100dvh - 390px\)/);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.ok(pkg.dependencies['three-gpu-pathtracer'] && pkg.dependencies['@react-three/fiber'], 'the light tracer is a direct dependency');
});

test('zooming lands on the stones, never on the empty middle of a piece', async () => {
  const { detailOf } = await import('../src/lib/look-closer.ts'); const { Vector3 } = await import('three');
  const whole = { at: new Vector3(0, 0, 0), r: 1 };
  // a hair pin: small stones along the crest, the outline's middle between its bare legs
  const crest = [-0.3, -0.15, 0, 0.15, 0.3].map(x => ({ at: new Vector3(x, 0.9 - x * x, 0), r: 0.07 }));
  const pin = detailOf(crest, whole); assert.ok(pin.at.y > 0.75, 'the hair pin zooms to its crest'); assert.ok(pin.r < 0.5);
  // a charm: one sapphire among many small diamonds
  const charm = detailOf([{ at: new Vector3(0, -0.5, 0), r: 0.12 }, { at: new Vector3(0.2, -0.4, 0), r: 0.04 }], whole);
  assert.ok(charm.at.distanceTo(new Vector3(0, -0.5, 0)) < 1e-6, 'the charm zooms to its main stone');
  // stones all round a bracelet: a stone, not the hole in the middle
  const ring = Array.from({ length: 40 }, (_, i) => ({ at: new Vector3(Math.cos(i / 40 * 2 * Math.PI), Math.sin(i / 40 * 2 * Math.PI), 0), r: 0.05 }));
  assert.ok(detailOf(ring, whole).at.length() > 0.9);
  assert.ok(detailOf([], whole).at.length() === 0);
  const j = readFileSync('src/components/EngineJewelryViewer.tsx', 'utf8'), t = readFileSync('src/lib/trace-collection.ts', 'utf8'), s = readFileSync('src/components/CollectionScene.tsx', 'utf8');
  assert.match(j, /data-viewer-closer/); assert.match(readFileSync('src/components/CustomDesigns.tsx', 'utf8'), /fit=\{\(design\.category === 'accessory'/);
  assert.doesNotMatch(s, /UnrealBloomPass/, 'no glow over the lettering, hinges and metal'); assert.match(s, /samples: 4/);
  assert.match(t, /studio volume/, 'a stone photographs in the colour the live view shows'); assert.match(t, /if \(loose\) v \*= 0\.14/); assert.match(t, /watch crystal/);
});
