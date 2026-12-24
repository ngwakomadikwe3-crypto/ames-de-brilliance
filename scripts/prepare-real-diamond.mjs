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
  ["profile: 'metal' | 'gem' | 'photo' | 'photo-white' = 'metal'", "profile: 'metal' | 'gem' | 'photo' | 'photo-white' | 'real' = 'metal'"],
  ["  const gem = profile === 'gem'\n", "  if (profile === 'real') return amesRealRoom(gl)\n  const gem = profile === 'gem'\n"],
  ["\n/** A diffused light's face:", `
/** amesReal: a dark room with a few feathered cards and three small lamps: what a diamond is photographed in. */
function amesRealRoom(gl: WebGLRenderer): { texture: Texture; dispose: () => void } {
  const scene = new Scene(), disposables: { dispose: () => void }[] = [], wall = .055, face = softCard()
  // the feathered card falls to the wall's own dark at its edge
  const data = face.image.data as Uint8Array; for (let i = 0; i < data.length; i += 4) { const x = (i / 4) % 64, y = Math.floor(i / 256), edge = Math.min(1, (1 - Math.max(Math.abs((x + .5) / 32 - 1), Math.abs((y + .5) / 32 - 1))) / .22), v = Math.round(255 * edge * edge * (3 - 2 * edge)); data[i] = data[i + 1] = data[i + 2] = v }
  face.needsUpdate = true; disposables.push(face)
  const add = (geometry: PlaneGeometry | SphereGeometry, light: number, x: number, y: number, z: number, card: boolean) => {
    const material = new MeshBasicMaterial({ color: new Color(0xffffff).multiplyScalar(light), side: card ? undefined : BackSide, toneMapped: false, map: card ? face : null, transparent: card, blending: card ? 2 : 1, depthWrite: !card })
    const mesh = new Mesh(geometry, material); mesh.position.set(x, y, z); if (card) mesh.lookAt(0, 0, 0); scene.add(mesh); disposables.push(geometry, material)
  }
  add(new SphereGeometry(20, 32, 16), wall, 0, 0, 0, false)
  for (const [x, y, z, w, h, light] of [
    [0, 9, 1, 6, 6, 8], [-8, 2, 3, 3.4, 9, 6.5], [8, 3, 1.5, 2.6, 8, 6], [-3, 4, -8.5, 5, 2.4, 5],            // overhead, left, right, behind
    [4.5, -1, 7.5, 1.6, 5, 3], [-6.5, -2, 6.5, 1.4, 5, 2.6], [6.5, -1.5, -6, 2.4, 5, 2.6], [-8, -1.5, -4, 2, 5, 2.4],   // low, narrow and dimmer
    [-3.6, 4.6, 7.4, 2.6, 3.6, 7], [4.4, 3.2, 7.6, 1.6, 5, 6.2], [-1.2, -5.2, 7.6, 4.2, 1.5, 4.2],               // in front: for stones that hang facing the viewer
    [2.5, 7.5, -4.5, 1.6, 1.6, 14], [-4.5, 7, 5, 1.3, 1.3, 14], [5.5, 6.5, 5, 1.1, 1.1, 14]]) add(new PlaneGeometry(w, h), light, x, y, z, true)   // small lamps: the flashes
  const generator = new PMREMGenerator(gl), target: WebGLRenderTarget = generator.fromScene(scene, 0.008)
  generator.dispose(); disposables.forEach(d => d.dispose())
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
  ['const amesSteps = diamond && isStepCut(geometry)', 'const amesCalmSteps = amesReal && isStepCut(geometry), amesSteps = false'],
  ["amesSoftness: { value: id === 'stone-diamond'", "amesReal: { value: amesReal ? 1 : 0 },\n    // after a few reflections the light has crossed so many facets that it breaks into grain: it settles toward the stone's\n    // own mid tone. A step cut most, so its long calm steps show; a brilliant only a little. [from, how fast, how far]\n    // the shop's models share a diamond's proportions; in a softer gem those leak light through the middle (a 'window'),\n    // which a cutter avoids with a deeper, precise cut. The path inside bends enough to come back, as it does in one.\n    amesDeep: { value: /ruby|sapphire|emerald|amethyst|garnet|tanzanite|tsavorite|rubellite|tourmaline|london|iolite|alexandrite/.test(id) && !/pink|yellow|white/.test(id) ? 2 : 1.15 },\n    amesBend: { value: amesWhite ? ior : Math.max(ior, 2.05) },\n    amesSpread: { value: amesWhite ? .012 : .005 },\n    amesSettle: { value: amesCalmSteps ? new Vector3(3, .25, amesWhite ? .8 : .5) : new Vector3(5, .25, amesWhite ? .5 : .25) },\n    amesSoftness: { value: amesReal ? .012 : id === 'stone-diamond'"],
  ['amesHeadShadow: { value: diamond ?', 'amesHeadShadow: { value: amesReal ? (amesCalmSteps ? .5 : .8) : diamond ?'],
  ['amesFire: { value: diamond ? 1 : 0 }', 'amesFire: { value: amesReal ? 1 : 0 }'],
  ['amesRoomGain: { value: photo && !diamond ? photo.gemLight : /diamond/.test(id) ? amesDiamondLight : 1 }', 'amesRoomGain: { value: amesReal ? AMES_REAL_LIGHT * (amesWhite ? 1 : AMES_COLOUR_LIGHT) : photo && !diamond ? photo.gemLight : 1 }'],
  ['const qualityUpdates = new WeakMap', '/** How brightly the dark room is lit for a diamond. */\nconst AMES_REAL_LIGHT = 2.2, AMES_COLOUR_LIGHT = 1.5\n/** Coloured stones cut in facets: they are traced and lit as a diamond is, each with its own colour, bend and fire. (Domes, opals, pearls and the opaque stones keep their own look.) */\nconst AMES_FACETED = /^(watch-)?stone-(emerald|alexandrite|amethyst|ametrine|aquamarine|citrine|garnet|iolite|kunzite|morganite|peridot|ruby|sapphire|spinel|tanzanite|topaz|tourmaline|zircon|pink-sapphire|yellow-sapphire|white-sapphire|padparadscha|white-topaz|london-blue-topaz|tsavorite|rubellite|paraiba|smoky-quartz|rose-quartz|imperial-topaz|paraiba-tourmaline|chrysoberyl)$/\n/** Does this stone take the dark room of a gem photograph (createStripStudioEnvironment)? */\nexport const isRealGem = (id: string) => /diamond/.test(id) || AMES_FACETED.test(id)\nconst qualityUpdates = new WeakMap'],
  ['material.specularIntensity = photo.gemSpecular', 'material.specularIntensity = amesReal ? .28 : photo.gemSpecular'],
  ['smallTraces: phone || amesMotion.step > 2 ? 1 : 3', 'smallTraces: amesMotion.step > 2 ? 1 : phone ? 2 : 3'], ['smallTraces: phone ? 1 : 3', 'smallTraces: phone ? 2 : 3'],   // 2: one path, its colours parted
  ['ames-physical-bvh-v17-${smooth', 'ames-physical-bvh-v18-${amesReal ? \'r\' : smooth'],
  ["-${id.startsWith('watch-')?'watch':'studio'}`", "-${id.startsWith('watch-') && !amesReal ?'watch':'studio'}`"],
  ["${id.startsWith('watch-') ? `float strip", "${id.startsWith('watch-') && !amesReal ? `float strip"],
  ['      vec3 amesTrace(float eta, vec3 absorption, float distanceScale) {', `      /* light leaving a diamond: one path, parted into red, green and blue as it bends out into the room */
      vec3 amesLeaving(vec3 ray, vec3 normal, float eta, float bounce) {
        float spread = amesSpread * (1. + .35 * bounce), soft = .02 * bounce; vec3 seen = vec3(0.);
        vec3 toEye = normalize(cameraPosition - (amesLocalToWorld * vec4(0., 0., 0., 1.)).xyz), straight = refract(ray, normal, eta);
        if (amesTraces < 2) {   // a device that needs the rest: one look, no parting of colours
          vec3 d = normalize(mat3(amesLocalToWorld) * straight);
          seen = textureLod(envMap, envMapRotation * d, roughnessToMip(min(.4, amesSoftness + soft))).rgb * (1. - smoothstep(.87, .975, dot(d, toEye)) * amesHeadShadow);
        } else for (int c = 0; c < 3; c++) {
          vec3 leaving = refract(ray, normal, eta + spread * float(c - 1)); if (dot(leaving, leaving) < .5) leaving = straight;
          vec3 d = normalize(mat3(amesLocalToWorld) * leaving);
          seen[c] = textureLod(envMap, envMapRotation * d, roughnessToMip(min(.4, amesSoftness + soft)))[c] * (1. - smoothstep(.87, .975, dot(d, toEye)) * amesHeadShadow);
        }
        return mix(seen * amesRoomGain, vec3(.46), min(amesSettle.z, clamp((bounce - amesSettle.x) * amesSettle.y, 0., 1.)));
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
  ['if (!hit) { light', 'if (!hit) { if (amesReal > .5) { if (bounce == 0) return vec3(-1.); light += throughput * .3; break; } light'],
  ['            light += throughput*(1.-fresnel)*amesEnv', `            if (amesReal > .5) {
              float ci = clamp(dot(-ray, normal), 0., 1.), ct = sqrt(max(0., 1. - eta * eta * (1. - ci * ci)));
              float rs = (eta * ci - ct) / (eta * ci + ct), rp = (eta * ct - ci) / (eta * ct + ci); fresnel = .5 * (rs * rs + rp * rp);
              light += throughput * (1. - fresnel) * amesLeaving(ray, normal, eta, float(bounce));
            } else light += throughput*(1.-fresnel)*amesEnv`],
  ['      uniform float amesFire;\n', '      uniform float amesFire; uniform float amesReal; uniform vec3 amesSettle; uniform float amesSpread; uniform float amesBend; uniform float amesDeep;\n'],
  ['        return light;\n      }\n    `)', '        if (amesReal > .5) light += throughput * .3;   // light still caught inside leaves in the end: a dark grey facet, never a black chip\n        return light;\n      }\n    `)'],
  ['      int amesColours = amesTraces', `      if (amesReal > .5) {   // look several times within the pixel
        vec2 points[3]; points[0] = amesTraces >= 3 ? vec2(-.33, -.17) : vec2(0.); points[1] = vec2(.31, -.29); points[2] = vec2(.04, .36);
        float kept = 0.; for (int s = 0; s < (amesTraces >= 3 ? 3 : 1); s++) { vec3 t = amesTrace(points[s], amesBend, attenuationColor, attenuationDistance); if (t.r >= 0.) { transmitted += min(t, 12.); kept += 1.; } }
        if (kept > 0.) transmitted /= kept; else transmitted = vec3(.3);
      }
      int amesColours = amesReal > .5 ? 0 : amesTraces == 2 ? 1 : amesTraces`],
  ['vec3 t = amesTrace(amesColours == 3', 'vec3 t = amesTrace(vec2(0.), amesColours == 3'],
  ['totalDiffuse = (transmitted + 0.055 * amesTint)', 'totalDiffuse = (transmitted + (amesReal > .5 ? .004 : .055) * amesTint)'],
]);
