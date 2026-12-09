// Ostrich leather for the soft goods (the AMES watch roll): a material named "ostrich" gets the skin's quill pattern,
// raised domed follicles about 4 mm apart, irregular (some missing, each a little off its grid), each with a slightly
// darker crown, over the fine leather grain between them. The pattern is a normal map plus a matching colour map, both
// tileable, 24 mm a tile (UV 1 = 256 mm, as AMES pieces write it). Runs on every install (predev/prebuild).
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/jewelryGlbMaterials.ts');
let s=await readFile(file,'utf8');
if(s.includes('amesOstrich'))console.log('ostrich leather: already in');
else{
  const a="export function applySoftGoods(material: MeshPhysicalMaterial, name: string) {\n  if (/leather/i.test(name)) {";
  if(!s.includes(a))throw Error('The soft goods have changed.');
  s=s.replace(a,`/** amesOstrich: the quill pattern of ostrich leather (scripts/prepare-ostrich-leather.mjs): [normal map, colour map]. */
let ostrichMaps: [CanvasTexture, CanvasTexture] | null = null
function ostrichSkin(): [CanvasTexture, CanvasTexture] | null {
  if (typeof document === 'undefined') return null
  if (ostrichMaps) return ostrichMaps
  const n = 384, cells = 6, cs = n / cells, h = new Float32Array(n * n), shade = new Float32Array(n * n).fill(1)
  const rand = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v) }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = rand(x % n, y % n) * .05 + rand((x >> 2) % 97, (y >> 2) % 89) * .08
  for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) {
    if (rand(cx + 11, cy + 7) < .18) continue                                   // a missing quill, as on the skin
    const ox = (cx + .5 + (rand(cx, cy) - .5) * .5) * cs, oy = (cy + .5 + (rand(cy + 3, cx + 5) - .5) * .5) * cs
    const r = cs * (.2 + rand(cx + 2, cy + 9) * .08)
    for (let dy = -cs; dy <= cs; dy++) for (let dx = -cs; dx <= cs; dx++) {
      const d = Math.hypot(dx, dy) / r; if (d > 1.6) continue
      const x = ((Math.round(ox + dx)) % n + n) % n, y = ((Math.round(oy + dy)) % n + n) % n, i = y * n + x
      if (d < 1) { h[i] += Math.sqrt(1 - d * d) * .9; shade[i] = Math.min(shade[i], .74 + .26 * d * d) }   // the domed quill, a darker crown
      else h[i] -= (1.6 - d) * .12                                             // the skin dips a little round it
    }
  }
  const mk = (fill: (img: ImageData) => void) => { const c = document.createElement('canvas'); c.width = c.height = n; const ctx = c.getContext('2d')!
    const img = ctx.createImageData(n, n); fill(img); ctx.putImageData(img, 0, 0)
    const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.setScalar(256 / 24); t.anisotropy = 4; return t }
  const normal = mk(img => { const k = 3.2
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * k, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * k
      const l = Math.hypot(dx, dy, 1), o = (y * n + x) * 4                     // raised quills (canvas rows run down: +dy)
      img.data[o] = (-dx / l * .5 + .5) * 255; img.data[o + 1] = (dy / l * .5 + .5) * 255; img.data[o + 2] = (1 / l * .5 + .5) * 255; img.data[o + 3] = 255 } })
  const colour = mk(img => { for (let i = 0; i < n * n; i++) { const v = shade[i] * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255 } })
  colour.colorSpace = SRGBColorSpace
  ostrichMaps = [normal, colour]; return ostrichMaps
}
export function applySoftGoods(material: MeshPhysicalMaterial, name: string) {
  if (/ostrich/i.test(name)) {
    material.roughness = .5; material.metalness = 0; material.clearcoat = .18; material.clearcoatRoughness = .45
    material.sheen = .3; material.sheenRoughness = .55; material.sheenColor = material.color.clone().lerp(new Color(1, .9, .8), .3)
    material.specularIntensity = .5; material.envMapIntensity = .6
    const o = ostrichSkin(); if (o) { material.normalMap = o[0]; material.normalScale = new Vector2(1.1, 1.1); material.map = o[1] }
  } else if (/leather/i.test(name)) {`);
  if(!/SRGBColorSpace/.test(s.split('\n').slice(0,20).join('\n'))){
    s=s.replace(/import \{([^}]*)\} from 'three'/, (m,g)=>`import {${g}, SRGBColorSpace } from 'three'`);
  }
  await writeFile(file,s);console.log('ostrich leather: patched');
}
