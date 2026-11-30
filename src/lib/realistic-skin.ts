// Skin and nails for the realistic hand twin, lit by the same studio environment as the jewellery.
// Skin:  * subsurface light: a softened, reddened terminator everywhere, and light through thin tissue (fingertips,
//          webbing, the edges of the hand) from the baked thickness;
//        * creases drawn per pixel as a bump field from baked coordinates: knuckle wrinkles on the back of each joint,
//          flexion creases on the pads (deeper as the joint bends), the palm's three main lines, wrist bracelets,
//          plus fine pores and skin lines;
//        * per-region roughness (matte palm, soft sheen on the back, pads a little rougher) and colour variation
//          (palm lighter, knuckles and joints redder, fingertips warmer, creases darker), baked ambient occlusion,
//          contact shadow where metal touches skin, and the forearm fading out (never a cut edge).
// Nails: their own material: pink bed through a glossy translucent plate, pale lunula, see-through free edge.
import { Color, DoubleSide, FrontSide, MeshPhysicalMaterial, ShaderChunk, SRGBColorSpace, Vector3, Vector4, type Texture } from 'three';

export interface SkinUniforms {
  bends: { value: Float32Array };                      // per bone, 0 straight .. 1 at 90 degrees
  contactCentre: { value: Vector3[] }; contactAxis: { value: Vector3[] }; contactSize: { value: Vector4[] }; contactCount: { value: number };
}

const NOISE = /* glsl */`
float amesHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float amesNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(amesHash(i), amesHash(i + vec3(1,0,0)), f.x), mix(amesHash(i + vec3(0,1,0)), amesHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(amesHash(i + vec3(0,0,1)), amesHash(i + vec3(1,0,1)), f.x), mix(amesHash(i + vec3(0,1,1)), amesHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 amesBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = normalize(dFdx(surf_pos)), vSigmaY = normalize(dFdy(surf_pos)), vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}`;

// palm lines in the template's palm-plane coordinates (mm): heart, head, life, and a faint fate line
const PALM_LINES = [
  [[42, 64], [24, 71], [6, 76], [-10, 81], [-18, 84]],
  [[-31, 69], [-16, 63], [2, 57], [20, 52], [33, 48]],
  [[-31, 67], [-25, 55], [-21, 42], [-16, 28], [-10, 14]],
  [[4, 14], [5, 30], [6, 46]],
];
// superficial veins on the back of the hand (dorsal arch, branches between the knuckles, the two wrist trunks)
const VEINS = [
  [[-24, 40], [-10, 48], [6, 50], [22, 44], [30, 36]],
  [[-17, 80], [-14, 64], [-12, 49]], [[3, 80], [3, 64], [4, 50]], [[21, 74], [20, 60], [18, 46]],
  [[-24, 40], [-26, 20], [-22, 0], [-16, -30], [-12, -70]],
  [[30, 36], [26, 18], [20, 0], [14, -30], [10, -70]],
];
// extensor tendons on the back of the hand, wrist to each knuckle: a faint ridge, seen only up close
const TENDONS = [[[-12, 6], [-15, 42], [-18, 76]], [[1, 6], [2, 44], [3, 80]], [[11, 6], [15, 42], [20, 76]], [[19, 6], [27, 38], [33, 66]]];
const WRIST_VEINS = [[[-8, 10], [-7, -20], [-6, -60]], [[9, 8], [8, -22], [7, -60]]];
const glslPolylines = (name: string, lines: number[][][], width: number) => {
  let code = `float ${name}(vec2 p) {\n  float g = 0.0, d;\n`;
  lines.forEach(line => {
    code += '  d = 1e3;\n';
    for (let k = 0; k < line.length - 1; k++) {
      const [a, b] = [line[k], line[k + 1]];
      code += `  { vec2 a = vec2(${a[0].toFixed(1)}, ${a[1].toFixed(1)}), ab = vec2(${(b[0] - a[0]).toFixed(1)}, ${(b[1] - a[1]).toFixed(1)}); float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0); d = min(d, length(p - a - ab * t)); }\n`;
    }
    code += `  g = max(g, exp(-d * d / ${(2 * width * width).toFixed(2)}));\n`;
  });
  return code + '  return g;\n}\n';
};
const glslLines = () => {
  let code = 'float amesPalmLines(vec2 p) {\n  float g = 0.0, d;\n';
  PALM_LINES.forEach((line, li) => {
    code += '  d = 1e3;\n';
    for (let k = 0; k < line.length - 1; k++) {
      const [a, b] = [line[k], line[k + 1]];
      code += `  { vec2 a = vec2(${a[0].toFixed(1)}, ${a[1].toFixed(1)}), ab = vec2(${(b[0] - a[0]).toFixed(1)}, ${(b[1] - a[1]).toFixed(1)}); float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0); d = min(d, length(p - a - ab * t)); }\n`;
    }
    code += `  g = max(g, ${li === 3 ? '0.35' : '1.0'} * exp(-d * d / ${li === 3 ? '0.18' : '0.32'}));\n`;
  });
  return code + '  return g;\n}\n';
};

