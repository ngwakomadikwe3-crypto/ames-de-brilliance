// The light above no longer whites out a face seen from above, and a coloured centre stone keeps its colour
// (Dec 2026, the owner: "the light above the jewelry makes it shine too much and also the centre stone wont change").
//   node --test scripts/test-glare.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
const engine = f => readFileSync('node_modules/ames-engine/src/engine/' + f, 'utf8');

test('the overhead softbox is softer and has a dark lens port', () => {
  const env = engine('renderer/createStripStudioEnvironment.ts');
  assert.ok(env.includes('0xfffaf2, 6, m => m.position.set(0, 9, 0))'), 'softbox 9 -> 6');
  assert.ok(env.includes('0x0b0b0b, 1, m => m.position.set(0, 8.8, 0))'), 'the lens port');
  assert.ok(engine('renderer/PhysicalStudioScene.tsx').includes('STUDIO_EXPOSURE = 1.04'), 'exposure 1.12 -> 1.04');
  assert.ok(engine('jewelry/PhysicalStudioModel.tsx').includes('whiteIntensity:1.3,'), 'white metal 1.5 -> 1.3');
});

test('only a colourless diamond gets the brighter room, so a coloured diamond keeps its colour', () => {
  assert.ok(engine('materials/PhysicalStudioGem.ts').includes("id === 'stone-diamond' ? amesDiamondLight : /diamond/.test(id) ? Math.min(amesDiamondLight, 1.15) : 1"));
});

test('the glare patch runs after the shine patch, in predev and prebuild', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  for (const k of ['predev', 'prebuild']) assert.ok(/prepare-shine\.mjs && node scripts\/prepare-glare\.mjs/.test(pkg[k]), k);
});

test('the Solitaire Pendant has a Centre stone choice that reaches its stone', () => {
  const src = readFileSync('src/lib/custom-designs.ts', 'utf8');
  assert.match(src.split("code: 'N2'")[1].split("code: 'E1'")[0], /STONES, CENTRE_STONE\]/);
  const b = readFileSync('public/atelier/designs/N2/N2-solitaire-pendant.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const stone = j.nodes.find(n => n.name === 'Solitaire diamond');
  assert.equal(stone.extras.ames_band_gem, true, 'the engine colours band gems with ?gem=…&gems=accent');
});
