// Real stones (owner, 23 Dec 2026): one path parted into colours as it leaves, a dark room with cards, clean pixels, and
// the averaged picture at rest on phones too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { BoxGeometry, MeshPhysicalMaterial, Texture } from 'three';
const E = 'node_modules/ames-engine/src/engine/', read = f => readFileSync(f, 'utf8');
const require = createRequire(import.meta.url), ts = require('typescript'), gem = {};
vm.runInNewContext(ts.transpileModule(read(E + 'materials/PhysicalStudioGem.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: gem, require });
test('every diamond and every faceted colour takes the dark room; domes, pearls and opaque stones do not', () => {
  for (const id of ['stone-diamond', 'watch-stone-diamond', 'stone-blue-diamond', 'stone-ruby', 'stone-emerald', 'stone-sapphire', 'stone-aquamarine']) assert.ok(gem.isRealGem(id), id);
  for (const id of ['stone-pearl', 'stone-opal', 'stone-amber', 'stone-moonstone', 'stone-turquoise', 'stone-onyx']) assert.ok(!gem.isRealGem(id), id);
});
test('the shader traces once, parts the colours on leaving, and never blends a stone to grey or leaves a stray white pixel', () => {
  const g = new BoxGeometry(1, 1, 1); g.clearGroups(); const e = new Texture(), m = gem.createPhysicalStudioGem(g, 'stone-diamond', new MeshPhysicalMaterial(), e, e, 1);
  const s = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <envmap_physical_pars_fragment>\n#include <transmission_fragment>' }; m.onBeforeCompile(s);
  assert.equal(s.uniforms.amesReal.value, 1); assert.doesNotMatch(s.fragmentShader, /amesSettle|vec3\(\.46\)|throughput \* \.3\b/, 'nothing blends light to a flat grey');
  for (const w of ['vec3 amesLeaving(', 'if (bounce == 0) return vec3(-1.)', 'light += throughput * .02;', 'transmitted /= kept', 'amesWhiteStone']) assert.ok(s.fragmentShader.includes(w), w);
  const amber = gem.createPhysicalStudioGem(g, 'stone-amber', new MeshPhysicalMaterial(), e, e, 1), a = { ...s, uniforms: {}, fragmentShader: '' }; amber.onBeforeCompile(a); assert.equal(a.uniforms.amesReal.value, 0);
});
test('phones refine the picture at rest; try-on and new-design pictures use the same light', () => {
  assert.match(read(E + 'renderer/PhysicalStudioScene.tsx'), /<StudioBloom phone=\{phone\}\/>/); assert.ok(!/!phone &&/.test(read(E + 'renderer/PhysicalStudioScene.tsx')));
  assert.match(read(E + 'renderer/StudioBloom.tsx'), /if\(phone&&!settled\)/);
  for (const f of ['src/lib/ar/real-gems.ts', 'src/lib/ames-cad/poster.ts']) { assert.match(read(f), /'real'\)/); assert.match(read(f), /isRealGem\(id\)/); }
  const p = JSON.parse(read('package.json')).scripts; for (const k of ['predev', 'prebuild']) assert.match(p[k], /prepare-step-cuts\.mjs && node scripts\/prepare-real-diamond\.mjs/);
});