export function realisticSkin(tone: string, env: Texture | null, chainS: number[][], photo?: Texture, detail?: Texture) {
  const m = new MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.5, metalness: 0, ior: 1.4, specularIntensity: 0.55,
    sheen: 0.3, sheenRoughness: 0.55, sheenColor: new Color(tone).lerp(new Color('#ffffff'), 0.45),
    envMap: env, envMapIntensity: env ? 0.85 : 0.42, transparent: true, side: FrontSide,
    clearcoat: 0.25, clearcoatRoughness: 0.42,                         // the second, oilier highlight of real skin
  });
  if (photo) { photo.colorSpace = SRGBColorSpace; m.map = photo; }
  const toneColor = new Color(tone);
  const chains = [0, 1, 2, 3, 4].map(f => { const c = chainS[f] ?? []; return new Vector4(c[0] ?? 0, c[1] ?? 999, c[2] ?? 999, c[3] ?? 999); });
  const uniforms: SkinUniforms = {
    bends: { value: new Float32Array(21) },
    contactCentre: { value: [new Vector3(), new Vector3()] }, contactAxis: { value: [new Vector3(0, 1, 0), new Vector3(0, 1, 0)] },
    contactSize: { value: [new Vector4(), new Vector4()] }, contactCount: { value: 0 },
  };
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, { toneColor: { value: toneColor }, hasPhoto: { value: photo ? 1 : 0 }, chainS: { value: chains }, skinDetail: { value: detail ?? null }, hasDetail: { value: detail ? 1 : 0 } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aFinger; attribute vec4 aSkin; attribute vec4 aPalm;
        varying vec4 vFinger; varying vec4 vSkin; varying vec4 vPalm; varying vec3 vRest; varying vec3 vRestN; varying vec3 vAmesWorld; varying float vBendA; varying float vBendB; varying float vBendC;
        uniform float bends[21];`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFinger = aFinger; vSkin = aSkin; vPalm = aPalm; vRest = position; vRestN = normal;
        { int f = int(floor(aFinger.y * 8.0 + 0.5)); int k = f == 0 ? 2 : 1 + 4 * f;
          vBendA = f < 5 ? bends[k] : 0.0; vBendB = f < 5 ? bends[k + 1] : 0.0; vBendC = f < 5 && f > 0 ? bends[k + 2] : 0.0; }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vAmesWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 toneColor; uniform float hasPhoto; uniform vec4 chainS[5];
        uniform vec3 contactCentre[2]; uniform vec3 contactAxis[2]; uniform vec4 contactSize[2]; uniform int contactCount;
        varying vec4 vFinger; varying vec4 vSkin; varying vec4 vPalm; varying vec3 vRest; varying vec3 vRestN; varying vec3 vAmesWorld; varying float vBendA; varying float vBendB; varying float vBendC;
        uniform sampler2D skinDetail; uniform float hasDetail;
        float amesCrease; float amesAO; float amesThin; float amesDorsal; vec3 amesD; float amesVein;
        ${NOISE}
        ${glslLines()}
        ${glslPolylines('amesVeins', VEINS, 1.5)}
        ${glslPolylines('amesWristVeins', WRIST_VEINS, 1.0)}
        ${glslPolylines('amesTendons', TENDONS, 2.2)}
        // skin micro-relief, sampled three ways and blended by the surface direction (10 mm per tile)
        vec3 amesTri(vec2 scale) {
          vec3 w = pow(abs(normalize(vRestN)), vec3(4.0)); w /= w.x + w.y + w.z;
          return texture2D(skinDetail, vRest.yz * scale).rgb * w.x + texture2D(skinDetail, vRest.xz * scale).rgb * w.y + texture2D(skinDetail, vRest.xy * scale).rgb * w.z;
        }
        float amesGroove(float d, float spacing, float width) { float x = abs(fract(d / spacing + 0.5) - 0.5) * spacing; return 1.0 - smoothstep(0.0, width, x); }
        float amesLine(float d, float w) { return exp(-d * d / (2.0 * w * w)); }
        // crease depth field (mm, positive = into the skin) and its darkening mask
        float amesHeight(out float mask) {
          float s = vFinger.x * 128.0, around = vFinger.z; int f = int(floor(vFinger.y * 8.0 + 0.5));
          float back = 1.0 - smoothstep(0.25, 0.62, abs(around)), pad = smoothstep(0.5, 0.88, abs(around));
          float g = 0.0, cr = 0.0;
          if (f < 5) {
            vec4 cs = chainS[f];
            // knuckle wrinkles on the back: concentric, curving round the joint, smoothing out as it bends
            float bA = vBendA, bB = vBendB, bC = vBendC;
            float dA = s - cs.x - 1.2 * around * around, dB = s - cs.y - 0.6 - 1.6 * around * around, dC = s - cs.z - 0.3 - 1.2 * around * around;
            float wr = amesGroove(dA, 1.35, 0.32) * amesLine(dA, 3.4) * 0.45 * (1.0 - 0.5 * bA)
                     + amesGroove(dB, 1.05, 0.26) * amesLine(dB, 2.6) * (f == 0 ? 0.6 : 1.0) * (1.0 - 0.55 * bB)
                     + amesGroove(dC, 0.95, 0.24) * amesLine(dC, 2.0) * 0.7 * (1.0 - 0.55 * bC);
            g += wr * back * 0.16; cr += wr * back * 0.45;
            // flexion creases on the pad side: sharp lines that deepen as the joint closes
            float base = f == 0 ? 0.0 : cs.y * 0.3;
            float fl = (amesLine(s - base - 0.6, 0.2) + amesLine(s - base + 0.6, 0.2)) * (0.7 + 0.8 * bA)
                     + (amesLine(s - cs.y - 0.8, 0.18) + amesLine(s - cs.y + 0.6, 0.18)) * (0.8 + 1.0 * bB)
                     + amesLine(s - cs.z - 0.3, 0.18) * (0.8 + 1.0 * bC);
            g += fl * pad * 0.11; cr += fl * pad;
            // fingerprint ridges on the pads, faint
            g += 0.006 * pad * smoothstep(cs.z, cs.w, s) * sin(dot(vRest.xz, vec2(1.0)) * 11.0 + amesNoise(vRest * 0.6) * 6.0);
          }
          // palm lines and wrist bracelets (palm side only)
          float palmSide = 1.0 - smoothstep(0.15, 0.55, vPalm.z);
          vec2 pp = vec2(vPalm.x * 128.0, vPalm.y * 256.0);
          float pl = amesPalmLines(pp) * palmSide * step(4.0, pp.y);
          float wrist = (amesLine(pp.y - 3.0, 0.35) + 0.7 * amesLine(pp.y + 3.5, 0.35)) * palmSide * smoothstep(34.0, 20.0, abs(pp.x - 2.0));
          wrist += 0.3 * amesLine(pp.y - 1.0, 0.6) * vPalm.z * smoothstep(30.0, 18.0, abs(pp.x));
          g += pl * 0.12 + wrist * 0.08; cr += pl + wrist * 0.8;
          // skin micro-relief: furrows and pores on the back, dermal ridges on the palm and the pads
          float ridged = max(palmSide * step(-4.0, pp.y), (f < 5 ? smoothstep(0.5, 0.88, abs(vFinger.z)) : 0.0));
          float micro = mix(1.0 - amesD.r, 1.0 - amesD.g, ridged);
          g += micro * mix(0.05, 0.028, ridged) * hasDetail;
          float n1 = amesNoise(vRest * 2.6);
          g += (n1 - 0.5) * mix(0.010, 0.004, hasDetail);
          // raised veins and, fainter still, the extensor tendons on the back of the hand (close zoom only)
          g -= amesVein * 0.12;
          { vec2 tp = vec2(vPalm.x * 128.0, vPalm.y * 256.0); g -= amesTendons(tp) * smoothstep(0.35, 0.8, vPalm.z) * smoothstep(84.0, 70.0, tp.y) * 0.05; }
          mask = clamp(cr, 0.0, 1.0);
          return g;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        amesDorsal = vPalm.z; amesThin = exp(-vSkin.x * 40.0 / 5.5); amesAO = vSkin.y;
        amesD = hasDetail > 0.5 ? amesTri(vec2(0.1)) : vec3(0.5);
        { vec2 vp = vec2(vPalm.x * 128.0, vPalm.y * 256.0);
          float vnoise = amesNoise(vec3(vp * 0.08, 1.0));
          amesVein = amesVeins(vp + vec2(amesNoise(vec3(vp * 0.12, 4.0)) - 0.5, amesNoise(vec3(vp * 0.12, 9.0)) - 0.5) * 3.0) * smoothstep(0.3, 0.8, amesDorsal) * smoothstep(0.25, 0.75, vnoise + 0.3) * smoothstep(90.0, 70.0, vp.y); }
        float knuckle = vFinger.w, tip = vSkin.z, fore = vSkin.w;
        float lum = dot(toneColor, vec3(0.299, 0.587, 0.114));
        vec3 tone = toneColor;
        // palm lighter (much lighter for deeper skin tones), back of hand the sampled tone
        vec3 palmTone = mix(tone * vec3(1.10, 1.03, 0.97) + vec3(0.03, 0.02, 0.015), tone * vec3(1.55, 1.32, 1.18) + vec3(0.10, 0.06, 0.05), clamp(1.0 - lum * 1.8, 0.0, 1.0));
        vec3 skinCol = mix(palmTone, tone, smoothstep(0.1, 0.75, amesDorsal));
        skinCol = mix(skinCol, diffuseColor.rgb, hasPhoto * smoothstep(0.2, 0.85, amesDorsal));
        // knuckles and joints redder and a touch darker; fingertips flushed warmer
        skinCol *= mix(vec3(1.0), vec3(0.92, 0.76, 0.74) * mix(1.0, 0.86, 1.0 - lum), clamp(knuckle * 1.05, 0.0, 1.0));
        skinCol = mix(skinCol, skinCol * vec3(1.12, 0.86, 0.83) + vec3(0.03, 0.0, 0.0), tip * 0.75);
        // gentle mottling
        float mot = amesNoise(vRest * 0.35) - 0.5, mot2 = amesNoise(vRest * 1.3 + 7.0) - 0.5;
        skinCol *= 1.0 + mot * 0.09 + mot2 * 0.04;
        skinCol = mix(skinCol, skinCol * vec3(1.04, 0.95, 0.96), smoothstep(0.1, 0.4, mot) * 0.4);
        // veins: a faint blue-green cast under the skin (more visible on fairer skin)
        { vec2 vp = vec2(vPalm.x * 128.0, vPalm.y * 256.0);
          float wv = amesWristVeins(vp) * (1.0 - smoothstep(0.15, 0.55, amesDorsal)) * smoothstep(12.0, -4.0, vp.y);
          float vis = mix(0.07, 0.2, smoothstep(0.08, 0.35, lum));
          skinCol = mix(skinCol, skinCol * vec3(0.80, 0.90, 1.08), clamp((amesVein * 1.2 + wv * 0.8) * vis * 2.2, 0.0, 0.6)); }
        // large-scale mottling from the texture's third channel, finer redness in the furrows
        skinCol *= 1.0 + (amesTri(vec2(0.033)).b - 0.5) * 0.10 * hasDetail;
        skinCol = mix(skinCol, skinCol * vec3(0.97, 0.90, 0.90), (1.0 - amesD.r) * 0.25 * hasDetail);
        diffuseColor.rgb = skinCol;
        float creaseMask; float amesH = amesHeight(creaseMask);
        diffuseColor.rgb *= 1.0 - 0.3 * creaseMask;
        // forearm: fades to nothing, darkening a little first (no cut edge)
        diffuseColor.rgb *= mix(1.0, 0.82, smoothstep(0.15, 0.6, fore));
        diffuseColor.a *= 1.0 - smoothstep(0.32, 0.88, fore);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = amesBump(-vViewPosition, normal, vec2(dFdx(amesH), dFdy(amesH)) * 1.1, faceDirection);   // creases, lines, pores: present, never embossed`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { float creaseR; amesHeight(creaseR);
          float pad = smoothstep(0.5, 0.88, abs(vFinger.z));
          roughnessFactor = mix(0.40, 0.55, smoothstep(0.1, 0.75, vPalm.z));      // palm a little glossier (~0.4), back of the hand ~0.55
          roughnessFactor = mix(roughnessFactor, 0.46, pad * smoothstep(0.3, 1.0, vSkin.z));
          roughnessFactor -= 0.05 * clamp(vFinger.w * 1.2, 0.0, 1.0) * smoothstep(0.1, 0.75, vPalm.z);   // knuckle skin, taut, a touch shinier
          roughnessFactor += 0.08 * creaseR + 0.04 * (amesNoise(vRest * 3.0) - 0.5); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.sheenColor *= mix(0.35, 1.0, smoothstep(0.1, 0.75, vPalm.z));
        material.clearcoat *= mix(0.6, 1.0, smoothstep(0.1, 0.75, vPalm.z)) * (1.0 - 0.6 * (1.0 - amesD.r) * hasDetail);`)
      .replace('#include <lights_fragment_begin>', ShaderChunk.lights_fragment_begin
        .replaceAll('RE_Direct( directLight,', 'amesScatter( directLight, geometryNormal, geometryViewDir ); RE_Direct( directLight,')
        .replace('vec3 geometryPosition', `vec3 amesSSS = vec3(0.0);
          #define amesScatter(dl, n, v) { float ndl = dot(n, dl.direction); \\
            float wrapL = clamp((ndl + 0.55) / 1.55, 0.0, 1.0) - clamp(ndl, 0.0, 1.0); \\
            vec3 H = normalize(dl.direction + n * 0.4); float back = pow(clamp(dot(v, -H), 0.0, 1.0), 3.0); \\
            amesSSS += dl.color * (wrapL * 0.36 + (back * 2.2 + 0.08) * amesThin); }
          vec3 geometryPosition`))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float contact = 0.0;
          for (int i = 0; i < 2; i++) { if (i >= contactCount) break;
            vec3 r = vAmesWorld - contactCentre[i]; float ax = dot(r, contactAxis[i]); float rad = length(r - contactAxis[i] * ax);
            float da = max(abs(ax) - contactSize[i].y, 0.0), dr = rad - contactSize[i].x;
            contact = max(contact, exp(-(da * da + dr * dr) / (2.0 * contactSize[i].z * contactSize[i].z))); }
          float occ = amesAO * (1.0 - 0.55 * contact);
          reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= mix(1.0, occ, 0.8);
          reflectedLight.directDiffuse *= 1.0 - 0.35 * contact;
          vec3 sssTint = vec3(1.0, 0.38, 0.28);
          reflectedLight.directDiffuse += amesSSS * diffuseColor.rgb * sssTint;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * sssTint * amesThin * 0.35 * occ;
          // light passing through the silhouette: thin edges of the fingers and hand glow warm against the background
          float rim = pow(1.0 - clamp(abs(dot(normal, geometryViewDir)), 0.0, 1.0), 2.5);
          reflectedLight.directDiffuse += diffuseColor.rgb * sssTint * rim * (0.18 + 0.7 * amesThin) * occ; }`);
  };
  m.customProgramCacheKey = () => 'ames-real-skin-' + (photo ? 1 : 0) + (detail ? 1 : 0);
  return { material: m, uniforms, tone: toneColor };
}

