// One quality, moving or still (owner, 23 Dec 2026: "i dont know why you keep on changing the quality of the jewelry").
// The viewer used to change a piece the moment it was touched: on a phone the picture fell from 3.5x to 1.25x, and every
// stone lost half its inner reflections and two thirds of its fire, then all of it snapped back on letting go. Now:
//   - the stones' light is the same in the hand as at rest: the same reflections, the same colours of fire;
//   - a turning piece is drawn at 2x (1.5x at least on a plain computer screen), as one turning on its own already was;
//   - only a device that is measured to stutter gives something up, and only while the piece moves: sharpness first, in
//     two steps, and the fire last. At rest it is always the full picture.
// Idempotent, and it stops the build if the engine's code is not what it expects.
import { readFile, writeFile } from 'node:fs/promises';
const engine = 'node_modules/ames-engine/src/engine/';
const patches = [
  [engine + 'materials/PhysicalStudioGem.ts',
    '    ? { heroTraces: 1, smallTraces: 1, heroBounces: 8, smallBounces: 6 }',
    '    ? { heroTraces: amesMotion.step > 2 ? 1 : 3, smallTraces: phone || amesMotion.step > 2 ? 1 : 3, heroBounces: 16, smallBounces: 12 }'],
  [engine + 'materials/PhysicalStudioGem.ts',
    'export function getGemBudget(',
    '/** How much this device has had to give up while a piece moves (0 = nothing), measured by AdaptiveSharpness. */\nexport const amesMotion = { step: 0 }\nexport function getGemBudget('],
  [engine + 'renderer/AdaptiveSharpness.tsx',
    "import { useThree } from '@react-three/fiber'",
    "import { useFrame, useThree } from '@react-three/fiber'\nimport { amesMotion } from '../materials/PhysicalStudioGem'"],
  [engine + 'renderer/AdaptiveSharpness.tsx',
    'const still = spinning ? (touch ? Math.min(device, 2) : Math.min(Math.max(device, 1.5), 2)) :',
    'const still = spinning ? Math.min(touch ? Math.min(device, 2) : Math.min(Math.max(device, 1.5), 2), [2, 1.5, 1.25, 1.25][amesMotion.step]) :'],
  [engine + 'renderer/AdaptiveSharpness.tsx',
    'moving = Math.min(Math.min(device, 2), touch ? 1.25 : 1.5)',
    'moving = Math.min(touch ? Math.min(device, 2) : Math.min(Math.max(device, 1.5), 2), [2, 1.5, 1.25, 1.25][amesMotion.step])'],
  [engine + 'renderer/AdaptiveSharpness.tsx',
    '  // the canvas resets its ratio whenever',
    `  // measured only while the piece moves, and not in its first seconds (it is still being prepared): twenty slow frames in
  // a row (under about 26 a second) give up one step; ten steady seconds give it back, once
  const pace = useRef({ slow: 0, good: 0, from: 0, returned: false })
  useFrame((_, delta) => {
    const p = pace.current, now = performance.now()
    p.from ||= now
    if (!(interacting || spinning) || delta > .25 || now - p.from < 4000) { p.slow = 0; return }
    if (delta < 1 / 26) {
      p.slow = 0
      if (amesMotion.step && !p.returned && delta < 1 / 50 && ++p.good > 500) { p.good = 0; p.returned = true; amesMotion.step-- }
      return
    }
    p.good = 0
    if (++p.slow < 20 || amesMotion.step > 2) return
    p.slow = 0; amesMotion.step++
    const next = Math.min(held.current, [2, 1.5, 1.25, 1.25][amesMotion.step])
    if (next !== held.current) { held.current = next; setDpr(next) }
  })
  // the canvas resets its ratio whenever`],
];
for (const [file, from, to] of patches) {
  const source = await readFile(file, 'utf8');
  if (source.includes(to)) continue;
  if (!source.includes(from)) throw Error('Engine changed, cannot patch ' + file + ': ' + from.slice(0, 60));
  await writeFile(file, source.replace(from, to));
}
