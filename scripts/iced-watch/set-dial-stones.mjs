// The AMES iced watch (Boutique; Square, Slim, Round and the pink-and-yellow model): its twelve hour diamonds stood
// taller than the hands, so they sat over them, up against the glass (the owner, 21 Dec 2026: "the diamonds are on the
// glass of the watch"). Each stone is set down into the dial so its table sits just under the hour hand, and the dial
// is printed AMES only (scripts/iced-watch/dial-ames-only.py). Run once per model; re-running changes nothing.
//   node scripts/iced-watch/set-dial-stones.mjs <dial.jpeg> public/ames-engine/ames-iced-watch/web/watch-square.glb ...
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readFileSync } from 'node:fs';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [dial, ...files] = process.argv.slice(2), image = readFileSync(dial);
const mul = (m, v, w = 1) => [0, 1, 2].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * w);
function zRange(node) {
  const W = node.getWorldMatrix(); let lo = Infinity, hi = -Infinity; const e = [];
  for (const p of node.getMesh().listPrimitives()) { const a = p.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) { const z = mul(W, a.getElement(i, e))[2]; lo = Math.min(lo, z); hi = Math.max(hi, z); } }
  return [lo, hi];
}
function inverse3(m) {   // the 3×3 part of a column-major 4×4
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [[A, -(b * i - c * h), b * f - c * e], [B, a * i - c * g, -(a * f - c * d)], [C, -(a * h - b * g), a * e - b * d]].map(r => r.map(x => x / det));
}
for (const file of files) {
  const doc = await io.read(file), nodes = doc.getRoot().listNodes();
  const hand = nodes.find(n => n.getName() === 'Hour hand mesh'), stones = nodes.filter(n => /^Dial diamond \d+$/.test(n.getName()) && n.getMesh());
  if (!hand || stones.length !== 12) throw Error(`${file}: expected an hour hand and twelve dial diamonds`);
  const under = zRange(hand)[0] - 0.00008;            // 0.08 mm under the hour hand
  let moved = 0;
  for (const s of stones) {
    const dz = under - zRange(s)[1]; if (dz > -1e-6) continue;   // already set down
    const P = s.getParentNode() ? s.getParentNode().getWorldMatrix() : [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1], inv = inverse3(P);
    const local = inv.map(r => r[2] * dz), t = s.getTranslation();
    s.setTranslation([t[0] + local[0], t[1] + local[1], t[2] + local[2]]); moved++;
  }
  for (const m of doc.getRoot().listMaterials()) { const t = m.getBaseColorTexture(); if (t && /dial/i.test(m.getName()) && t.getMimeType() === 'image/jpeg') t.setImage(image); }
  await io.write(file, doc);
  console.log(file.split('/').pop(), 'stones set down:', moved, 'tops now', zRange(stones[0])[1].toFixed(5), 'hour hand from', zRange(hand)[0].toFixed(5));
}
