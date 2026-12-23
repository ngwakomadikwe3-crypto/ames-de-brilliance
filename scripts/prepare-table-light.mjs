// The stone's flat top, seen from above (the ring audit, 23 Dec 2026): it mirrored the overhead softbox straight back, so
// an emerald cut went blank white and a sapphire pale lavender exactly when a customer looks down at it. In a photograph
// the camera and the photographer stand in that light's way. The same shadow the inside of the stone already has is now
// cast on the light its surface mirrors back toward the eye; every other facet keeps its flash.
// Idempotent; runs in predev/prebuild after the other gem patches.
import { readFile, writeFile } from 'node:fs/promises';
const file = 'node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts';
let s = await readFile(file, 'utf8');
if (s.includes('amesTableShade')) console.log('table light: already in');
else {
  const from = 'totalDiffuse = (transmitted + 0.055 * amesTint) * (1.-faceF);';
  if (!s.includes(from)) throw Error('Engine changed, cannot patch the table light');
  // and a coloured stone lit from above was overexposed until its colour bleached out: bright light keeps the stone's hue
  s = s.replace(from, `float amesPeak = max(transmitted.r, max(transmitted.g, transmitted.b));
      if (amesFire < .5 && amesPeak > .001) { float amesKept = amesPeak < .3 ? amesPeak : .3 + (amesPeak - .3) / (1. + (amesPeak - .3) / 1.05); transmitted *= pow(amesKept, 1.45) * 1.12 / amesPeak; }
      ${from}
      float amesTableShade = smoothstep(.45, .92, dot(reflect(-geometryViewDir, geometryNormal), geometryViewDir));
      totalSpecular *= 1. - .86 * amesTableShade;`).replace(/ames-physical-bvh-v10-/, 'ames-physical-bvh-v13-');
  // looking down into a coloured stone, the head bent over it keeps the overhead light off: that draws the dark star
  const seat = '/* amesSeat */';
  if (!s.includes(seat)) throw Error('Engine changed, cannot patch the overhead shade');
  s = s.replace(seat, seat + ' if (amesFire < .5) head = max(head, .84 * smoothstep(.58, .94, dot(d, toEye))); /* amesOverhead */');
  await writeFile(file, s); console.log('table light: patched');
}
