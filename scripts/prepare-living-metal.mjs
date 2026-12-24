// Living metal, all five (the owner, 24 Dec 2026: "and kindly work on all metals"). A flat face of a band, a signet or a
// bezel was one even tone, like cut paper: the room it mirrors was treated as infinitely far away, so every point of a
// flat face saw the same spot of it. Now, for every polished and satin metal:
//   1. the room is near. Each point sees it from where it is, so light rolls across a flat face as it does in the hand;
//   2. the hand polish. A cast piece polished by hand is never quite flat: a wave of a few hundredths of a degree, a
//      millimetre or so long, fixed to the piece, bends the reflections a little. Too small to see, it fades out;
//   3. the metal's own depth. Light that reaches a dark part of gold has met gold before: its shadows go to deep amber,
//      rose gold's to copper, and the highlights stay clean. White metals gain contrast instead, having no colour.
// Runs on every install after prepare-necklace-stage (predev / prebuild). Idempotent; stops the build if the engine changed.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const engine = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '..');
async function patch(rel, swaps) {
  const file = resolve(engine, rel); let s = await readFile(file, 'utf8');
  if (s.includes('amesLiving')) { console.log(`living metal ${rel}: already in`); return; }
  for (const [a, b] of swaps) { if (s.split(a).length !== 2) throw Error(`living metal: ${rel} has changed: ` + a.slice(0, 80)); s = s.replace(a, () => b); }
  await writeFile(file, s); console.log(`living metal ${rel}: patched`);
}
const chunk = await readFile(resolve(dirname(createRequire(import.meta.url).resolve('three')), '../src/renderers/shaders/ShaderChunk/envmap_physical_pars_fragment.glsl.js'), 'utf8');
if (!/reflectVec = \w+\( reflectVec, viewMatrix \);/.test(chunk)) throw Error('living metal: three has changed how it looks up a reflection');
await patch('renderer/ContactShadow.tsx', [
  ['amesLook: { value: 14 } }', 'amesLook: { value: 14 }, amesLiving: { value: .0001 } }\n/** World units in a millimetre of the piece now shown (the hand polish is sized in millimetres). */\nexport const setMetalGrain = (unitsPerMm: number) => { uniforms.amesLiving.value = Math.max(1e-6, unitsPerMm) }'],
  ["    Object.assign(shader.uniforms, uniforms)\n", `    Object.assign(shader.uniforms, uniforms)
    if (!enamel) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\\nvarying vec3 vAmesOwn; varying vec3 vAmesAt;')
        .replace('#include <project_vertex>', '#include <project_vertex>\\nvAmesOwn = transformed * length(modelMatrix[0].xyz); vAmesAt = (modelMatrix * vec4(transformed, 1.)).xyz;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', \`#include <common>
varying vec3 vAmesOwn; varying vec3 vAmesAt; uniform float amesLiving;
float amesWh(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float amesWave(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(amesWh(i), amesWh(i + vec3(1,0,0)), f.x), mix(amesWh(i + vec3(0,1,0)), amesWh(i + vec3(1,1,0)), f.x), f.y), mix(mix(amesWh(i + vec3(0,0,1)), amesWh(i + vec3(1,0,1)), f.x), mix(amesWh(i + vec3(0,1,1)), amesWh(i + vec3(1,1,1)), f.x), f.y), f.z); }\`)
        .replace('#include <envmap_physical_pars_fragment>', ShaderChunk.envmap_physical_pars_fragment.replace(/(reflectVec = \\w+\\( reflectVec, viewMatrix \\);)/, '$1 reflectVec = normalize(reflectVec + clamp(vAmesAt, -1.6, 1.6) * vec3(.42, .36, .26));'))
        .replace('#include <clearcoat_normal_fragment_begin>', \`{ vec3 q = vAmesOwn / (amesLiving * 1.7); float seen = 1. - smoothstep(.12, .45, max(length(dFdx(q)), length(dFdy(q))));
  if (seen > 0.) { float e = .22, w = amesWave(q); vec3 g = vec3(amesWave(q + vec3(e,0,0)) - w, amesWave(q + vec3(0,e,0)) - w, amesWave(q + vec3(0,0,e)) - w) / e;
    normal = normalize(normal + (viewMatrix * vec4(g, 0.)).xyz * .011 * seen); } }
#include <clearcoat_normal_fragment_begin>\`)
    }\n`],
  ["#include <opaque_fragment>', `{ float amesOpen", "#include <opaque_fragment>', `${enamel ? '' : AMES_DEPTH}{ float amesOpen"],
  ['/** Gives a metal (or the enamel', `/** A coloured metal's shadows deepen in its own colour; a white one's simply deepen. */
const AMES_DEPTH = \`{ vec3 own = diffuseColor.rgb / max(1e-3, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))); float colour = smoothstep(.12, .5, 1. - min(own.r, min(own.g, own.b)));
  float tone = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), dim = 1. - smoothstep(.10, 1.05, tone);
  outgoingLight *= mix(vec3(1.), pow(own, vec3(.85, 1.7, 1.05)), (.2 + .8 * dim) * colour);
  outgoingLight *= mix(pow(max(tone, 1e-3) / .62, .26), pow(max(tone, 1e-3) / .70, .20), colour) ; }
\`

/** Gives a metal (or the enamel`],
  ["'-contact')", "'-contact-living')"],
  ["import { Color, DepthTexture,", "import { ShaderChunk, Color, DepthTexture,"],
]);
await patch('jewelry/PhysicalStudioModel.tsx', [
  ["import { CONTACT_LAYER, contactShade }", "import { CONTACT_LAYER, contactShade, setMetalGrain }"],
  ["    const amesStage=(globalThis", "    /* amesLiving */const amesStage=(globalThis"],
  ["  const amesShade=useRef(true)\n", "  const amesShade=useRef(true)\n  useEffect(()=>{setMetalGrain(built.scale*.001);invalidate()},[built,invalidate])\n"],
]);
