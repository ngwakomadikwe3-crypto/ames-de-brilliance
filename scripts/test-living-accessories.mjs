// The accessories work in the hand (owner, 22 Dec 2026: "intuitive and alive not dead jewelry"). A joint is a cut through
// a welded model, so a changed model could leave a sliver of metal hanging where the moving part used to be.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { LIVES, lifeOf, splitIndex } from '../src/lib/living-piece.ts';
globalThis.self ??= globalThis; globalThis.ProgressEvent ??= class {};

async function cut(code) {
  const dir = `public/atelier/designs/${code}/`, b = readFileSync(dir + readdirSync(dir).find(f => f.endsWith('.glb')));
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); const g = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  let metal, body; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && /_metal$/i.test(o.name)) metal = o; if (/^AMES_piece/.test(o.name)) body = o.parent; });
  const local = new Matrix4().copy(body.matrixWorld).invert().multiply(metal.matrixWorld), geo = metal.geometry, pos = geo.attributes.position, life = LIVES[code];
  const raw = Array.from({ length: pos.count }, (_, i) => new Vector3().fromBufferAttribute(pos, i).applyMatrix4(local)), xs = raw.map(p => p.x);
  const mm = (Math.max(...xs) - Math.min(...xs)) / life.width, v = raw.map(p => p.divideScalar(mm));
  return { v, geo, lists: splitIndex(geo, new Matrix4().makeScale(1 / mm, 1 / mm, 1 / mm).multiply(local), life.joints.map(j => j.part)) };
}
// the separate pieces of metal in a list of triangles, by touching corners: triangles in each, and where it is
function islands(v, l) {
  const up = new Map(), key = i => v[i].toArray().map(n => n.toFixed(3)).join(), find = k => { while (up.get(k) !== k) k = up.get(k); return k; };
  for (const i of l) up.set(key(i), key(i));
  for (let i = 0; i < l.length; i += 3) { const a = find(key(l[i])); for (const j of [1, 2]) { const b = find(key(l[i + j])); if (b !== a) up.set(b, a); } }
  const out = new Map(); for (let i = 0; i < l.length; i += 3) { const k = find(key(l[i])), o = out.get(k) ?? { n: 0, at: v[l[i]].toArray().map(x => +x.toFixed(1)) }; o.n++; out.set(k, o); }
  return [...out.values()].sort((x, y) => y.n - x.n);
}

for (const code of Object.keys(LIVES)) test(`${code}: every triangle goes to one part, and each part has metal`, async () => {
  const c = await cut(code); assert.equal(c.lists.flat().length, c.geo.index.count); for (const l of c.lists) assert.ok(l.length > 100, `${l.length}`);
  for (const l of c.lists) { const q = islands(c.v, l); assert.equal(q.length, 1, `loose metal: ${JSON.stringify(q.slice(1))}`); }
});

test('each accessory finds its life by its address, other designs none', () => {
  for (const code of ['S8', 'A2', 'A3', 'A4', 'A5']) assert.equal(lifeOf(`/atelier/designs/${code}/x.glb`), code);
  assert.equal(lifeOf('/atelier/designs/N1/x.glb'), null);
});

test('one button for the whole app: white with dark-green ink, a choice outlined until chosen', () => {
  const css = readFileSync('src/app/globals.css', 'utf8'), quiz = readFileSync('src/components/StoneStories.tsx', 'utf8'), view = readFileSync('src/components/EngineJewelryViewer.tsx', 'utf8');
  assert.match(css, /\.ames-pill\.ames-pill\[aria-pressed='true'\][\s\S]{0,260}background: #ffffff !important; color: #0c3b2e !important/);
  assert.match(quiz, /background: ?'#ffffff', ?color: ?'#0c3b2e'/); assert.match(view, /data-viewer-act/);
});
