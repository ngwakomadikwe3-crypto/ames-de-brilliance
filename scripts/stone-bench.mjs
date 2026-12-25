// The shop's diamond shader in plain JavaScript, for the six cuts the shop sells (scripts/prepare-real-diamond.mjs draws the
// same thing on the graphics card). It measures a finished stone: how much of it is truly dark, how much is blank white,
// how much is one flat grey, and whether its white leans to a colour. scripts/stone-cuts.json: each cut's facets [normal, distance].
import { readFileSync } from 'node:fs';
export const CUTS = JSON.parse(readFileSync(new URL('./stone-cuts.json', import.meta.url), 'utf8'));
/** The light a stone is drawn with; `smoke` and `flat` bring back the two faults of December 2026, to prove the test sees them. */
export const LOOK = { gain: 1.4, head: .6, headFrom: .86, spread: .02, left: .02, specular: .5, curve: .4, knee: .55, exposure: 1.12, bounces: 16, smoke: 0, flat: false };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, soft = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const LAMPS = [[9, 2.5, 7.5, -4.5, 3, 6.5], [11, -4.5, 7, 5, 3, 6], [11, 5.5, 6.5, 5, 2.5, 5.5], [8, -7, 4, -3, 2.5, 6], [8, 7.5, 3.2, -1.5, 2.5, 6], [7, -3, 2.6, 8, 2, 5], [7, 4, 1.8, 7.6, 2, 5], [10, -1.2, 8.4, 1.4, 2, 4.5], [5, -7, -1.6, 4.5, 2, 6], [5, 6.6, -1.8, -5, 2, 6]].map(([l, x, y, z, a, b]) => [l, unit([x, y, z]), a, b]);
const FRONT = unit([0, .35, 1]), TINT = [.975, .995, 1.03];
export function room(d) {
  const az = Math.atan2(d[0], d[2]), up = step(-.12, .95, d[1]); let gaps = soft(.5 + .5 * Math.sin(3 * az + .7) * Math.cos(az - .4) + .25 * Math.sin(5 * az + 2.1));
  gaps += (gaps * (.5 + .5 * Math.sin(7.5 * d[1] + 1.9 * Math.sin(2 * az) + .6)) * 1.5 - gaps) * .35;
  const turn = Math.atan2(d[0], d[1] - .35 * d[2]), sky = .004 + 1.3 * up ** 1.2 * (.15 + 1.36 * gaps) + step(.15, .95, dot(d, FRONT)) * (.12 + .66 * soft(.5 + .55 * Math.sin(3 * turn + .9) + .25 * Math.sin(5 * turn - 1.3)));
  let s = 0; for (const [l, to, a, b] of LAMPS) { const c = dot(d, to); if (c > .99) s += l * (1 - step(a, b, Math.acos(Math.min(1, c)) * 180 / Math.PI)); }
  return TINT.map(t => t * sky + s);
}
const bend = (i, n, eta) => { const c = dot(n, i), k = 1 - eta * eta * (1 - c * c); return k < 0 ? null : i.map((x, a) => eta * x - (eta * c + Math.sqrt(k)) * n[a]); };
function neutral(c, exposure) {   // Khronos PBR Neutral, as the shop's canvas has it
  c = c.map(x => x * exposure); const x = Math.min(...c), off = x < .08 ? x - 6.25 * x * x : .04; c = c.map(v => v - off); const p = Math.max(...c); if (p < .76) return c;
  const q = 1 - .0576 / (p + .24 - .76), g = 1 - 1 / (.15 * (p - q) + 1); return c.map(v => v * q / p * (1 - g) + q * g);
}
const srgb = x => { x = clamp(x, 0, 1); return x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055; };
/** One view of one cut. yaw and rise: where the eye is, in degrees; tip: how far the stone leans to face the viewer. */
export function measure(cut, { yaw = 25, rise = 42, tip = 0, size = 44, look = {} } = {}) {
  const L = { ...LOOK, ...look }, F = CUTS[cut], r = Math.PI / 180, ct = Math.cos(tip * r), st = Math.sin(tip * r), world = d => (tip ? [d[0], d[1] * ct - d[2] * st, d[1] * st + d[2] * ct] : d);
  const E = [Math.sin(yaw * r) * Math.cos(rise * r), Math.sin(rise * r), Math.cos(yaw * r) * Math.cos(rise * r)], R = unit([E[2], 0, -E[0]]), U = [E[1] * R[2] - E[2] * R[1], E[2] * R[0] - E[0] * R[2], E[0] * R[1] - E[1] * R[0]], eye = E.map(x => x * 14);
  let n = 0, dark = 0, blank = 0, sum = [0, 0, 0]; const tones = new Array(20).fill(0);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const X = ((px + .5) / size * 2 - 1) * 1.05, Y = (1 - (py + .5) / size * 2) * 1.05, d = unit(R.map((x, i) => x * X + U[i] * Y - eye[i])); let t0 = 0, t1 = 1e9, k = -1;
    for (let i = 0; i < F.length; i++) { const f = F[i], q = f[0] * d[0] + f[1] * d[1] + f[2] * d[2], s = f[3] - f[0] * eye[0] - f[1] * eye[1] - f[2] * eye[2]; if (q < 0) { if (s / q > t0) { t0 = s / q; k = i; } } else if (q > 0) t1 = Math.min(t1, s / q); }
    if (k < 0 || t0 >= t1) continue;
    const face = F[k], facing = -(face[0] * d[0] + face[1] * d[1] + face[2] * d[2]); let at = eye.map((x, i) => x + d[i] * t0), ray = bend(d, face, 1 / 2.417), power = 1; const light = [0, 0, 0];
    for (let b = 0; b < L.bounces && power > .003; b++) {
      let t = 1e9, h = -1; for (let i = 0; i < F.length; i++) { const f = F[i], q = f[0] * ray[0] + f[1] * ray[1] + f[2] * ray[2]; if (q > 1e-6) { const s = (f[3] - f[0] * at[0] - f[1] * at[1] - f[2] * at[2]) / q; if (s < t) { t = s; h = i; } } }
      if (h < 0) break; t = Math.max(0, t); at = at.map((x, i) => x + ray[i] * t); const m = [-F[h][0], -F[h][1], -F[h][2]], ci = -dot(ray, m), straight = bend(ray, m, 2.417); let mirror = 1;
      if (straight) { const c2 = Math.sqrt(Math.max(0, 1 - 2.417 ** 2 * (1 - ci * ci))), rs = (2.417 * ci - c2) / (2.417 * ci + c2), rp = (2.417 * c2 - ci) / (2.417 * c2 + ci); mirror = .5 * (rs * rs + rp * rp);
        const part = L.spread * (1 + .35 * b); for (let c = 0; c < 3; c++) { const o = unit(bend(ray, m, 2.417 + part * (c - 1)) ?? straight); let s = (L.flat ? .055 + 6 * step(.55, .75, o[1]) : room(world(o))[c]) * L.gain * (1 - step(L.headFrom, .975, dot(o, E)) * L.head); s += (.46 - s) * Math.min(L.smoke, clamp((b - 5) * .25, 0, 1)); light[c] += power * (1 - mirror) * s; } }
      power *= mirror; ray = ray.map((x, i) => x + 2 * ci * m[i]);
    }
    const F0 = .1719, f = F0 + (1 - F0) * (1 - clamp(facing, 0, 1)) ** 5, back = d.map((x, i) => x + 2 * facing * face[i]), sheen = L.flat ? [.055, .055, .055] : room(world(back)), dim = f * L.specular * (1 - .86 * step(.45, .92, -dot(back, d)));
    const c = neutral(light.map((x, i) => { let v = Math.min(12, x + power * L.left); if (L.curve) v *= Math.min(1, v / .8) ** L.curve; if (L.knee && v > L.knee) { const o = v - L.knee; v = L.knee + o / (1 + o / 2.65); } return v * (1 - f) + sheen[i] * dim; }), L.exposure).map(srgb), tone = (c[0] + c[1] + c[2]) / 3;
    n++; if (tone < .28) dark++; if (tone > .955) blank++; tones[Math.min(19, Math.floor(tone * 20))]++; c.forEach((x, i) => { sum[i] += x; });
  }
  return { dark: dark / n, blank: blank / n, grey: Math.max(...tones.slice(5, 16)) / n, cool: (sum[2] - sum[0]) / n * 255 };
}
