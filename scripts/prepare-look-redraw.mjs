// Desktops and tablets: the studio holds a finished still and draws the piece again only when something moves. A new
// metal, stone or strap on the same model moves nothing, so the old picture stayed (owner, 22 Dec 2026: "some of the
// make it yours jewelry is not changing"). What a part is made of now counts as a change too.
import { readFile, writeFile } from 'node:fs/promises'; import { dirname, resolve } from 'node:path'; import { createRequire } from 'node:module';
const file = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '../renderer/StudioBloom.tsx'); let source = await readFile(file, 'utf8');
const from = "    const e = object.matrixWorld.elements\n", to = from + `    /* amesLook: a new material, or the same one in another colour or polish, is a change */
    const worn = (object as unknown as {material?: unknown}).material; if (worn) for (const one of Array.isArray(worn) ? worn : [worn]) {
      const m = one as {id: number; color?: {r: number; g: number; b: number}; roughness?: number}
      h = (h * 31 + m.id * 53 + (m.color ? m.color.r * 6151 + m.color.g * 3079 + m.color.b * 1543 : 0) + (m.roughness ?? 0) * 769) % 2147483647 }
`;
if (source.includes('amesLook')) console.log('look redraw: already in');
else { if (!source.includes(from)) throw Error('Engine changed: poseOf'); await writeFile(file, source.replace(from, to)); console.log('look redraw: patched'); }
