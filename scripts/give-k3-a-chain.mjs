// The Little Heart (K3) hung on a plain wire hoop. It now hangs on a real cable chain: oval links, each turned a quarter
// from the last, along the drape of the house's own chains. node scripts/give-k3-a-chain.mjs [in.glb] out.glb (unpacked)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [src, out] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(src), root = doc.getRoot();
const node = root.listNodes().find(n => / chain$/.test(n.getName())), prim = node.getMesh().listPrimitives()[0];
const HALF = 25, TOP = 70.3, LOW = 6.2, W = .2, L = 1.9, B = 1.25;           // mm: half width, top, where it passes the bail; wire radius, link length and width
// the drape: a soft V from the bail up to rounded shoulders, closed at the back of the neck
const half = t => t < .78 ? [HALF * Math.sin(t / .78 * Math.PI / 2) ** .92, LOW + (TOP - LOW - 12) * (t / .78) ** 1.75] : [HALF * Math.cos((t - .78) / .22 * Math.PI / 2), TOP - 12 + 12 * Math.sin((t - .78) / .22 * Math.PI / 2)];
const line = []; for (let i = 0; i <= 4000; i++) line.push(half(i / 4000)); const all = [...line, ...line.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
const run = [0]; for (let i = 1; i < all.length; i++) run.push(run[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
const total = run.at(-1), count = 2 * Math.round(total / (L - 2.15 * W) / 2), P = [], N = [], I = [], S = 22, R = 8; let k = 0;
const at = d => { d = (d + total) % total; while (k && run[k] > d) k--; while (run[k + 1] < d) k++; const f = (d - run[k]) / (run[k + 1] - run[k] || 1); return all[k].map((v, j) => v + (all[k + 1][j] - v) * f); };
for (let i = 0; i < count; i++) {
  const d = i * total / count, c = at(d), a = at(d - .6), b = at(d + .6), l = Math.hypot(b[0] - a[0], b[1] - a[1]), T = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, 0];
  const turn = (i % 2 ? 1 : 0) * Math.PI / 2 + .45, flat = [-T[1], T[0], 0], U = [flat[0] * Math.cos(turn), flat[1] * Math.cos(turn), Math.sin(turn)], V = [-flat[0] * Math.sin(turn), -flat[1] * Math.sin(turn), Math.cos(turn)], base = P.length / 3;
  for (let s = 0; s < S; s++) {
    const q = s / S * 2 * Math.PI, rx = B / 2 - W, st = L / 2 - W - rx, x = Math.cos(q) * rx + Math.sign(Math.cos(q)) * st * Math.min(1, Math.abs(Math.cos(q)) * 4), y = Math.sin(q) * rx;   // a stadium: straight sides, round ends
    for (let r = 0; r < R; r++) { const w = r / R * 2 * Math.PI, o = Math.cos(w), e = Math.sin(w), n = [0, 1, 2].map(j => (T[j] * Math.cos(q) + U[j] * Math.sin(q)) * o + V[j] * e); N.push(...n); P.push(...[0, 1, 2].map(j => (c[j] ?? -.15) + T[j] * x + U[j] * y + n[j] * W)); }
  }
  for (let s = 0; s < S; s++) for (let r = 0; r < R; r++) { const A = base + s * R + r, Bn = base + ((s + 1) % S) * R + r, C = base + ((s + 1) % S) * R + (r + 1) % R, D = base + s * R + (r + 1) % R; I.push(A, Bn, C, A, C, D); }
}
// outward faces
const g = I.slice(0, 3).map(i => P.slice(i * 3, i * 3 + 3)), u = g[1].map((v, j) => v - g[0][j]), v = g[2].map((x, j) => x - g[0][j]), nx = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
if (nx.reduce((t, x, j) => t + x * N[I[0] * 3 + j], 0) < 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
const buf = root.listBuffers()[0], acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
for (const s of prim.listSemantics()) prim.setAttribute(s, null);
prim.setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N))).setIndices(acc('SCALAR', new Uint32Array(I)));
await io.write(out, doc); console.log(count, 'links,', total.toFixed(0), 'mm of chain');
