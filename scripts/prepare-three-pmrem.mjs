// three.js r184+ stores its pre-filtered environment maps (PMREM) as real cube textures: the shader helper
// textureCubeUV(envMap, dir, roughness) is gone, replaced by textureLod(envMap, dir, roughnessToMip(roughness)).
// The engine's studio gem shader still samples the room the old way, so on a newer three.js it fails to compile
// and every piece falls back to its still. This rewrites those samples for the installed three.js.
// Run after prepare-pave-colour (which anchors on the old call). Idempotent; a no-op on three.js r183 and older.
import { readFileSync, writeFileSync } from 'node:fs';

const three = readFileSync('node_modules/three/build/three.module.js', 'utf8');
const pmrem = three.includes('ENVMAP_TYPE_PMREM') && !three.includes('vec4 textureCubeUV(');
const file = 'node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts';
let source = readFileSync(file, 'utf8');
const old = /textureCubeUV\(\s*envMap\s*,\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)/g;

if (!pmrem) {
  console.log('prepare-three-pmrem: three.js still has textureCubeUV, nothing to do');
} else {
  const count = (source.match(old) ?? []).length;
  if (count) {
    source = source.replace(old, 'textureLod(envMap,$1,roughnessToMip($2))');
    writeFileSync(file, source);
  }
  if (source.includes('textureCubeUV(')) throw new Error('prepare-three-pmrem: an engine textureCubeUV call was left unconverted');
  if (!source.includes('textureLod(envMap,')) throw new Error('prepare-three-pmrem: the studio gem shader no longer samples the room as expected');
  console.log(`prepare-three-pmrem: ${count ? count + ' room sample(s) moved to textureLod' : 'already converted'}`);
}
