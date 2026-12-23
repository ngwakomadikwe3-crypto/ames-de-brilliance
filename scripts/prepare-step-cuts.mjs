// An emerald cut that looks like one (owner, 23 Dec 2026, over a photo of the yellow gold solitaire: "stop sabotaging the
// quality of the jewelry"). A step cut is a hall of mirrors: long, open steps of light and dark, a ridge down the middle,
// "windmills" at the corners. The stone was traced through sixteen reflections, each as sharp as the first, and the
// camera's own shadow was mirrored in every one: hundreds of black and white chips, like salt and pepper. In a step cut
// the first reflections now stay sharp and the later ones settle into the room's soft light, as they do to the eye.
// The stone's own facets say whether it is a step cut (they face only eight ways). Every other cut is left exactly as
// it was: their numbers here are the ones that change nothing.
// Idempotent; it stops the build if the engine's code is not what it expects.
import { readFile, writeFile } from 'node:fs/promises';
const file = 'node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts';
let s = await readFile(file, 'utf8');
if (s.includes('amesStep')) console.log('step cuts: already in');
else {
  const put = (from, to) => { if (s.split(from).length !== 2) throw Error('Engine changed, cannot patch the step cuts: ' + from.slice(0, 70)); s = s.replace(from, () => to); };
  put('export function setStudioGemQuality(', `/** A step cut (emerald, asscher, baguette): apart from table and girdle, its facets face eight ways at most. */
export function isStepCut(geometry: BufferGeometry): boolean {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.getAttribute('position'), ways = new Map<number, number>()
  const a = new Vector3(), b = new Vector3(), c = new Vector3(); let sloped = 0
  // which way the table faces: the axis along which the stone is thinnest
  geometry.boundingBox || geometry.computeBoundingBox()
  const size = geometry.boundingBox!.getSize(new Vector3()), up = size.y <= size.x && size.y <= size.z ? 1 : size.z <= size.x ? 2 : 0
  for (let i = 0; i + 2 < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a)
    const n = b.cross(c), area = n.length(); if (area < 1e-14) continue
    n.divideScalar(area); const rise = Math.abs(n.getComponent(up)); if (rise > .985 || rise < .1) continue
    const way = Math.round(Math.atan2(n.getComponent((up + 1) % 3), n.getComponent((up + 2) % 3)) / (Math.PI / 36) + 72) % 72
    ways.set(way, (ways.get(way) ?? 0) + area); sloped += area
  }
  if (g !== geometry) g.dispose()
  let real = 0; for (const share of ways.values()) if (share > sloped * .004) real++
  return sloped > 0 && real >= 4 && real <= 8
}
export function setStudioGemQuality(`);
  put('  const uniforms = {\n', '  const amesSteps = diamond && isStepCut(geometry)\n  const uniforms = {\n    amesStep: { value: amesSteps ? 1 : 0 }, amesCalm: { value: amesSteps ? .17 : 0 }, amesDeepGain: { value: amesSteps ? .45 : 1 }, amesDepth: { value: 1.7 },\n');
  put('vec3 amesEnvironment(vec3 ray) {', 'vec3 amesEnvironment(vec3 ray, float deep) {');
  put('roughnessToMip(amesSoftness)', 'roughnessToMip(min(.75, amesSoftness + amesCalm * deep))');
  put('light += throughput * amesEnvironment(ray); break;', 'light += throughput * amesEnvironment(ray, amesStep * float(bounce)); break;');
  put('*amesEnvironment(exitRay);', '*amesEnvironment(exitRay, amesStep * max(0., float(bounce) - 1.));');
  put('      uniform float amesHeadShadow;\n', '      uniform float amesHeadShadow; uniform float amesStep; uniform float amesCalm; uniform float amesDeepGain; uniform float amesDepth;\n');
  put('smoothstep(.87, .975, dot(d, toEye)) * amesHeadShadow;', 'smoothstep(mix(.87, .2, min(1., deep * .5)), .975, dot(d, toEye)) * amesHeadShadow * mix(1., .45, min(1., deep * .5));');
  put('*(1.-head)*amesRoomGain;', '*(1.-head)*amesRoomGain*mix(1., amesDeepGain, min(1., deep * .5));');
  put('        return light;\n      }\n    `)', '        // a step cut: what is still inside after the last reflection leaves as the room\'s average, not as a black chip\n        if (amesStep > .5) light += throughput * amesEnvironment(ray, 8.);\n        return light;\n      }\n    `)');
  put('      float faceF0=pow((ior-1.)/(ior+1.),2.);\n', '      if (amesStep > .5) transmitted = pow(max(transmitted, 0.) / .95, vec3(amesDepth)) * .95;   // the light and dark of the steps\n      float faceF0=pow((ior-1.)/(ior+1.),2.);\n');
  s = s.replace('ames-physical-bvh-v13-', 'ames-physical-bvh-v17-');
  await writeFile(file, s); console.log('step cuts: patched');
}
