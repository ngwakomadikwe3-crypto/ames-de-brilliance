// The live view's metal sees the same set as the Boutique's photographs (scripts/blender/photo_tiles.py, studio_light):
// a pale table, a large softbox overhead, a tall light at each side and narrow dark gaps between them. The studio before
// it had a black card low in front and a near-black table, so every flat face and underside went brown or black (the
// owner, 19 Dec 2026: "hyper realistic ... something that can be bought from a store"). The earlier studio stays in the file, unused, so the steps that shape it can run again.
// Runs on every install, after the other studio steps (predev / prebuild).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const file = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '../renderer/createStripStudioEnvironment.ts');
let s = await readFile(file, 'utf8');
const START = '\n/* amesIvoryStudio', call = /return (?:photo|ivory)Studio\(gl, profile === 'photo-white'\)/;
if (s.includes(START)) s = s.slice(0, s.indexOf(START));
if (!call.test(s)) throw Error('The photo studio has changed.');
s = s.replace(call, "return ivoryStudio(gl, profile === 'photo-white')") + `
/* amesIvoryStudio (scripts/prepare-ivory-studio.mjs) */
function ivoryStudio(gl: WebGLRenderer, white = false): { texture: Texture; dispose: () => void } {
  const scene = new Scene(), disposables: { dispose: () => void }[] = []
  const geometry = new SphereGeometry(20, 288, 144), material = new MeshBasicMaterial({ vertexColors: true, side: BackSide, toneMapped: false })
  const p = geometry.getAttribute('position'), colours = new Float32Array(p.count * 3), rad = Math.PI / 180
  const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (lo: number, hi: number, x: number) => { const t = clamp((x - lo) / (hi - lo)); return t * t * (3 - 2 * t) }
  for (let i = 0; i < p.count; i++) {
    const A = -Math.atan2(p.getX(i), p.getZ(i)) / rad + 18, E = Math.asin(Math.max(-1, Math.min(1, p.getY(i) / 20))) / rad
    const box = (a0: number, e0: number, w: number, h: number, soft: number) => Math.pow(clamp((1 - Math.max(Math.abs(((A - a0 + 540) % 360 + 360) % 360 - 180) / w, Math.abs(E - e0) / h)) / soft), 1.5)
    let L = E < 0 ? .13 + .70 * ease(-62, -6, E) * (.62 + .38 * Math.cos((A + 35) * rad)) : (white ? .17 : .20) + .34 * ease(-5, 70, E)
    L *= (1 - .80 * box(-28, 12, 9, 34, .5)) * (1 - .82 * box(74, 8, 10, 40, .5)) * (1 - .8 * box(-112, 8, 13, 38, .5)) * (1 - .75 * box(160, 12, 16, 34, .5))
    L += 4.6 * box(-62, 34, 21, 30, .55) + 2.6 * box(40, 30, 16, 34, .7) + 1.7 * box(112, 24, 15, 32, .6) + 2 * box(-158, 34, 20, 24, .6) + 5 * ease(56, 80, E) * (.75 + .25 * Math.cos((A + 60) * rad))
    colours.set(E < 0 && !white ? [L * 1.03, L, L * .95] : [L, L, L], i * 3)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3)); scene.add(new Mesh(geometry, material)); disposables.push(geometry, material)
  const generator = new PMREMGenerator(gl), target: WebGLRenderTarget = generator.fromScene(scene, 0.02)
  generator.dispose(); disposables.forEach(d => d.dispose())
  return { texture: target.texture, dispose: () => target.dispose() }
}
`;
await writeFile(file, s); console.log('ivory studio: patched');

// White gold was cream and rose gold salmon in the brighter set: white gold is now the clean white of rhodium plate. A coloured stone looked out on one blank grey floor, which lay over its table as a flat
// film: it now sees the diamonds' room of bright lights and dark gaps, with its colour a little deeper.
const model = resolve(dirname(file), '../jewelry/PhysicalStudioModel.tsx'); let m = await readFile(model, 'utf8');
const swap = (from, to) => { if (m.includes(to)) return; if (!m.includes(from)) throw Error('The live model has changed: ' + from.slice(0, 60)); m = m.replace(from, to); };
const MARK = '/* amesIvoryLook */', anchor = '/** Hand polish: a real polished surface', old = m.indexOf(MARK);
if (old >= 0) m = m.slice(0, old) + m.slice(m.indexOf('\n', old) + 1);
if (!m.includes(anchor)) throw Error('The live model has changed: the photographic look.');
m = m.replace(anchor, MARK + ' Object.assign(PHOTO,{whiteIntensity:1.24,gemDistance:1.5,gemHeadShadow:.35,gemSpecular:.08,gemLight:2.5})\n' + anchor);
swap('PHOTO.metalIntensity)*(rose?1.5:1);', 'PHOTO.metalIntensity)*(rose?1.08:1);');
swap("source,id.includes('diamond')?studio.diamond:studio.environment,", "source,id.includes('diamond')||photo?studio.diamond:studio.environment,");
m = m.replaceAll('setRGB(.96,.47,.36)', 'setRGB(.95,.56,.44)');   // 18K rose: a warm pink gold, not salmon
m = m.replaceAll('setRGB(.93,.89,.81)', 'setRGB(.93,.935,.94)');   // white gold as it is sold, rhodium plated: a clean bright white, never cream
await writeFile(model, m);

// Light that runs straight through a coloured stone and out of its back meets the setting it sits in, not an open room:
// seen as a bright even floor it made a flat grey window across the table. It now falls into the shade of the setting.
const gem = resolve(dirname(file), '../materials/PhysicalStudioGem.ts'); let g = await readFile(gem, 'utf8');
const room = 'float head = smoothstep(.87, .975, dot(d, toEye)) * amesHeadShadow;', seat = room + ' if (amesFire < .5) head = max(head, .66 * smoothstep(.1, .7, -dot(d, toEye))); /* amesSeat */';
if (!g.includes('/* amesSeat */')) { if (!g.includes(room)) throw Error('The stone shader has changed.'); await writeFile(gem, g.replace(room, seat).replace("ames-physical-bvh-v9-", "ames-physical-bvh-v10-")); }
