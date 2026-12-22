// Every stone of every design is traced as a cut stone in the collection case. On 22 Dec 2026 nearly every necklace,
// bracelet, watch and earring stone had been drawn as a grey mirror: the shape test was too exact for compressed models.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, IcosahedronGeometry } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { facetVolume } from '../src/lib/diamond-sparkle.ts'; import { CUSTOM_DESIGNS } from '../src/lib/custom-designs.ts';
globalThis.self ??= globalThis; globalThis.ProgressEvent ??= class {};

test('every stone in the catalogue is a facet volume, none a grey mirror', async () => {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); let stones = 0; const refused = [];
  for (const d of CUSTOM_DESIGNS) {
    const f = 'public' + d.glb.split('?')[0]; if (!existsSync(f)) continue;
    const b = readFileSync(f), g = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
    g.scene.traverse(o => { if (!o.isMesh) return; const id = o.userData.ames_gemstone_id ?? o.parent?.userData.ames_gemstone_id;
      if (!(o.material.transmission > 0 || id)) return; stones++; const v = facetVolume(o.geometry); if (!v) refused.push(d.code + ' ' + o.name); else assert.ok(v.planes.length <= 96); });
  }
  assert.ok(stones > 300, `${stones} stones seen`); assert.deepEqual(refused, []);
});

test('a shape that is not one convex stone is still refused', () => {
  const a = new IcosahedronGeometry(1, 0).attributes.position.array, two = new Float32Array(a.length * 2);
  two.set(a); for (let i = 0; i < a.length; i++) two[a.length + i] = a[i] + (i % 3 === 0 ? 5 : 0);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(two, 3));
  assert.ok(facetVolume(new IcosahedronGeometry(1, 0))); assert.equal(facetVolume(g), null);
});
