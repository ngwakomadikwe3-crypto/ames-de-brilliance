// The Watch Roll shows how it is used (Dec 2026, the owner: "make sure the watches are staged inside the accessories
// for people to see how it works and the watch can be removed"; then "this looks far from reality and it looks like a
// toy"). As a real roll carries them: each watch is fastened round its own soft suede bolster, dial up, the whole
// bracelet showing round the cushion and the clasp resting on the lining; a gap between bolsters. The first version
// sat the watch heads on the roll's flat box pillows with the bracelets lost inside them (the toy look), so the box
// pillows are replaced by bolsters made to fit the watch's bracelet. The rest of the roll (leather, AMES, lid, lining,
// snap) is untouched. The watches are one group, "Staged watches", which the page hides and shows (ames:hide).
// Re-runnable on staged or unstaged rolls. Checks the watches stay inside the lining and clear the closed lid.
//   node scripts/stage-roll-watches.mjs
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

export const STAGED = 'Staged watches', BOLSTERS = 'Watch bolsters';
const WATCH = 'public/atelier/designs/W1/W1-classic-pave-watch.glb';
// mm, from scripts/ames-pieces/watch-case.mjs: pillow pitch, the lining's inner radius, the lid's lining radius
const LINING = 44.5, LID_INNER = 45.4;
// one cushion a watch, together filling the roll from end wall to end wall (the owner, 19 Dec 2026: "fit the cushion and
// watch nicely inside the watch roll"; a 56 mm cushion had stood loose in an 86 mm room): the room inside is 70 mm a watch
// and 14.4 more, less half a millimetre at each end
const pitchOf = count => (70 * count + 13.4) / count, GAP = .5;
const TILT = -90 * Math.PI / 180, Q = [Math.sin(TILT / 2), 0, 0, Math.cos(TILT / 2)];   // dial (+z) up (+y); 12 o'clock to the back

const drop = (node) => { const all = []; node.traverse(n => all.push(n)); all.forEach(n => n.dispose()); };
function cloneTree(doc, node) {
  const copy = doc.createNode(node.getName()).setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale())
    .setMesh(node.getMesh()).setExtras(structuredClone(node.getExtras()));
  for (const child of node.listChildren()) copy.addChild(cloneTree(doc, child));
  return copy;
}
/** Every vertex of a subtree, in the roll's millimetres: [x, y, z, isHead]. */
function vertices(node) {
  const out = [], walk = (n, head) => {
    head ||= /^Watch head/.test(n.getName());
    const mesh = n.getMesh();
    if (mesh) { const w = n.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) { const pos = prim.getAttribute('POSITION'), v = [0, 0, 0];
        for (let k = 0; k < pos.getCount(); k++) { pos.getElement(k, v);
          out.push([(w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12]) * 1000, (w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13]) * 1000,
            (w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]) * 1000, head]); } } }
    for (const c of n.listChildren()) walk(c, head);
  };
  walk(node, false); return out;
}

/** A stuffed suede cushion along x (the owner, 19 Dec 2026: "the cushion inside is not realistic"; it had been one smooth
 *  drum). Made as a saddler makes one: a sleeve drawn tight where the bracelet holds it and full on either side, creases
 *  running out from under the bracelet, a piped seam at each end and a round end panel gathered into it. room(u, k) is
 *  how far out the suede may come there before it meets the watch. In the roll root's millimetres. */
