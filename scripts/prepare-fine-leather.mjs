// Leather and suede that read at the size they are seen (the owner, 18 Dec 2026: "this looks plastic"). The old grain
// was a fraction of a millimetre, so on a phone it averaged to flat colour. Now: leather is a tumbled pebble grain
// (cells about 1.1 mm, creases darker and duller, the hide's own uneven tone), suede a brushed nap with lighter and
// darker strokes; and the soft shadow baked into a piece (COLOR_0, scripts/bake-roll-shadow.mjs) is kept.
// Tileable, drawn once, shared. Runs on every install, after prepare-ostrich-leather (predev / prebuild).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const file = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '../jewelry/jewelryGlbMaterials.ts');
let s = await readFile(file, 'utf8');
const START = '/** amesFineLeather', END = '/* /amesFineLeather */\n';
if (s.includes(START)) s = s.slice(0, s.indexOf(START)) + s.slice(s.indexOf(END) + END.length);   // re-runnable while tuning
const head = 'export function applySoftGoods(material: MeshPhysicalMaterial, name: string) {';
if (!s.includes(head)) throw Error('The soft goods have changed.');
s = s.replace(head, `/** amesFineLeather: [normal, colour, roughness] for leather or suede (scripts/prepare-fine-leather.mjs); 40 mm a tile. */
const skinMaps = new Map<string, [CanvasTexture, CanvasTexture, CanvasTexture]>()
function fineSkin(kind: 'leather' | 'suede'): [CanvasTexture, CanvasTexture, CanvasTexture] | null {
  if (typeof document === 'undefined') return null
  const had = skinMaps.get(kind); if (had) return had
  const n = 512, h = new Float32Array(n * n), tone = new Float32Array(n * n), dull = new Float32Array(n * n)
  const mod = (a: number, m: number) => ((a % m) + m) % m
  const rand = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v) }
  // value noise that repeats every (fx, fy) cells over the tile
  const noise = (u: number, v: number, fx: number, fy: number, k: number) => { const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b)
    const r = (i: number, j: number) => rand(mod(i, fx) + k * 17, mod(j, fy) + k * 31)
    return (r(xi, yi) * (1 - p) + r(xi + 1, yi) * p) * (1 - q) + (r(xi, yi + 1) * (1 - p) + r(xi + 1, yi + 1) * p) * q }
  const cells = 36
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = x / n, v = y / n, hide = noise(u, v, 3, 3, 1) * .6 + noise(u, v, 8, 8, 2) * .4
    if (kind === 'leather') {
      const gx = u * cells + (noise(u, v, 9, 9, 3) - .5) * .9, gy = v * cells + (noise(u, v, 9, 9, 4) - .5) * .9, cx = Math.floor(gx), cy = Math.floor(gy)
      let f1 = 9, f2 = 9, id = 0
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const ix = mod(cx + a, cells), iy = mod(cy + b, cells), d = Math.hypot(cx + a + .15 + rand(ix, iy) * .7 - gx, cy + b + .15 + rand(ix + 41, iy + 17) * .7 - gy)
        if (d < f1) { f2 = f1; f1 = d; id = rand(ix + 5, iy + 9) } else if (d < f2) f2 = d
      }
      const t = Math.min(1, (f2 - f1) / .26), pebble = t * t * (3 - 2 * t), fine = noise(u, v, 128, 128, 5)
      h[i] = pebble * (.75 + .25 * (1 - f1)) + fine * .10
      tone[i] = (.80 + .16 * pebble) * (.90 + .10 * id) * (.86 + .22 * hide)
      dull[i] = .95 - .28 * pebble + .10 * fine
    } else {
      const nap = noise(u, v, 60, 170, 6) * .5 + noise(u, v, 128, 256, 7) * .5, stroke = noise(u, v, 4, 3, 8) * .6 + noise(u, v, 9, 7, 9) * .4
      h[i] = nap * .55; tone[i] = .78 + .12 * nap + .10 * Math.min(1, Math.max(0, (stroke - .25) * 1.8)) ; dull[i] = 1
    }
  }
  const mk = (fill: (d: Uint8ClampedArray) => void, srgb = false) => { const c = document.createElement('canvas'); c.width = c.height = n; const ctx = c.getContext('2d')!
    const img = ctx.createImageData(n, n); fill(img.data); ctx.putImageData(img, 0, 0)
    const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.setScalar(256 / 40); t.anisotropy = 8; if (srgb) t.colorSpace = SRGBColorSpace; return t }
  const k = kind === 'leather' ? 1.9 : 1.1
  const normal = mk(d => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * k, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * k, l = Math.hypot(dx, dy, 1), o = (y * n + x) * 4
    d[o] = (-dx / l * .5 + .5) * 255; d[o + 1] = (dy / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; d[o + 3] = 255 } })
  const colour = mk(d => { for (let i = 0; i < n * n; i++) { const v = Math.pow(Math.min(1, tone[i]), 1 / 2.2) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255 } }, true)
  const rough = mk(d => { for (let i = 0; i < n * n; i++) { d[i * 4] = 255; d[i * 4 + 1] = Math.min(1, dull[i]) * 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255 } })
  const maps: [CanvasTexture, CanvasTexture, CanvasTexture] = [normal, colour, rough]; skinMaps.set(kind, maps); return maps
}
/* /amesFineLeather */
${head}`);
const swap = (re, to, what) => { if (!re.test(s)) throw Error(what + ' has changed.'); s = s.replace(re, to); };
swap(/(\} else if \(\/leather\/i\.test\(name\)\) \{\n)[\s\S]*?(\n  \} else if \(\/suede)/, `$1    material.roughness = .62; material.metalness = 0; material.clearcoat = .22; material.clearcoatRoughness = .42
    material.sheen = .12; material.sheenRoughness = .5; material.sheenColor = material.color.clone().lerp(new Color(1, .9, .8), .25)
    material.specularIntensity = .75; material.envMapIntensity = .62
    const g = fineSkin('leather'); if (g) { material.normalMap = g[0]; material.normalScale = new Vector2(.85, .85); material.map = g[1]; material.roughnessMap = g[2]; material.clearcoatNormalMap = g[0]; material.clearcoatNormalScale = new Vector2(.45, .45) }$2`, 'Leather');
swap(/(\} else if \(\/suede\|[^\n]*\n)[\s\S]*?(\n  \} else if \(\/thread)/, `$1    material.roughness = 1; material.metalness = 0; material.clearcoat = 0
    material.sheen = .55; material.sheenRoughness = .7; material.sheenColor = material.color.clone().lerp(new Color(1, 1, 1), .25)
    material.specularIntensity = .12; material.envMapIntensity = .38
    const g = fineSkin('suede'); if (g) { material.normalMap = g[0]; material.normalScale = new Vector2(.7, .7); material.map = g[1] }$2`, 'Suede');
if (!s.includes('vertexColors: std.vertexColors')) swap(/map: std\.map, side: std\.side \}\)/, 'map: std.map, side: std.side, vertexColors: std.vertexColors })', 'The soft-goods clone');
await writeFile(file, s); console.log('fine leather and suede: patched');
