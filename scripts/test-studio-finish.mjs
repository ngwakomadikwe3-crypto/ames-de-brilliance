// The finish that keeps jewellery from looking "dry", in both renderers:
//  - the live viewer (scripts/prepare-studio-finish.mjs on the engine): a high-contrast strip studio, glossier polish,
//    brushed watch metal seeing the strips, and the studio pass (glow, stone stars, averaged still) on desktops;
//  - the Cycles studio (scripts/blender/ames_photo_studio.py): real dispersion on every stone, unclamped light by
//    default, a darker room for the stones' negative fill, and compositor bloom and stars.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const engine = f => readFileSync('node_modules/ames-engine/src/engine/' + f, 'utf8');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const studio = readFileSync('scripts/blender/ames_photo_studio.py', 'utf8');

test('the live viewer carries the studio finish', () => {
  for (const k of ['predev', 'prebuild']) assert.ok(pkg.scripts[k].includes('prepare-amber-viewer.mjs && node scripts/prepare-studio-finish.mjs'), k);
  const env = engine('renderer/createStripStudioEnvironment.ts');
  assert.ok(env.includes('tent = .12,') && env.includes('gem ? 7 : 8,') && env.includes('white ? (gem ? 2.4 : 3.2) : 1,'), 'high-contrast strip studio');
  const model = engine('jewelry/PhysicalStudioModel.tsx');
  assert.ok(model.includes('METAL_STRIP_ROUGHNESS=.035') && model.includes('/*ames satin cap*/') && model.includes('/*ames brushed watch*/p.envMap=studio.metal;'), 'polish and brushed watch metal');
  assert.ok(model.includes('p.roughness=brushed ? .34 : .078;'), 'the watch satin stays light (prepare-watch-satin, 7d5aa21)');
  const scene = engine('renderer/PhysicalStudioScene.tsx');
  assert.ok(scene.includes("import { StudioBloom } from './StudioBloom'") && (scene.includes('{!phone && <StudioBloom/>}') || /\{!phone && !\(typeof window!=='undefined' && new URLSearchParams\(window\.location\.search\)\.get\('glow'\)==='0'\) \/\* amesGlowParam \*\/ && <StudioBloom\/>\}/.test(scene)), 'the studio pass, phones excepted (only ?glow=0, used by the tile capture, leaves it out)');
});

test('the Cycles studio renders stones with real fire, unclamped, with lens glare', () => {
  assert.match(studio, /Transmission Dispersion Abbe Number/);
  assert.match(studio, /def abbe\(ior, dispersion\):/);
  assert.ok(!studio.includes("ShaderNodeBsdfGlass"), 'every stone uses the dispersive surface');
  assert.match(studio, /'--clamp', type=float, default=0,/);
  assert.match(studio, /cy\.sample_clamp_indirect = a\.clamp/);
  assert.match(studio, /'--tent', type=float, default=\.25,/);
  assert.match(studio, /'--room', type=float, default=3,/);
  assert.match(studio, /'Bloom', a\.glare, 2\.0/);
  assert.match(studio, /view_transform = 'AgX'/);
  assert.match(studio, /caustics_refractive = True; cy\.caustics_reflective = True/);
  // dispersion for every coloured stone the studio knows
  const gems = [...studio.slice(studio.indexOf('GEMS = {')).matchAll(/'(stone-[a-z-]+)': \(/g)].map(m => m[1]);
  const disp = studio.slice(studio.indexOf('DISPERSION = {'), studio.indexOf('def abbe'));
  for (const g of gems) assert.ok(disp.includes(`'${g}':`), `${g} has a dispersion`);
});
