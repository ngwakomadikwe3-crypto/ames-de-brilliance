// Real diamonds (the owner, 23 Dec 2026: "why are all the stones poor quality? make them hyper realistic").
// Three things made them look like white sugar, and each is put right here:
//   1. the light. The stones looked out on a room bright all round, so no facet could go dark and half the stone burned
//      to white. A diamond is photographed against the dark, with a few bright cards: its beauty is black beside white.
//      Every diamond now has that room (profile 'real'), tuned on the shop's own six cuts to about a third bright, a
//      sixth black and the rest between.
//   2. the fire. Red, green and blue each took their own path through the stone, landed on different facets and scattered
//      as coloured dust. Light travels the stone once and parts into its colours where it leaves, as it really does: whole
//      facets flash warm or blue. How much light leaves at each face is now exact (Fresnel), not an estimate.
//   3. the grain. The three passes this saves are spent looking three times within every pixel, so fine facets are clean
//      while a piece turns; and at rest a phone now averages its picture as a computer always has (it used to skip that).
// Once and for all (the owner, 25 Dec 2026: "fix it once and for all and lock in the good quality stones"). The look above
// still had two faults: light deep in a stone was blended to a flat mid grey (the smoke), and the cards were so strong that
// whole facets clipped to blank white. Chosen on a bench that traces the shop's six cuts with this same arithmetic, beside
// an exact trace (scripts/stone-bench.mjs): the room is now a graded sky over black, with small lamps for the flashes; nothing is
// blended to grey; the viewer's own shadow draws the black arrows; and bright light rolls off, so white keeps its shading.
// scripts/test-stone-look.mjs measures the finished stones, and scripts/jewellery-lock.json seals every file behind them.
// Runs on every install after prepare-step-cuts (predev / prebuild). Idempotent; stops the build if the engine changed.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const engine = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '..');
async function patch(rel, swaps) {
  const file = resolve(engine, rel); let s = await readFile(file, 'utf8');
  if (s.includes('amesReal')) { console.log(`real diamond ${rel}: already in`); return; }
  for (const [a, b] of swaps) { if (s.split(a).length !== 2) throw Error(`real diamond: ${rel} has changed: ` + a.slice(0, 80)); s = s.replace(a, () => b); }
  await writeFile(file, s); console.log(`real diamond ${rel}: patched`);
}
await patch('renderer/createStripStudioEnvironment.ts', [
  ['Scene, SphereGeometry } from', 'Scene, ShaderMaterial, SphereGeometry } from'],
  ["profile: 'metal' | 'gem' | 'photo' | 'photo-white' = 'metal'", "profile: 'metal' | 'gem' | 'photo' | 'photo-white' | 'real' = 'metal'"],
  ["  const gem = profile === 'gem'\n", "  if (profile === 'real') return amesRealRoom(gl)\n  const gem = profile === 'gem'\n"],
  ["\n/** A diffused light's face:", `
/** amesReal: the room of a gem photograph. A soft sky, bright overhead and falling to black below the horizon, broken by
 *  dark gaps, and ten small lamps: the sky gives graded whites, the gaps and the black below the contrast, the lamps the
 *  flashes and the fire. (scripts/stone-bench.mjs holds the same sky.) */
function amesRealRoom(gl: WebGLRenderer): { texture: Texture; dispose: () => void } {
  const scene = new Scene(), geometry = new SphereGeometry(20, 64, 32)
  const material = new ShaderMaterial({ side: BackSide, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: \`varying vec3 at;
      float lamp(vec3 d, vec3 to, float inner, float outer) { return 1. - smoothstep(inner, outer, degrees(acos(clamp(dot(d, normalize(to)), -1., 1.)))); }
      void main() {
        vec3 d = normalize(at); float az = atan(d.x, d.z), up = smoothstep(-.12, .95, d.y);
        float gaps = clamp(.5 + .5 * sin(3. * az + .7) * cos(az - .4) + .25 * sin(5. * az + 2.1), 0., 1.); gaps = gaps * gaps * (3. - 2. * gaps);
        gaps = mix(gaps, gaps * (.5 + .5 * sin(7.5 * d.y + 1.9 * sin(2. * az) + .6)) * 1.5, .35);
        // a pendant or a drop faces the viewer, not the sky: it has a softer light of its own, in front
        float ahead = smoothstep(.15, .95, dot(d, normalize(vec3(0., .35, 1.)))), turn = atan(d.x, d.y - .35 * d.z), broken = clamp(.5 + .55 * sin(3. * turn + .9) + .25 * sin(5. * turn - 1.3), 0., 1.); broken = broken * broken * (3. - 2. * broken);
        vec3 sky = vec3(.975, .995, 1.03) * (.004 + 1.3 * pow(up, 1.2) * (.15 + 1.36 * gaps) + ahead * (.12 + .66 * broken));   // daylight: a colourless diamond must never lean cream
        float s = 9. * lamp(d, vec3(2.5, 7.5, -4.5), 3., 6.5) + 11. * lamp(d, vec3(-4.5, 7., 5.), 3., 6.) + 11. * lamp(d, vec3(5.5, 6.5, 5.), 2.5, 5.5)
          + 8. * lamp(d, vec3(-7., 4., -3.), 2.5, 6.) + 8. * lamp(d, vec3(7.5, 3.2, -1.5), 2.5, 6.) + 7. * lamp(d, vec3(-3., 2.6, 8.), 2., 5.)
          + 7. * lamp(d, vec3(4., 1.8, 7.6), 2., 5.) + 10. * lamp(d, vec3(-1.2, 8.4, 1.4), 2., 4.5) + 5. * lamp(d, vec3(-7., -1.6, 4.5), 2., 6.) + 5. * lamp(d, vec3(6.6, -1.8, -5.), 2., 6.);
        gl_FragColor = vec4(sky + vec3(s), 1.);
      }\` })
  scene.add(new Mesh(geometry, material))
  const generator = new PMREMGenerator(gl), target: WebGLRenderTarget = generator.fromScene(scene, 0)
  generator.dispose(); geometry.dispose(); material.dispose()
  return { texture: target.texture, dispose: () => target.dispose() }
}

/** A diffused light's face:`],
]);
await patch('renderer/usePhysicalStudio.ts', [
  ['diamond: Texture; photoMetal', 'diamond: Texture; /* amesReal */ real: Texture; photoMetal'],
  ['photoW: { dispose: () => void } | undefined\n', 'photoW: { dispose: () => void } | undefined, realRoom: { dispose: () => void } | undefined\n'],
  ["      const photoMetal = createStrip", "      const real = createStripStudioEnvironment(gl, 0, 'real'); realRoom = real\n      const photoMetal = createStrip"],
  ['diamond: diamond.texture, photoMetal', 'diamond: diamond.texture, real: real.texture, photoMetal'],
  ['photoW?.dispose()\n', 'photoW?.dispose(); realRoom?.dispose()\n'],
]);
// at rest a phone averages its picture too: while a piece moves it is drawn straight to the screen, as before
await patch('renderer/PhysicalStudioScene.tsx', [
  ['{!phone && !(typeof window', '{/* amesReal */ !(typeof window'], ['&& <StudioBloom/>}', '&& <StudioBloom phone={phone}/>}'],
]);
await patch('renderer/StudioBloom.tsx', [
  ['export function StudioBloom() {', 'export function StudioBloom({phone=false}: {phone?: boolean} = {}) { /* amesReal */'],
  ["    const sample=r.count\n", `    if(phone&&!settled){gl.setRenderTarget(target);gl.render(scene,camera);return}
    const sample=r.count\n`],
  ["    state.quad.material=state.blur;state.blur.uniforms.inputMap.value=state.still.texture\n", `    // a phone shows the averaged picture as it is: no glow or stars, so nothing changes in the look when it comes to rest
    if(phone){state.output.uniforms.starGain.value=0;gl.toneMapping=tone;gl.setRenderTarget(target);state.quad.material=state.output;state.quad.render(gl);gl.setClearColor(state.clear,alpha);return}
    state.quad.material=state.blur;state.blur.uniforms.inputMap.value=state.still.texture\n`],
]);
await patch('renderer/JewelryViewer.tsx', [
  ['{ frames: 8, aperture: .003, budgetMs: 900 } : phone ? { frames: 12, aperture: .003, budgetMs: 1400 }', '{ frames: 16, aperture: .002, budgetMs: 1800 } : phone ? { frames: 16, aperture: .002, budgetMs: 1800 } /* amesReal */'],
]);
await patch('renderer/AdaptiveSharpness.tsx', [
  ['Math.min(Math.max(device * 1.5, 2), 3.5)', 'Math.min(Math.max(device * 1.5, 2), touch ? 3 : 3.5) /* amesReal: a phone at rest averages many frames at its own full sharpness */'],
]);
await patch('jewelry/PhysicalStudioModel.tsx', [
  ['import { createPhysicalStudioGem,', 'import { isRealGem, createPhysicalStudioGem,'],
  ["source,id.includes('diamond')||photo?studio.diamond:studio.environment,", "source,/* amesReal */isRealGem(id)?studio.real:photo?studio.diamond:studio.environment,"],
]);
await patch('materials/PhysicalStudioGem.ts', [
  ["  const amesDiamondLight = photo?.diamondLight ?? 1\n", "  const amesDiamondLight = photo?.diamondLight ?? 1, amesWhite = /diamond/.test(id), amesReal = isRealGem(id)\n"],
  ['roughness: diamond ? 0 : .012', 'roughness: amesReal ? 0 : .012'],
  ['const amesSteps = diamond && isStepCut(geometry)', 'const amesSteps = diamond && !amesReal && isStepCut(geometry)'],
  ["amesSoftness: { value: id === 'stone-diamond'", "amesReal: { value: amesReal ? 1 : 0 }, amesWhiteStone: { value: amesWhite ? 1 : 0 },\n    // the shop's models share a diamond's proportions; in a softer gem those leak light through the middle (a 'window'),\n    // which a cutter avoids with a deeper, precise cut. The path inside bends enough to come back, as it does in one.\n    amesDeep: { value: /ruby|sapphire|emerald|amethyst|garnet|tanzanite|tsavorite|rubellite|tourmaline|london|iolite|alexandrite/.test(id) && !/pink|yellow|white/.test(id) ? 2 : 1.15 },\n    amesBend: { value: amesWhite ? ior : Math.max(ior, 2.05) },\n    amesSpread: { value: amesWhite ? .02 : .005 },\n    amesSoftness: { value: amesReal ? .012 : id === 'stone-diamond'"],
  ['amesHeadShadow: { value: diamond ?', 'amesHeadShadow: { value: amesReal ? (small ? .35 : .6) : diamond ?'],
  ['amesFire: { value: diamond ? 1 : 0 }', 'amesFire: { value: amesReal ? 1 : 0 }'],
  ['amesRoomGain: { value: photo && !diamond ? photo.gemLight : /diamond/.test(id) ? amesDiamondLight : 1 }', 'amesRoomGain: { value: amesReal ? AMES_REAL_LIGHT * (amesWhite ? (small ? 1.3 : 1) : AMES_COLOUR_LIGHT) : photo && !diamond ? photo.gemLight : 1 }'],
  ['const qualityUpdates = new WeakMap', '/** How brightly the dark room is lit for a diamond. */\nconst AMES_REAL_LIGHT = 1.4, AMES_COLOUR_LIGHT = 1.8\n/** Coloured stones cut in facets: they are traced and lit as a diamond is, each with its own colour, bend and fire. (Domes, opals, pearls and the opaque stones keep their own look.) */\nconst AMES_FACETED = /^(watch-)?stone-(emerald|alexandrite|amethyst|ametrine|aquamarine|citrine|garnet|iolite|kunzite|morganite|peridot|ruby|sapphire|spinel|tanzanite|topaz|tourmaline|zircon|pink-sapphire|yellow-sapphire|white-sapphire|padparadscha|white-topaz|london-blue-topaz|tsavorite|rubellite|paraiba|smoky-quartz|rose-quartz|imperial-topaz|paraiba-tourmaline|chrysoberyl)$/\n/** Does this stone take the dark room of a gem photograph (createStripStudioEnvironment)? */\nexport const isRealGem = (id: string) => /diamond/.test(id) || AMES_FACETED.test(id)\nconst qualityUpdates = new WeakMap'],
  ["  const bvhGeometry = geometry.clone()\n", "  if (amesReal && amesWhite) material.specularIntensity = .5   // a flagged photograph: no grey veil of sky over the dark facets\n  const bvhGeometry = geometry.clone()\n"],
  ['material.specularIntensity = photo.gemSpecular', 'material.specularIntensity = amesReal ? .28 : photo.gemSpecular'],
  ['smallTraces: phone || amesMotion.step > 2 ? 1 : 3', 'smallTraces: amesMotion.step > 2 ? 1 : phone ? 2 : 3'], ['smallTraces: phone ? 1 : 3', 'smallTraces: phone ? 2 : 3'],   // 2: one path, its colours parted
  ['ames-physical-bvh-v17-${smooth', 'ames-physical-bvh-v19-${amesReal ? \'r\' : smooth'],
  ["-${id.startsWith('watch-')?'watch':'studio'}`", "-${id.startsWith('watch-') && !amesReal ?'watch':'studio'}`"],
  ["${id.startsWith('watch-') ? `float strip", "${id.startsWith('watch-') && !amesReal ? `float strip"],
  ['      vec3 amesTrace(float eta, vec3 absorption, float distanceScale) {', `      /* light leaving a diamond: one path, parted into red, green and blue as it bends out into the room */
      vec3 amesLeaving(vec3 ray, vec3 normal, float eta, float bounce) {
        float spread = amesSpread * (1. + .35 * bounce), soft = .02 * bounce; vec3 seen = vec3(0.);
        vec3 toEye = normalize(cameraPosition - (amesLocalToWorld * vec4(0., 0., 0., 1.)).xyz), straight = refract(ray, normal, eta);
        if (amesTraces < 2) {   // a device that needs the rest: one look, no parting of colours
          vec3 d = normalize(mat3(amesLocalToWorld) * straight);
          seen = textureLod(envMap, envMapRotation * d, roughnessToMip(min(.4, amesSoftness + soft))).rgb * (1. - smoothstep(.86, .975, dot(d, toEye)) * amesHeadShadow);
        } else for (int c = 0; c < 3; c++) {
          vec3 leaving = refract(ray, normal, eta + spread * float(c - 1)); if (dot(leaving, leaving) < .5) leaving = straight;
          vec3 d = normalize(mat3(amesLocalToWorld) * leaving);
          seen[c] = textureLod(envMap, envMapRotation * d, roughnessToMip(min(.4, amesSoftness + soft)))[c] * (1. - smoothstep(.86, .975, dot(d, toEye)) * amesHeadShadow);
        }
        return seen * amesRoomGain;   // never blended toward a grey: that was the smoke in the stones
      }
      vec3 amesTrace(vec2 within, float eta, vec3 absorption, float distanceScale) {`],
  ['normalize(amesLocalPosition-camera);\n', `normalize(amesLocalPosition-camera);
        vec3 entry = amesLocalPosition;\n`],
  ["        vec3 origin = amesLocalPosition - n * amesEpsilon * 3. + ray * amesEpsilon;\n", `        // another point of the same facet, within this pixel (never so far, at a grazing edge, that it leaves the stone)
        entry += clamp(dFdx(amesLocalPosition) * within.x + dFdy(amesLocalPosition) * within.y, -.02, .02);
        incoming = normalize(entry - camera); ray = refract(incoming, n, 1. / eta);
        vec3 origin = entry - n * amesEpsilon * 3. + ray * amesEpsilon;\n`],
  ['vec3 throughput = vec3(1.); vec3 light = vec3(0.); \n', 'vec3 throughput = vec3(1.); vec3 light = vec3(0.); float amesGone = 0.;\n'],
  // colour deepens with the way travelled, but only so far: a dozen reflections must not turn a citrine red and olive
  ['vec3(travel/max(distanceScale,.000001)));', 'vec3(amesReal > .5 ? amesDeep * (exp(-amesGone / amesDeep) - exp(-(amesGone + travel / max(distanceScale, .000001)) / amesDeep)) : travel/max(distanceScale,.000001)));\n          amesGone += travel / max(distanceScale, .000001);'],
  ['if (!hit) { light', 'if (!hit) { if (amesReal > .5) { if (bounce == 0) return vec3(-1.); light += throughput * .02; break; } light'],
  ['            light += throughput*(1.-fresnel)*amesEnv', `            if (amesReal > .5) {
              float ci = clamp(dot(-ray, normal), 0., 1.), ct = sqrt(max(0., 1. - eta * eta * (1. - ci * ci)));
              float rs = (eta * ci - ct) / (eta * ci + ct), rp = (eta * ct - ci) / (eta * ct + ci); fresnel = .5 * (rs * rs + rp * rp);
              light += throughput * (1. - fresnel) * amesLeaving(ray, normal, eta, float(bounce));
            } else light += throughput*(1.-fresnel)*amesEnv`],
  ['      uniform float amesFire;\n', '      uniform float amesFire; uniform float amesReal; uniform float amesWhiteStone; uniform float amesSpread; uniform float amesBend; uniform float amesDeep;\n'],
  ['        return light;\n      }\n    `)', '        if (amesReal > .5) light += throughput * .02;   // what is still caught inside after the last reflection: next to nothing, so a dark facet is dark\n        return light;\n      }\n    `)'],
  ['      int amesColours = amesTraces', `      if (amesReal > .5) {   // look several times within the pixel
        vec2 points[3]; points[0] = amesTraces >= 3 ? vec2(-.33, -.17) : vec2(0.); points[1] = vec2(.31, -.29); points[2] = vec2(.04, .36);
        float kept = 0.; for (int s = 0; s < (amesTraces >= 3 ? 3 : 1); s++) { vec3 t = amesTrace(points[s], amesBend, attenuationColor, attenuationDistance); if (t.r >= 0.) { transmitted += min(t, 12.); kept += 1.; } }
        if (kept > 0.) transmitted /= kept; else transmitted = vec3(.05);
        // the photograph's curve: darks a little deeper, and bright light rolls off, so a white facet keeps its shading
        vec3 y = amesWhiteStone > .5 ? transmitted : vec3(max(transmitted.r, max(transmitted.g, transmitted.b)));
        vec3 k = pow(min(y / .8, 1.) + 1e-4, vec3(.4)), m = y * k, over = max(m - .55, 0.); m = min(m, .55) + over / (1. + over / 2.65);
        transmitted = amesWhiteStone > .5 ? m : transmitted * (m / max(y, 1e-4));
      }
      int amesColours = amesReal > .5 ? 0 : amesTraces == 2 ? 1 : amesTraces`],
  ['vec3 t = amesTrace(amesColours == 3', 'vec3 t = amesTrace(vec2(0.), amesColours == 3'],
  ['totalDiffuse = (transmitted + 0.055 * amesTint)', 'totalDiffuse = (transmitted + (amesReal > .5 ? .004 : .055) * amesTint)'],
]);
