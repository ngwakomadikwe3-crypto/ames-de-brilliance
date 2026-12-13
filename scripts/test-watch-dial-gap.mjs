// No watch shows the background through its face (Dec 2026, the owner: "the face of the watch also shows the
// background, which every watch is doing"). Between a dial's edge and the bezel there must be metal (the flange):
// rays aimed into the bezel's opening, straight on and tilted as a turning watch is seen, must all hit the piece.
//   node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-watch-dial-gap.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Box3, Raycaster, Vector3 } from 'three';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
/** The model's shape only: textures are dropped (node has no image decoder, and rays need none). */
const load = file => new Promise((res, rej) => {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString());
  delete j.textures; delete j.images; delete j.samplers;
  for (const m of j.materials ?? []) { for (const k of Object.keys(m)) if (/Texture$/.test(k)) delete m[k]; if (m.pbrMetallicRoughness) for (const k of Object.keys(m.pbrMetallicRoughness)) if (/Texture$/.test(k)) delete m.pbrMetallicRoughness[k]; delete m.extensions; }
  let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]);
  const rest = b.subarray(20 + n), head = Buffer.alloc(20); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + s.length + rest.length, 8); head.writeUInt32LE(s.length, 12); head.write('JSON', 16);
  const out = Buffer.concat([head, s, rest]);
  loader.parse(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength), '', g => res(g.scene), rej);
});

/** Every committed model with a dial (the watches the app shows). */
export const watchFiles = () => execSync("git ls-files 'public/**/*.glb'", { encoding: 'utf8' }).split('\n').filter(Boolean).filter(f => {
  const b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString());
  return (j.nodes ?? []).some(x => x.name === 'Dial');
});

/** Rays that pass through the face to the background: [count, sample]. */
export async function seeThrough(file) {
  const scene = await load(file); scene.updateMatrixWorld(true);
  const solid = [], bezel = []; let dial;
  scene.traverse(o => {
    if (!o.isMesh) return;
    const glass = o.userData.ames_glass || o.parent?.userData.ames_glass || /glass|crystal/i.test(o.name);
    if (!glass) solid.push(o);
    if (/^bezel/i.test(o.name) || /^bezel/i.test(o.parent?.name ?? '')) bezel.push(o);
    if (o.name === 'Dial' || o.parent?.name === 'Dial') dial ??= o;
  });
  if (!dial || !bezel.length) return [0, ''];
  const box = new Box3(); bezel.forEach(b => box.expandByObject(b));
  const dz = new Box3().setFromObject(dial).max.z, size = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
  const ray = new Raycaster(), hit = (o, d, set = solid) => { ray.set(o, d.clone().normalize()); ray.far = 1; return ray.intersectObjects(set, false).length > 0; };
  const up = new Vector3(0, 0, 1), top = box.max.z + size.x;
  let bad = 0, sample = '';
  for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) {
    const p = new Vector3(box.min.x + size.x * i / 40, box.min.y + size.y * j / 40, dz + 1e-5);
    // inside the bezel's opening: straight down misses the bezel, but the bezel surrounds the point
    if (hit(new Vector3(p.x, p.y, top), up.clone().negate(), bezel)) continue;
    const mid = new Vector3(p.x, p.y, (box.min.z + box.max.z) / 2);
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, y]) => hit(mid, new Vector3(x, y, 0), bezel))) continue;
    for (const tilt of [0, 25, 45]) for (let a = 0; a < (tilt ? 8 : 1); a++) {
      const t = tilt * Math.PI / 180, az = a * Math.PI / 4, d = new Vector3(Math.sin(t) * Math.cos(az), Math.sin(t) * Math.sin(az), Math.cos(t));
      // a ray from the viewer through p: it must hit something before or after p
      const from = p.clone().addScaledVector(d, .2);
      ray.set(from, d.clone().negate()); ray.far = .4;
      // the studio draws metal from both sides (prepare-metal-sides), so any face counts; a pavé layout's
      // placeholder mesh is replaced by its melee and does not
      const hs = ray.intersectObjects(solid, false).filter(h => !h.object.userData.ames_pave_layout);
      if (!hs.length) { bad++; sample ||= `at (${(p.x * 1000).toFixed(1)}, ${(p.y * 1000).toFixed(1)}) mm, ${tilt}°`; }
    }
  }
  void c; return [bad, sample];
}

test('the studio draws metal from both sides, so a part modelled inside-out still closes the face', () => {
  const m = readFileSync('node_modules/ames-engine/src/engine/jewelry/jewelryGlbMaterials.ts', 'utf8');
  assert.ok(m.includes('side: DoubleSide, /* amesMetalSides'), 'prepare-metal-sides.mjs not applied');
  assert.equal(readFileSync('package.json', 'utf8').match(/prepare-metal-sides\.mjs/g)?.length, 2, 'in predev and prebuild');
});

test('no watch face shows the background between the dial and the bezel', async () => {
  const files = watchFiles(); assert.ok(files.length >= 5, 'watch models found: ' + files.length);
  const bad = [];
  for (const f of files) { const [n, s] = await seeThrough(f); if (n) bad.push(`${f}: ${n} rays ${s}`); }
  assert.deepEqual(bad, [], 'see-through faces:\n' + bad.join('\n'));
});
