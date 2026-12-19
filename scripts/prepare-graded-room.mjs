// The photographic studio's walls carry graded light (the owner, 18 Dec 2026: hyper-realistic, never "gamish"). The room
// behind the cards was one even grey, so a flat polished face (a signet's table, the side of a plain band) reflected a
// single flat tone, as in a game. A real set never does: scrims, fall-off and bounce shade every wall. The same average
// light as before, drawn from soft shade to soft light across the dome. Cards, softbox and table are unchanged.
// And the horizon: ten small cards, evenly spaced, drew a row of little bright windows on every band, the mark of a game
// engine's chrome (the owner, 19 Dec 2026: "this shiny fake silver"). In their place five broad scrims of different
// widths and strengths, unevenly placed, so a highlight runs long and fades, and white metal sits brighter between them.
// Runs on every install, after prepare-white-metal-depth, prepare-shine and prepare-glare (predev / prebuild).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const file = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '../renderer/createStripStudioEnvironment.ts');
let s = await readFile(file, 'utf8');
const START = '  /* amesGradedRoom', END = '  /* /amesGradedRoom */\n', room = "BackSide)\n  add(new PlaneGeometry(30, 30), 0xffffff, white ? .08 : .02,";
if (s.includes(START)) s = s.slice(0, s.indexOf(START)) + s.slice(s.indexOf(END) + END.length);
if (s.split(room).length !== 2) throw Error('The photo studio room has changed.');
s = s.replace(room, `BackSide)
${START} (scripts/prepare-graded-room.mjs) */
  {
    const dome = scene.children[0] as Mesh, geometry = dome.geometry, material = dome.material as MeshBasicMaterial
    const p = geometry.getAttribute('position'), colours = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const az = Math.atan2(p.getZ(i), p.getX(i)), el = Math.asin(Math.max(-1, Math.min(1, p.getY(i) / 20)))
      const tone = Math.max(.12, 1.12 + .8 * Math.sin(3 * az + 1.1) * Math.cos(el) + .55 * Math.sin(5 * el + 2 * az + .4))
      colours.set([tone, tone, tone * .99], i * 3)
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colours, 3)); material.vertexColors = true
  }
${END}${room.slice('BackSide)\n'.length)}`);
s = s.replace("white ? .17 /* amesWhiteDepth amesShine */ : .045, m => m.position.set(0, 0, 0), BackSide)", "white ? .17 /* amesWhiteDepth amesShine */ : .045, m => m.position.set(0, 0, 0), BackSide)");
if (!/import \{[^}]*Float32BufferAttribute/.test(s)) s = s.replace('import { DataTexture,', 'import { Float32BufferAttribute, DataTexture,');
s = s.replace(/(function photoStudio[\s\S]*?)new SphereGeometry\(20, 32, 16\)/, '$1new SphereGeometry(20, 96, 48)');
const H1 = '  // around the horizon:', H2 = "  add(new PlaneGeometry(12, 2.6), 0x000000, 1, m => m.position.set(0, -4, 8))", a = s.indexOf(H1, s.indexOf('function photoStudio')), b = s.indexOf(H2, a);
if (a < 0 || b < 0) throw Error('The horizon cards have changed.');
s = s.slice(0, a) + `  // around the horizon: amesBroadScrims [angle, width, height, centre height, strength], see scripts/prepare-graded-room.mjs
  for (const [deg, w, h, y, k] of [[38, 8.5, 7, 1.2, 1.15], [112, 5.5, 8, .4, .75], [171, 9, 6, 1.6, 1], [243, 6, 7.5, .2, .65], [305, 7.5, 6.5, 1, 1.1]]) {
    const a = deg / 180 * Math.PI, geometry = new PlaneGeometry(w, h)
    const material = new MeshBasicMaterial({ color: new Color(white ? 0xfffaf3 : 0xffffff).multiplyScalar(white ? k * .95 : k * 1.15), toneMapped: false, map: soft, transparent: true, blending: 2 })   // light added to the wall behind it
    const scrim = new Mesh(geometry, material); scrim.position.set(Math.cos(a) * 9.5, y, Math.sin(a) * 9.5); scrim.lookAt(0, 0, 0); scene.add(scrim); disposables.push(geometry, material)
  }
` + s.slice(b);
s = s.replace(/white \? \.17 (\/\* amesWhiteDepth amesShine \*\/)/, 'white ? .30 $1');
// gold and rose gold: their room was near black, so their shade went brown; and both side strips a softer, longer light
s = s.replace(/(amesWhiteDepth amesShine \*\/ : )(?:\.045|\.17)/, '$1.27');
s = s.replace(/(new PlaneGeometry\(3\.4, 13\), 0xffffff, )11,/, '$14.2,').replace(/(new PlaneGeometry\(3\.4, 13\), 0xfff6ea, )10,/, '$13.8,');
// yellow gold a touch less orange, so its shade stays gold and never turns bronze
const model = resolve(dirname(file), '../jewelry/PhysicalStudioModel.tsx'); let m = await readFile(model, 'utf8');
if (!/p\.color\.setRGB\(1,\.(59|68),\.(19|27)\)/.test(m)) throw Error('The gold has changed.');
m = m.replaceAll('p.color.setRGB(1,.59,.19)', 'p.color.setRGB(1,.68,.27)').replace('gold:[.98,.62,.2]', 'gold:[.98,.69,.28]'); await writeFile(model, m);
await writeFile(file, s); console.log('graded room: patched');
