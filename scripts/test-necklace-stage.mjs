// node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-necklace-stage.mjs
// Every necklace on its stand, and the living metal (the owner, 24 Dec 2026: a necklace half unclasped was a string
// floating in the air). A worn chain keeps its links together and lies on the form; an open one is an even U on the pad.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { stageNecklace } from '../src/lib/necklace-stage.ts';
globalThis.self ??= globalThis;
const load = async f => { const b = readFileSync(f), l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return (await l.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')).scene; };
const design = c => `public/atelier/designs/${c}/` + readdirSync(`public/atelier/designs/${c}`).find(f => f.endsWith('.glb'));
const linksOf = root => { const a = []; root.traverse(o => { if (typeof o.userData.ames_link === 'number') a.push(o); }); return a.sort((x, y) => x.userData.ames_link - y.userData.ames_link); };
const at = o => o.getWorldPosition(new Vector3());
const NECKLACES = ['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7'].map(design).concat('public/ames-engine/ames-pear-fringe-necklace/web/pear-fringe-necklace-v3.glb');

for (const file of NECKLACES) test(`${file.split('/').pop()}: worn without a gap, open as an even U`, async () => {
  const root = await load(file); root.updateMatrixWorld(true);
  const links = linksOf(root), n = links.length, was = links.map((l, i) => at(l).distanceTo(at(links[(i + 1) % n])));
  const t0 = performance.now(), stage = stageNecklace(root, 'Emerald'); assert.ok(stage, 'it has a stage'); assert.ok(performance.now() - t0 < 6000, 'and quickly');
  root.updateMatrixWorld(true);
  const mm = was.reduce((a, v) => a + v, 0) / 440;   // about a millimetre in the model's own units
  links.forEach((l, i) => { const now = at(l).distanceTo(at(links[(i + 1) % n])); assert.ok(Math.abs(now - was[i]) < Math.max(1.6 * mm, was[i] * 0.3), `link ${i}: ${(was[i] / mm).toFixed(1)} -> ${(now / mm).toFixed(1)} mm`); });
  const P = links.map(at), mid = stage.frame.clone().applyMatrix4(root.matrixWorld), xs = P.map(p => p.x);
  assert.ok(Math.abs(Math.max(...xs) + Math.min(...xs)) < (Math.max(...xs) - Math.min(...xs)) * 0.06, 'hangs level, both sides alike');
  const low = P.reduce((a, p) => (p.y < a.y ? p : a)); assert.ok(mid.containsPoint(low.clone().setZ((mid.min.z + mid.max.z) / 2)), 'its front is in the picture');
  assert.ok(stage.open && stage.open.size === n && stage.openFrame, 'it can be laid open');
  const o = links.map(l => stage.open.get(l.userData.ames_link).p.clone().applyMatrix4(l.parent.matrixWorld));
  for (let i = 0; i < n - 1; i++) assert.ok(o[i].distanceTo(o[i + 1]) < was[i] * 1.3 + mm, `open: links ${i} and ${i + 1} together`);
  assert.ok(o[0].distanceTo(o[n - 1]) > 30 * mm, 'the clasp ends lie apart');
  assert.ok(Math.abs(o[0].y - o[n - 1].y) < 8 * mm, 'and level with one another');
  stage.dispose();
});

test('the kids\' and seniors\' pendants hang on a chain from their own bail', async () => {
  for (const code of ['K3', 'K7', 'K11', 'K14', 'S7', 'S9', 'S11', 'S14']) {
    const root = await load(design(code)); root.updateMatrixWorld(true); const stage = stageNecklace(root, 'Emerald'); assert.ok(stage, code);
    let chain = null; root.traverse(o => { if (o.name === 'Fine chain') chain = o; }); assert.ok(chain, `${code}: a chain`);
    chain.updateWorldMatrix(true, false); const metal = []; root.traverse(o => { if (o.isMesh && / metal$/i.test(o.name.replace(/_/g, ' '))) metal.push(o); });
    const own = new Box3().setFromObject(metal[0]), a = chain.geometry.getAttribute('position'), v = new Vector3(); let nearest = Infinity;
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(chain.matrixWorld); nearest = Math.min(nearest, Math.hypot(v.x - (own.min.x + own.max.x) / 2, v.y - own.max.y)); }
    assert.ok(nearest < 0.0022, `${code}: the chain runs through the bail (${(nearest * 1000).toFixed(1)} mm)`); stage.dispose();
  }
});

test('other pieces are left alone', async () => { for (const c of ['R1', 'B1', 'E1', 'S5']) assert.equal(stageNecklace(await load(design(c)), 'Emerald'), null, c); });

test('the stage and the living metal are laid in on every build, after the stones', () => {
  const p = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  for (const k of ['predev', 'prebuild']) assert.match(p[k], /prepare-real-diamond\.mjs && node scripts\/prepare-necklace-stage\.mjs && node scripts\/prepare-living-metal\.mjs/, k);
  const shade = readFileSync('node_modules/ames-engine/src/engine/renderer/ContactShadow.tsx', 'utf8'), studio = readFileSync('node_modules/ames-engine/src/engine/jewelry/PhysicalStudioModel.tsx', 'utf8');
  assert.match(shade, /AMES_DEPTH/); assert.match(shade, /vAmesAt/); assert.match(studio, /amesStageNecklace/); assert.match(studio, /amesWhole\(root,bounds/);
  assert.match(readFileSync('src/components/EngineJewelryViewer.tsx', 'utf8'), /amesStageNecklace/);
});

test('every build starts from a clean engine, so a kept node_modules never holds an older look', () => {
  const p = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  for (const k of ['predev', 'prebuild']) assert.ok(p[k].startsWith('node scripts/restore-engine.mjs && '), k);
});