const noise = k => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
function bolster(x0, section, yc, room, len) {
  const NT = 252, TAU = 2 * Math.PI, half = len / 2, SEAM = half - 3.1, CORD = .85;
  const at = t => { const q = ((t / TAU) % 1 + 1) % 1 * section.length, k = Math.floor(q), f = q - k; return section[k % section.length] * (1 - f) + section[(k + 1) % section.length] * f; };
  // the creases: about twenty-six soft folds round the sleeve, each with its own place, depth and reach, a different set per side
  const folds = [-1, 1].map(side => Array.from({ length: 26 }, (_, k) => { const n = q => noise(k * 7 + q + side * 91);
    return { t: (k + .75 * (n(1) - .5)) / 26 * TAU, w: .045 + .05 * n(2), d: .35 + .75 * n(3) ** 1.5, reach: 5 + 9 * n(4), lean: (n(5) - .5) * .02 }; }));
  const crease = (u, t, from) => { let q = 0; const a = Math.abs(u) - from; for (const f of folds[u < 0 ? 0 : 1]) { let g = t - f.t - f.lean * a; g -= TAU * Math.round(g / TAU);
    const along = Math.max(0, 1 - Math.abs(a - 1.5) / f.reach); q += f.d * Math.exp(-((g / f.w) ** 2)) * along * along * (3 - 2 * along); } return q; };
  const BAND = 9.5;                                                     // half the bracelet's width, where the sleeve is held
  const radius = (u, t) => {
    const a = Math.abs(u), v = Math.min(1, Math.max(0, (a - BAND) / (SEAM - BAND)));
    // stuffed either side of the bracelet until it meets the lining all round, front, back and beneath; above, it rises
    // beside the case and no higher, so the lid closes over it
    const sy = Math.sin(t), wall = -yc * sy + Math.sqrt(Math.max(0, (LINING - .5) ** 2 - (yc * Math.cos(t)) ** 2)), ease = q => { const c = Math.min(1, Math.max(0, q)); return c * c * (3 - 2 * c); };
    // the filled shape: the lining's round below, a level, softly rounded top; the two run into each other with no edge
    const TOP = 14, over = sy > .02 ? (TOP - yc) / sy : 1e4, shape = (wall ** -4.5 + over ** -4.5) ** (-1 / 4.5), shoulder = ease((a - BAND) / 15);
    const full = Math.max(0, shape + .4 - at(t)) * shoulder - 3.2 * Math.max(0, (a - (SEAM - 8)) / 8) ** 2.2;
    const lump = .35 * Math.sin(2 * t + u * .11 + 1.3) + .28 * Math.sin(3 * t - u * .17) + .2 * Math.sin(5 * t + u * .23 + .6);
    const gather = v > .55 ? .2 * ((v - .55) / .45) ** 2 * Math.sin(38 * t + 2.4 * Math.sin(5 * t)) : 0;  // drawn into the piping
    const r = at(t) + full + lump * Math.min(1, a / BAND) - 1.15 * crease(u, t, BAND) - gather;
    return Math.min(r, room(u, t));
  };
  const P = [], UV = [], I = [], N = [];
  const patch = (nu, pos, uv, flip, out) => { const base = P.length / 3, r = NT + 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= NT; j++) { P.push(...pos(i / nu, TAU * j / NT)); UV.push(...uv(i / nu, TAU * j / NT)); }
    const own = []; let outward = 0; for (let i = 0; i < nu; i++) for (let j = 0; j < NT; j++) { const p = base + i * r + j; own.push(...(flip ? [p, p + r, p + 1, p + 1, p + r, p + r + 1] : [p, p + 1, p + r, p + 1, p + r + 1, p + r])); }
    const acc = new Float64Array((nu + 1) * r * 3);
    for (let k = 0; k < own.length; k += 3) { const [A, B, C] = [own[k], own[k + 1], own[k + 2]].map(q => q * 3), u = [0, 1, 2].map(q => P[B + q] - P[A + q]), v = [0, 1, 2].map(q => P[C + q] - P[A + q]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [A, B, C]) for (let m = 0; m < 3; m++) acc[q - base * 3 + m] += n[m];
      outward += out ? out(A / 3, n) : n[0] * (P[A] - x0) + n[1] * (P[A + 1] - yc) + n[2] * P[A + 2]; }
    if (!(outward > 0)) throw Error('the cushion is inside out');   // it was, until 19 Dec 2026: one saw through it to its far wall
    for (let i = 0; i <= nu; i++) for (let m = 0; m < 3; m++) { const a = i * r * 3 + m, b = a + NT * 3; acc[a] = acc[b] = acc[a] + acc[b]; }   // the sleeve closes without a line
    for (let q = 0; q < acc.length; q += 3) { const l = Math.hypot(acc[q], acc[q + 1], acc[q + 2]) || 1; N.push(acc[q] / l, acc[q + 1] / l, acc[q + 2] / l); } for (const q of own) I.push(q); };
  const mean = section.reduce((q, v) => q + v, 0) / section.length, ring = (u, t, rad) => [x0 + u, yc + rad * Math.sin(t), rad * Math.cos(t)];
  patch(150, (f, t) => { const u = -SEAM + 2 * SEAM * f; return ring(u, t, radius(u, t)); }, (f, t) => [(-SEAM + 2 * SEAM * f) / 256 + .5, t * mean / 256 + .5], true);
  for (const side of [-1, 1]) {
    const edge = t => radius(side * SEAM, t);
    // the end panel: pulled in at the seam, full in the middle, gathers running in from the edge
    patch(26, (f, t) => { const r = edge(t) * (1 - f), swell = 2.7 * Math.sin(Math.PI / 2 * Math.min(1, f * 1.5)) ** .75, pleat = .4 * Math.max(0, 1 - f * 2.6) ** 1.5 * Math.min(1, f * 12) * Math.sin(38 * t + 2.4 * Math.sin(5 * t));
      return ring(side * (SEAM + swell + pleat), t, r); }, (f, t) => [edge(t) * (1 - f) * Math.cos(t) / 256 + .5, edge(t) * (1 - f) * Math.sin(t) / 256 + .25], side > 0);
    // the piping: a covered cord sewn round the seam
    patch(12, (f, t) => { const a = TAU * f, calm = [-3, -2, -1, 0, 1, 2, 3].reduce((q, o) => q + edge(t + o * .055), 0) / 7, out = Math.min(calm + .25, room(side * SEAM, t) - CORD); return ring(side * (SEAM + .15 + CORD * Math.cos(a)), t, out + CORD * Math.sin(a)); }, (f, t) => [f * .02 + .1, t * mean / 256], side < 0);
  }
  return { P, N, UV, I };
}

