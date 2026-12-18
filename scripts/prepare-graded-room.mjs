// The photographic studio's walls carry graded light (the owner, 18 Dec 2026: hyper-realistic, never "gamish"). The room
// behind the cards was one even grey, so a flat polished face (a signet's table, the side of a plain band) reflected a
// single flat tone, as in a game. A real set never does: scrims, fall-off and bounce shade every wall. The same average
// light as before, drawn from soft shade to soft light across the dome. Cards, softbox and table are unchanged.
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
await writeFile(file, s); console.log('graded room: patched');
