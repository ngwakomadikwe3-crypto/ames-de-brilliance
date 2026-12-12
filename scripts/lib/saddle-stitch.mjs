// One hand saddle stitch, as on fine leather goods (Dec 2026, from the owner's close-up of a stitched tan strap): a fat
// waxed cord, two plies twisted, that rises out of one hole, arches over the leather and dives into the next, slanted a
// little across the seam, the stitches close together. Shared by the Watch Roll's seams and its stitched AMES.
//
// Thread material: named so the engine's matte "thread" look does not apply (it keys on /thread|stitch/), so the cord
// keeps its waxed sheen from the file. Avoid "ring" in names: the engine reads it as metal.
export const CORD_MATERIAL = 'Waxed linen | saddle cord';
export const CORD_COLOUR = [0.3, 0.205, 0.11, 1];           // linear: a warm beige, like the reference's waxed thread
export const CORD_ROUGHNESS = 0.32;
/** The one stitch for every accessory seam and letter, as fine small leather goods are sewn (wallets, watch straps,
 *  watch rolls): 0.55 mm waxed linen on a 3 mm diamond iron (about 8.5 stitches an inch), the iron's angled prongs
 *  leaning each stitch. Visible stitch 2.35 mm, the hole between stitches 0.65 mm. */
export const STITCH = Object.freeze({ len: 2.5, gap: 0.42, r: 0.26, lift: 0.16, dip: 0.2, twist: 2.0, slant: 24 * Math.PI / 180 });
/** The thread for each leather: tone on tone, a shade lighter than the leather (as fine watch rolls are sewn), cream
 *  only on the tan cognac, the classic contrast (linear RGB). */
export const THREAD_FOR = { cognac: [0.42, 0.3, 0.17], black: [0.03, 0.03, 0.03], burgundy: [0.1, 0.018, 0.03],
  navy: [0.02, 0.032, 0.075], emerald: [0.014, 0.07, 0.042], cream: [0.4, 0.31, 0.2] };
export const HOLE_MATERIAL = 'Punched hole | leather shadow';

const sub = (a, b) => a.map((x, k) => x - b[k]), add = (a, b) => a.map((x, k) => x + b[k]), mul = (a, s) => a.map(x => x * s);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

/** The cord between holes a and b (points ON the leather, mm), nrm the leather's outward normal there.
 *  s: { r, lift, dip, twist } r the cord's radius, lift its crown above the skin, dip how far its ends sink into the
 *  holes, twist the plies' turns along the stitch. Appends positions, normals and indices; with `holes`, also a dark
 *  punched hole round each end where the cord goes into the leather. */
export function saddleStitch(P, N, I, a, b, nrm, s = STITCH, holes = null) {
  if (holes) for (const h of [a, b]) hole(holes, h, nrm, s.r * 1.02);
  const sides = 8, rings = 11, d = sub(b, a), base = P.length / 3;
  const centre = f => { const h = -s.dip + (s.lift + s.dip) * Math.pow(Math.sin(Math.PI * f), 0.55); return add(add(a, mul(d, f)), mul(nrm, h)); };
  for (let i = 0; i < rings; i++) {
    const f = i / (rings - 1), c = centre(f);
    const t = unit(sub(centre(Math.min(1, f + 0.02)), centre(Math.max(0, f - 0.02))));
    const w = unit(sub(nrm, mul(t, dot(nrm, t)))), u = cross(t, w);
    const body = s.r * (0.66 + 0.34 * Math.pow(Math.sin(Math.PI * f), 0.35));      // the cord pinches into each hole
    for (let j = 0; j < sides; j++) {
      const q = 2 * Math.PI * j / sides;
      const ply = 1 + 0.2 * Math.cos(2 * q - 2 * Math.PI * s.twist * f);      // two plies, twisted: the reference's rope look
      const n = add(mul(u, Math.cos(q)), mul(w, Math.sin(q)));
      P.push(...add(c, mul(n, body * ply))); N.push(...n);
    }
  }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) {
    const a0 = base + i * sides + j, a1 = base + i * sides + (j + 1) % sides;
    I.push(a0, a0 + sides, a1, a1, a0 + sides, a1 + sides);
  }
}

/** A punched hole: a small dark disc lying on the leather (a touch proud of it), under the cord's end. */
function hole(H, c, nrm, rad) {
  const ref = Math.abs(nrm[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], u = unit(cross(nrm, ref)), w = cross(nrm, u), base = H.P.length / 3, n = 10;
  H.P.push(...add(c, mul(nrm, 0.03))); H.N.push(...nrm);
  for (let j = 0; j < n; j++) { const q = 2 * Math.PI * j / n; H.P.push(...add(add(c, mul(nrm, 0.03)), add(mul(u, Math.cos(q) * rad), mul(w, Math.sin(q) * rad)))); H.N.push(...nrm); }
  for (let j = 0; j < n; j++) H.I.push(base, base + 1 + j, base + 1 + (j + 1) % n);
}

/** The holes' material: the leather's shadow, nearly black, matte, seen from both sides. */
export function holeMaterial(doc) {
  return doc.getRoot().listMaterials().find(m => m.getName() === HOLE_MATERIAL)
    ?? doc.createMaterial(HOLE_MATERIAL).setBaseColorFactor([0.035, 0.018, 0.009, 1]).setMetallicFactor(0).setRoughnessFactor(0.9).setDoubleSided(true);
}

/** Holes a and b slanted across the seam (the saddle stitch's lean) about their midpoint, in the leather's plane. */
export function slanted(a, b, nrm, slant) {
  const m = mul(add(a, b), 0.5), h = mul(sub(b, a), 0.5), side = unit(cross(nrm, h)), L = Math.hypot(...h);
  const dir = add(mul(unit(h), Math.cos(slant) * L), mul(side, Math.sin(slant) * L));
  return [sub(m, dir), add(m, dir)];
}

/** The cord material, found or made, with its waxed finish. */
export function cordMaterial(doc) {
  const root = doc.getRoot();
  return root.listMaterials().find(m => m.getName() === CORD_MATERIAL)
    ?? doc.createMaterial(CORD_MATERIAL).setBaseColorFactor(CORD_COLOUR).setMetallicFactor(0).setRoughnessFactor(CORD_ROUGHNESS);
}