export function realisticNails(tone: string, env: Texture | null, nail?: string | null) {
  const m = new MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.2, metalness: 0, ior: 1.52, specularIntensity: 0.6,
    clearcoat: 0.75, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.35, transparent: true, side: DoubleSide,
  });
  const toneColor = new Color(tone), nailColor = new Color(nail ?? '#000000');
  m.onBeforeCompile = shader => {
    shader.uniforms.toneColor = { value: toneColor };
    shader.uniforms.nailColor = { value: nailColor }; shader.uniforms.nailSeen = { value: nail ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aNail; varying vec4 vNail; varying vec3 vNailPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNail = aNail; vNailPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 toneColor; uniform vec3 nailColor; uniform float nailSeen; varying vec4 vNail; varying vec3 vNailPos;\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float u = vNail.x, v = vNail.y, free = vNail.z * 4.0, top = vNail.w;
        float lum = dot(toneColor, vec3(0.299, 0.587, 0.114));
        // the bed shows through the plate: tone pushed pink, a little paler toward the sides
        // (colours here are linear light)
        vec3 bed = mix(toneColor * vec3(1.0, 0.76, 0.78), vec3(0.62, 0.24, 0.25), 0.62);
        bed = mix(bed, bed * vec3(1.05, 1.08, 1.08) + 0.02, smoothstep(0.55, 1.0, abs(v)));
        // the customer's own nails, as the capture saw them (plate over bed), when it could
        bed = mix(bed, nailColor * 0.92, 0.55 * nailSeen);
        // lunula: pale half-moon at the base
        float lun = 1.0 - smoothstep(0.85, 1.05, length(vec2(v * 0.9, (u - 0.02) / 0.2)));
        vec3 col = mix(bed, vec3(0.80, 0.70, 0.68), lun * 0.75);
        // free edge: off-white, translucent, with the pale band where it leaves the finger
        float freeEdge = smoothstep(0.0, 0.25, free);
        col = mix(col, vec3(0.86, 0.80, 0.70), freeEdge);
        col = mix(col, vec3(0.93, 0.90, 0.84), (1.0 - smoothstep(0.0, 0.35, abs(free - 0.12))) * 0.5);
        col *= 0.96 + 0.08 * amesNoise(vNailPos * vec3(6.0, 0.6, 6.0));               // faint lengthwise ridges
        col = mix(col * 0.92, col, top);
        // the nail folds: the plate's sides and cuticle tuck under a slightly darker, redder rim of skin
        col *= mix(1.0, 0.86, max(smoothstep(0.8, 1.0, abs(v)), 1.0 - smoothstep(0.0, 0.06, u)) * (1.0 - freeEdge));
        diffuseColor.rgb = col;
        // the plate's sides and cuticle fade into the nail folds: a hard plate edge against the skin read as a torn,
        // dark outline on screen (the plate's rim seen edge-on, and the skin poking through where they meet)
        float fold = smoothstep(1.0, 0.82, abs(v)) * smoothstep(0.0, 0.09, u + freeEdge);
        diffuseColor.a = mix(1.0, 0.62, freeEdge) * fold;              // the free edge is see-through`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h = 0.004 * sin(vNail.y * 26.0 + amesNoise(vNailPos * 2.0) * 2.0);
          normal = amesBump(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)), faceDirection); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.12, 0.03, 0.02) * (1.0 - smoothstep(0.0, 0.3, vNail.z * 4.0));`);
  };
  m.customProgramCacheKey = () => 'ames-real-nail';
  m.userData.tone = toneColor;                                        // live skin-tone changes recolour the nail bed too
  return m;
}
