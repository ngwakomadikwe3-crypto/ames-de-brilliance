// ?dial=numbers|roman|markers|digital on a watch's address is put on by the app (src/lib/watch-dial.ts), not by the file:
// the loader's key leaves it out, as it does metal and leather, so choosing numerals never downloads the watch again.
// Idempotent; runs in predev/prebuild after prepare-gem-param.mjs.
import { readFile, writeFile } from 'node:fs/promises';
const files = ['jewelry/PhysicalStudioModel.tsx', 'renderer/PhysicalStudioScene.tsx'].map(f => 'node_modules/ames-engine/src/engine/' + f);
for (const file of files) {
  const s = await readFile(file, 'utf8');
  if (s.includes("q.delete('dial')")) { console.log('dial param: already in'); continue; }
  if (!s.includes("q.delete('leather');")) throw Error('Engine changed: no model key in ' + file);
  await writeFile(file, s.replaceAll("q.delete('leather');", "q.delete('leather');q.delete('dial');")); console.log('dial param: patched');
}
