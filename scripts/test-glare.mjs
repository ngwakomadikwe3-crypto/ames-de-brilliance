// The light above no longer whites out a face seen from above, and a coloured centre stone keeps its colour
// (Dec 2026, the owner: "the light above the jewelry makes it shine too much and also the centre stone wont change").
//   node --test scripts/test-glare.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
const engine = f => readFileSync('node_modules/ames-engine/src/engine/' + f, 'utf8');

test('a dark lens port in the overhead light; the shine values stay as they were (quality kept)', () => {
  const env = engine('renderer/createStripStudioEnvironment.ts');
  assert.ok(env.includes('0x0b0b0b, 1, m => m.position.set(0, 8.8, 0))'), 'the lens port');
  // the owner: "the jewelry lost its quality" when the first version also dimmed these; they stay at prepare-shine's
  assert.ok(env.includes('0xfffaf2, 9, m => m.position.set(0, 9, 0))'), 'softbox at full');
  assert.ok(engine('renderer/PhysicalStudioScene.tsx').includes('STUDIO_EXPOSURE = 1.12'), 'exposure 1.12');
  assert.ok(engine('jewelry/PhysicalStudioModel.tsx').includes('whiteIntensity:1.5,'), 'white metal 1.5');
  assert.match(readFileSync('scripts/prepare-real-diamond.mjs', 'utf8'), /isRealGem\(id\)\?studio\.real/, 'every diamond in the dark room of a gem photograph (23 Dec 2026)');
  assert.ok(!/amesGlare \*\//.test(engine('renderer/PhysicalStudioScene.tsx') + engine('jewelry/PhysicalStudioModel.tsx') + engine('materials/PhysicalStudioGem.ts')), 'no dimming left');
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
