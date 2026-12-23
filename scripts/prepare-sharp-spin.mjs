// Jewellery quality on a computer (Dec 2026, "the jewelry has lost quality"):
// 1. A piece turning on its own drew at the screen's plain resolution (1× on most Windows screens): soft, stepped
//    edges on every claw and facet. It now draws at 1.5× while it turns, and as before 2×–3.5× once it rests. A finger
//    or mouse turning it still gets the light picture for smoothness.
// 2. A narrow browser window (900 px or less) was treated as a phone: fewer light bounces in the stones and a smaller
//    reflection map. Only touch devices (and small or slow hardware, as before) take the lighter tier now.
// 3. (23 Dec 2026, "why do the stones and jewelry keep losing quality?") The canvas library puts its own pixel ratio back
//    each time the page redraws the viewer (a piece opening, a metal chosen): a ring opened at 1.5× on a phone instead of
//    3.5×, and went soft again after every choice until it was turned. The chosen sharpness is now held.
// Idempotent: each change is made once, and an engine already changed is left alone.
import { readFile, writeFile } from 'node:fs/promises';

const engine = 'node_modules/ames-engine/src/engine/renderer/';
const patches = [
  [engine + 'AdaptiveSharpness.tsx',
    'const still = spinning ? Math.min(device, 2) :',
    'const still = spinning ? (touch ? Math.min(device, 2) : Math.min(Math.max(device, 1.5), 2)) :'],
  [engine + 'AdaptiveSharpness.tsx',
    'if (interacting) { setDpr(moving); return }\n    const settle = setTimeout(() => { setDpr(still); invalidate() }, 140)',
    'if (interacting) { held.current = moving; setDpr(moving); return }\n    const settle = setTimeout(() => { held.current = still; setDpr(still); invalidate() }, 140)'],
  [engine + 'AdaptiveSharpness.tsx',
    '  return null\n}',
    '  // the canvas resets its ratio whenever the page redraws it: put the chosen one back (amesHeldSharpness)\n  useEffect(() => { if (held.current && dpr !== held.current) { setDpr(held.current); invalidate() } }, [dpr, setDpr, invalidate])\n  return null\n}'],
  [engine + 'AdaptiveSharpness.tsx',
    'const setDpr = useThree(state => state.setDpr), invalidate',
    'const held = useRef(0), dpr = useThree(state => state.viewport.dpr)\n  const setDpr = useThree(state => state.setDpr), invalidate'],
  [engine + 'AdaptiveSharpness.tsx', "import { useEffect } from 'react'", "import { useEffect, useRef } from 'react'"],
  [engine + 'viewerQuality.ts',
    "if (runtime.coarsePointer || runtime.width <= 900 || runtime.devicePixelRatio > 1.5 || constrainedCpu) return 'MEDIUM'",
    "if (runtime.coarsePointer || (runtime.coarsePointer && runtime.width <= 900) || runtime.devicePixelRatio > 1.5 || constrainedCpu) return 'MEDIUM'"],
];
for (const [file, from, to] of patches) {
  const source = await readFile(file, 'utf8');
  if (source.includes(to) || (file.endsWith('AdaptiveSharpness.tsx') && source.includes('amesMotion'))) continue;   // already taken further by prepare-steady-quality
  if (!source.includes(from)) throw Error('Engine changed, cannot patch ' + file);
  await writeFile(file, source.replace(from, to));
}
