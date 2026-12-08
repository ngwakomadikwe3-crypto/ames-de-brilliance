// The studio finish that keeps live jewellery from looking "dry": the same principles as the Cycles studio
// (scripts/blender/ames_photo_studio.py), translated to the web viewer.
//  1. High-contrast studio, negative fill: the room polished metal reflects is darker (tent .3 -> .12) and its
//     strip lights and white cards brighter, so metal shows crisp light and dark bands instead of an even grey.
//  2. Polish: polished metal may be glossier (roughness floor .06 -> .035); a satin finish is capped at .2 (a
//     .36 satin read as chalk). Watch bracelets in brushed metal see the strip studio too, at a satin .22, not the
//     soft HDR room at .24, which turned them to grey clay.
//  3. Glare and the finished still: the engine's studio pass (StudioBloom) is mounted again on desktops and tablets:
//     a soft glow on the brightest highlights, four-point stars only where white light leaves a stone, and the
//     averaged still once a piece is at rest. Phones keep direct rendering, as engine 0.1.33 chose for them.
// Idempotent: each step checks for its own marker. Run after prepare-amber-viewer (any order among the studio steps).
import { readFileSync, writeFileSync } from 'node:fs';

const root = 'node_modules/ames-engine/src/engine/';
const edit = (file, steps) => {
  let s = readFileSync(root + file, 'utf8'), changed = false;
  for (const [marker, from, to] of steps) {
    if (s.includes(marker)) continue;
    if (!s.includes(from)) throw new Error(`prepare-studio-finish: ${file} no longer has the expected code for "${marker}"`);
    s = s.replace(from, to); changed = true;
  }
  if (changed) writeFileSync(root + file, s);
  return changed;
};

const a = edit('renderer/createStripStudioEnvironment.ts', [
  ['tent = .12,', 'export function createStripStudioEnvironment(gl: WebGLRenderer, tent = .3,', 'export function createStripStudioEnvironment(gl: WebGLRenderer, tent = .12,'],
  ['gem ? 7 : 8,', 'add(new PlaneGeometry(7, 7), 0xffffff, gem ? 7 : 4.5,', 'add(new PlaneGeometry(7, 7), 0xffffff, gem ? 7 : 8,'],
  ['gem ? 5 : 10, m => m.position.set(-8, 1, 3))', '0xffffff, gem ? 5 : 6, m => m.position.set(-8, 1, 3))', '0xffffff, gem ? 5 : 10, m => m.position.set(-8, 1, 3))'],
  ['gem ? 5 : 9, m => m.position.set(8, 1, 2))', 'gem ? 5 : 5.5, m => m.position.set(8, 1, 2))', 'gem ? 5 : 9, m => m.position.set(8, 1, 2))'],
  ['white ? (gem ? 2.4 : 3.2) : 1,', 'white ? (gem ? 2.4 : 1.6) : 1,', 'white ? (gem ? 2.4 : 3.2) : 1,'],
]);

const b = edit('jewelry/PhysicalStudioModel.tsx', [
  ['METAL_STRIP_ROUGHNESS=.035', 'METAL_STRIP_ROUGHNESS=.06', 'METAL_STRIP_ROUGHNESS=.035'],
  ['/*ames satin cap*/',
    'p.roughness=Math.max(p.roughness,hands.length ? .22 : METAL_STRIP_ROUGHNESS);',
    'p.roughness=Math.max(/*ames satin cap*/Math.min(p.roughness,/brushed|satin/i.test(p.name)?.2:p.roughness),hands.length ? .22 : METAL_STRIP_ROUGHNESS);'],
  ['/*ames brushed watch*/',
    'p.envMap=brushed?studio.environment:studio.metal;p.envMapIntensity=brushed ? .92 : 1.15;p.metalness=1;p.clearcoat=0;p.roughness=brushed ? .24 : .078;',
    '/*ames brushed watch*/p.envMap=studio.metal;p.envMapIntensity=brushed ? 1.05 : 1.15;p.metalness=1;p.clearcoat=0;p.roughness=brushed ? .22 : .078;'],
]);

const c = edit('renderer/PhysicalStudioScene.tsx', [
  ["import { StudioBloom } from './StudioBloom'", "import { usePhysicalStudio } from './usePhysicalStudio'", "import { usePhysicalStudio } from './usePhysicalStudio'\nimport { StudioBloom } from './StudioBloom'"],
  ['<StudioBloom/>}',   // also matches the ?glow=0 form prepare-glow-param leaves after it
    '    {/* Render each frame directly. Temporal accumulation and star overlays are disabled while moving jewellery. */}',
    '    {/* Desktops and tablets: the studio pass (glow, stone stars, the averaged still at rest). Phones render directly. */}\n    {!phone && <StudioBloom/>}'],
]);

console.log(`prepare-studio-finish: ${[a && 'studio contrast', b && 'metal polish', c && 'studio pass'].filter(Boolean).join(', ') || 'already applied'}`);
