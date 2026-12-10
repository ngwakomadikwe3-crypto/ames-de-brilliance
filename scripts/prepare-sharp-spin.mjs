// Jewellery quality on a computer (Dec 2026, "the jewelry has lost quality"):
// 1. A piece turning on its own drew at the screen's plain resolution (1× on most Windows screens): soft, stepped
//    edges on every claw and facet. It now draws at 1.5× while it turns, and as before 2×–3.5× once it rests. A finger
//    or mouse turning it still gets the light picture for smoothness.
// 2. A narrow browser window (900 px or less) was treated as a phone: fewer light bounces in the stones and a smaller
//    reflection map. Only touch devices (and small or slow hardware, as before) take the lighter tier now.
// Idempotent: each change is made once, and an engine already changed is left alone.
import { readFile, writeFile } from 'node:fs/promises';

const engine = 'node_modules/ames-engine/src/engine/renderer/';
const patches = [
  [engine + 'AdaptiveSharpness.tsx',
    'const still = spinning ? Math.min(device, 2) :',
    'const still = spinning ? (touch ? Math.min(device, 2) : Math.min(Math.max(device, 1.5), 2)) :'],
  [engine + 'viewerQuality.ts',
    "if (runtime.coarsePointer || runtime.width <= 900 || runtime.devicePixelRatio > 1.5 || constrainedCpu) return 'MEDIUM'",
    "if (runtime.coarsePointer || (runtime.coarsePointer && runtime.width <= 900) || runtime.devicePixelRatio > 1.5 || constrainedCpu) return 'MEDIUM'"],
];
for (const [file, from, to] of patches) {
  const source = await readFile(file, 'utf8');
  if (source.includes(to)) continue;
  if (!source.includes(from)) throw Error('Engine changed, cannot patch ' + file);
  await writeFile(file, source.replace(from, to));
}