const files = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
for (const file of files) {
  const doc = await io.read(file), scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const root = scene.listChildren()[0], count = Number(file.match(/-(\d)\.glb$/)[1]);
  for (const old of root.listChildren().filter(n => [STAGED, BOLSTERS, 'Watch pillows'].includes(n.getName()))) drop(old);
  await doc.transform(prune({ keepAttributes: true }));   // the leather's grain is drawn from attributes no texture names
  const lining = doc.getRoot().listMaterials().find(m => /suede/i.test(m.getName()) && !/bolster/i.test(m.getName()));
  if (!lining) throw Error(file + ': no suede lining material');
  // The bolsters a shade paler than the lining, so the cushion is plainly seen under the watch (the owner, 19 Dec 2026:
  // a dark one vanished in the shade and the watch seemed to float).
  const suede = doc.getRoot().listMaterials().find(m => m.getName() === 'Cream suede bolster')
    ?? lining.clone().setName('Cream suede bolster');
  suede.setBaseColorFactor([.68, .57, .42, 1]);

  const watch = await io.read(WATCH), before = new Set(doc.getRoot().listScenes());
  mergeDocuments(doc, watch);
  const added = doc.getRoot().listScenes().find(s => !before.has(s)), watchRoot = added.listChildren()[0];
  const staged = doc.createNode(STAGED).setExtras({ ames_staged: { label: 'watches', design: 'W1' } });
  root.addChild(staged);
  // a gold watch (the owner, 19 Dec 2026): the same W1, in its yellow gold
  watchRoot.traverse(n => n.getMesh()?.listPrimitives().forEach(q => { const m = q.getMaterial(), name = m?.getName() ?? '';
    if (/white gold/i.test(name)) m.setName(name.replace(/white gold/i, 'yellow gold')).setBaseColorFactor([1, .71, .30, 1]); }));

  let first, fit;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitchOf(count), holder = doc.createNode(`${STAGED} ${i + 1}`).setRotation(Q).setTranslation([x, 0, 0]);
    staged.addChild(holder);
    for (const part of [...(i ? first : watchRoot).listChildren()]) {
      const node = i ? cloneTree(doc, part) : part, e = { ...node.getExtras() };
      delete e.ames_link; delete e.ames_flat_x; node.setExtras(e);   // carried, never unclasped or laid flat
      holder.addChild(node);
    }
    first ??= holder;
    if (!fit) {
      // Seat the watch as low as the lining lets it: every vertex inside the lining (the clasp rests on it).
      const vs = vertices(holder); let lift = -Infinity, ceil = Infinity;
      for (const [, y, z] of vs) { const h = Math.sqrt(Math.max(0, (LINING - .4) ** 2 - z * z)); lift = Math.max(lift, -h - y); ceil = Math.min(ceil, h - y); }
      if (lift > ceil) throw Error(file + ': the watch does not fit the roll');
      // The bolster fills the bracelet's loop: from the case back down to the inside of the clasp, and out to the
      // inside of the bracelet's sides.
      const lifted = vs.map(([vx, y, z, head]) => [vx, y + lift, z, head]);
      const top = Math.min(...lifted.filter(v => v[3] && Math.abs(v[2]) < 12).map(v => v[1])) - .2;
      const bottom = Math.max(...lifted.filter(v => !v[3] && Math.abs(v[2]) < 6 && v[1] < top - 30).map(v => v[1])) + .3;
      // the inside of the loop, every 5 degrees: the nearest metal in that direction, less the nap of the suede
      const yc = (top + bottom) / 2, NT = 72, near = Array(NT).fill(Infinity);
      for (const [, y, z] of lifted) { const k = Math.round(Math.atan2(y - yc, z) / (2 * Math.PI) * NT + NT) % NT, d = Math.hypot(y - yc, z); near[k] = Math.min(near[k], d); }
      const filled = near.map((v, k) => Number.isFinite(v) ? v : Math.min(...[1, 2, 3, 4, 5].flatMap(q => [near[(k + q) % NT], near[(k - q + NT) % NT]])));
      // a stuffed cushion bridges the gaps between links: the tightest of each neighbourhood, then eased
      const tight = filled.map((_, k) => Math.min(...[-1, 0, 1].map(q => filled[(k + q + NT) % NT])) - .25);
      const section = tight.map((_, k) => Math.min(tight[k] + .15, [-2, -1, 0, 1, 2].reduce((q, o) => q + tight[(k + o + NT) % NT], 0) / 5));
      if (section.some(v => !(v > 10 && v < 45))) throw Error(file + ': the cushion has no sound section ' + section.map(v => v.toFixed(1)));
      const gap = filled.map((v, k) => v - section[k]);
      // how far out the suede may come beside the watch: under the case, the clasp and the lining itself
      const near2 = new Map(), key = (u, k) => Math.round(u / 2) * 100 + (k % NT + NT) % NT;
      for (const [vx, y, z] of lifted) { const k = Math.round(Math.atan2(y - yc, z) / (2 * Math.PI) * NT + NT) % NT, q = key(vx - x, k), d = Math.hypot(y - yc, z); near2.set(q, Math.min(near2.get(q) ?? Infinity, d)); }
      const raw = (u, t) => { const f = t / (2 * Math.PI) * NT, k = Math.round(f); let r = Infinity;
        for (const du of [-2, 0, 2]) for (const dk of [-1, 0, 1]) r = Math.min(r, near2.get(key(u + du, k + dk)) ?? Infinity);
        const sy = Math.sin(t), wall = -yc * sy + Math.sqrt(Math.max(0, (LINING - .5) ** 2 - (yc * Math.cos(t)) ** 2)); return Math.min(r - .3, wall); };
      // eased: the least of each neighbourhood, then its mean, so the suede never steps and never comes closer than it may
      const NU = 95, NA = 144, W = 3, grid = Array.from({ length: NU }, (_, i) => Array.from({ length: NA }, (_, j) => Math.min(LINING, raw(i - 47, j / NA * 2 * Math.PI))));
      const pass = (g, f) => g.map((row, i) => row.map((_, j) => { const q = []; for (let a = -W; a <= W; a++) for (let b = -W; b <= W; b++) q.push(g[Math.min(NU - 1, Math.max(0, i + a))][(j + b + NA) % NA]); return f(q); }));
      const easy = pass(pass(grid, q => Math.min(...q)), q => q.reduce((a, b) => a + b, 0) / q.length);
      const room = (u, t) => { const a = Math.min(NU - 1.001, Math.max(0, u + 47)), b = ((t / (2 * Math.PI) % 1 + 1) % 1) * NA, i = Math.floor(a), j = Math.floor(b) % NA, f = a - i, g = b - Math.floor(b), k = (j + 1) % NA;
        return (easy[i][j] * (1 - g) + easy[i][k] * g) * (1 - f) + (easy[i + 1][j] * (1 - g) + easy[i + 1][k] * g) * f; };
      fit = { lift, section, yc, room, a: Math.max(...section), b: (top - bottom) / 2, gap: [Math.min(...gap), gap.reduce((q, v) => q + v, 0) / NT] };
    }
    holder.setTranslation([x, fit.lift, 0]);
  }
  watchRoot.dispose(); added.dispose();

  // The bolsters, one a watch, in a taupe suede.
  const mesh = doc.createMesh('Suede watch bolsters'), buf = doc.getRoot().listBuffers()[0];
  const parts = Array.from({ length: count }, (_, i) => bolster((i - (count - 1) / 2) * pitchOf(count), fit.section, fit.yc, fit.room, pitchOf(count) - GAP));
  const P = [], N = [], UV = [], I = []; let off = 0;
  for (const g of parts) { for (const [to, from, add] of [[P, g.P, 0], [N, g.N, 0], [UV, g.UV, 0], [I, g.I, off]]) for (const q of from) to.push(q + add); off += g.P.length / 3; }
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  mesh.addPrimitive(doc.createPrimitive().setMaterial(suede)
    .setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(UV))).setIndices(acc('SCALAR', off > 65535 ? new Uint32Array(I) : new Uint16Array(I))));
  root.addChild(doc.createNode(BOLSTERS).setMesh(mesh));
  await doc.transform(prune({ keepAttributes: true }), unpartition());

  let reach = 0; for (const [, y, z] of vertices(staged)) reach = Math.max(reach, Math.hypot(y, z));
  if (reach > LID_INNER - .5) throw Error(`${file}: a staged watch reaches ${reach.toFixed(1)} mm, the lid's lining is at ${LID_INNER}`);
  await io.write(file, doc);
  console.log(file.split('/').pop(), `${count} watch${count > 1 ? 'es' : ''}, reach ${reach.toFixed(1)} mm, cushion to bracelet ${fit.gap.map(v => v.toFixed(2)).join(' / ')} mm (least / mean)`);
}
