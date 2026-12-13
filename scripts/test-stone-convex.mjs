// Every faceted loose stone is one the phone tracer can take: closed and convex (engine convexGemVolume; the Ametrine's
// two colour zones together). A stone that is not is drawn as plain glass (Dec 2026 audit: the emerald, aquamarine,
// tourmaline, kunzite and ametrine step cuts, after their keels were pinched out of plane).
//   node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-stone-convex.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const require = createRequire(import.meta.url);
const ts = require('typescript'), exports = {};
vm.runInNewContext(ts.transpileModule(readFileSync('node_modules/ames-engine/src/engine/materials/convexGemVolume.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, require });
const { convexGemVolume, convexGemAssemblyVolume } = exports;
const registry = JSON.parse(readFileSync('src/lib/gemstone-registry.json', 'utf8'));
const load = file => new Promise((res, rej) => { const b = readFileSync(file); new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', g => res(g.scene), rej); });

test('every faceted loose stone is closed and convex, so the phone tracer takes it', async () => {
  const bad = [];
  for (const stone of registry.filter(s => s.form.startsWith('faceted'))) {
    const file = `public/ames-engine/${stone.id}/web/jewelry.glb`; if (!existsSync(file)) continue;
    const scene = await load(file), meshes = []; scene.traverse(m => m.isMesh && meshes.push(m));
    const volume = meshes.length > 1 ? convexGemAssemblyVolume(meshes.map(m => m.geometry)) : convexGemVolume(meshes[0].geometry);
    if (!volume) bad.push(stone.id);
  }
  assert.deepEqual(bad, [], 'not traceable: ' + bad.join(', '));
});

test('the studio traces the Ametrine in two colour zones, and only the Ametrine', () => {
  const gem = readFileSync('node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts', 'utf8');
  assert.ok(gem.includes("const amesZoneOn = id === 'stone-ametrine'"), 'prepare-ametrine.mjs not applied');
  assert.ok(gem.includes('new Vector4(0, 0, 0, 1)'), 'every other stone: a zone nothing reaches');
  assert.ok(readFileSync('package.json', 'utf8').match(/prepare-ametrine\.mjs/g)?.length === 2, 'in predev and prebuild');
});
