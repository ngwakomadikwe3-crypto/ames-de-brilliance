// Satin on a watch reads as satin (Dec 2026 audit, "the back looks dark"). prepare-studio-finish gives a watch's brushed
// steel roughness .22 and caps every satin surface at .2, glossy enough that a case back, flank or plain link still
// mirrored the dark studio at some angles and read as dark glass. On a watch (it has hands) satin is now .34: soft and
// light from every angle. Rings and other pieces keep the .2 cap. Runs after prepare-studio-finish. Idempotent.
import { readFileSync, writeFileSync } from 'node:fs';

const file = 'node_modules/ames-engine/src/engine/jewelry/PhysicalStudioModel.tsx';
const steps = [
  ['/*ames brushed watch*/p.envMap=studio.metal;p.envMapIntensity=brushed ? 1.05 : 1.15;p.metalness=1;p.clearcoat=0;p.roughness=brushed ? .22 : .078;',
   '/*ames brushed watch*/p.envMap=studio.metal;p.envMapIntensity=brushed ? 1.05 : 1.15;p.metalness=1;p.clearcoat=0;p.roughness=brushed ? .34 : .078;'],
  ['/brushed|satin/i.test(p.name)?.2:p.roughness)', '/brushed|satin/i.test(p.name)?(hands.length?.34:.2):p.roughness)'],
];
let s = readFileSync(file, 'utf8'), changed = false;
for (const [from, to] of steps) {
  if (s.includes(to)) continue;
  if (!s.includes(from)) throw new Error('prepare-watch-satin: the engine no longer has the expected code');
  s = s.replace(from, to); changed = true;
}
if (changed) writeFileSync(file, s);
console.log('watch satin:', changed ? 'patched' : 'already in');
