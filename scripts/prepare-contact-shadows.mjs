// Contact shadows (the owner, 20 Dec 2026: "pay attention to detail so that the jewelry really looks hyper realistic").
// Up close nothing in the live view shaded anything beside it: stones looked laid on the metal rather than set in it, and
// so did prongs, links and a watch's hands. Now the piece's depth is drawn first, and each metal (and the white dial) looks
// around itself in it: where a neighbour stands close it loses the room's light and takes on its own colour, as real
// gold does in a corner. Each frame looks in other directions, so the averaged still is smooth. Light that would burn a
// wide face to white is also held back, so bright gold stays gold. Runs after the other studio steps (predev / prebuild).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const engine = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '..');

await writeFile(resolve(engine, 'renderer/ContactShadow.tsx'), `/* written by scripts/prepare-contact-shadows.mjs */
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DepthTexture, DoubleSide, Matrix4, MeshBasicMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget } from 'three'
import type { MeshPhysicalMaterial, PerspectiveCamera, Texture } from 'three'

/** The metals and the stones: what can shade a neighbour. */
export const CONTACT_LAYER = 5
const uniforms = { amesNear: { value: null as Texture | null }, amesLens: { value: new Matrix4() }, amesPixel: { value: new Vector2(1, 1) }, amesReach: { value: 0 }, amesTurn: { value: 0 }, amesLook: { value: 14 } }

/** Gives a metal (or the enamel of a dial) the shade of whatever stands close to it. */
export function contactShade(p: MeshPhysicalMaterial, enamel = false) {
  const before = p.onBeforeCompile.bind(p), key = p.customProgramCacheKey()
  p.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer)
    if (shader.fragmentShader.includes('amesContact(')) return
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', \`uniform sampler2D amesNear; uniform mat4 amesLens; uniform vec2 amesPixel; uniform float amesReach; uniform float amesTurn; uniform float amesLook;
float amesSeen(vec3 q) { vec4 c = amesLens * vec4(q, 1.); vec2 uv = c.xy / c.w * .5 + .5; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return -1e6;
  float d = texture2D(amesNear, uv).r; return d >= .99999 ? -1e6 : -amesLens[3][2] / (d * 2. - 1. + amesLens[2][2]); }
float amesContact(vec3 p, vec3 n, vec3 r) {
  if (amesReach <= 0.) return 1.;
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + amesTurn), shade = 0., total = 0.;
  vec3 side = normalize(abs(n.z) < .9 ? cross(n, vec3(0., 0., 1.)) : cross(n, vec3(1., 0., 0.))), up = cross(n, side);
  for (int i = 0; i < 14; i++) { if (float(i) >= amesLook) break; float f = (float(i) + noise) / amesLook, a = (float(i) * 2.399963) + noise * 6.283185, z = sqrt(1. - f * .92), s = sqrt(f * .92);
    float reach = amesReach * (.18 + .82 * fract(f * 7.31 + noise)) * (mod(float(i), 3.) < 1. ? 2.6 : 1.);
    vec3 q = p + n * amesReach * .05 + (side * cos(a) * s + up * sin(a) * s + n * z) * reach; float seen = amesSeen(q);
    shade += seen > q.z + amesReach * .03 ? smoothstep(0., 1., reach * 1.8 / max(1e-6, seen - p.z)) : 0.; total += 1.; }
  for (int i = 0; i < 5; i++) { float reach = amesReach * (float(i) + .35 + noise) * .75; vec3 q = p + n * amesReach * .06 + r * reach; float seen = amesSeen(q);
    if (seen > q.z + amesReach * .05 && seen - q.z < amesReach * 2.2) { shade += 2.4 * (1. - float(i) / 6.); break; } }
  return clamp(1. - 1.35 * shade / total, 0., 1.);
}
void main() {\`).replace('#include <opaque_fragment>', \`{ float amesOpen = amesContact(-vViewPosition, normal, reflect(normalize(-vViewPosition), normal));
  outgoingLight *= \${enamel ? 'mix(vec3(.42), vec3(1.), amesOpen)' : 'mix(mix(vec3(1.), diffuseColor.rgb, .7) * .24, vec3(1.), amesOpen)'};
  \${enamel ? '' : 'float amesPeak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); vec3 amesHue = diffuseColor.rgb / max(1e-3, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))); outgoingLight = mix(outgoingLight, amesPeak * mix(amesHue, vec3(1.), .45 * smoothstep(2.5, 7., amesPeak)), .8); if (amesPeak > .74) outgoingLight *= (.74 + (amesPeak - .74) * (.30 + .35 * smoothstep(1.8, 3.6, amesPeak))) / amesPeak;'} }
#include <opaque_fragment>\`)
  }
  p.customProgramCacheKey = () => key + (enamel ? '-contact-enamel' : '-contact')
  p.needsUpdate = true
}

/** Draws the piece's depth before each picture, and hands it to the metals. */
export function ContactShadow({ phone = false }: { phone?: boolean }) {
  const { gl, size } = useThree(), dpr = useThree(s => s.viewport.dpr)
  const own = useMemo(() => { const target = new WebGLRenderTarget(1, 1), depth = new DepthTexture(1, 1); depth.type = UnsignedIntType; target.depthTexture = depth
    return { target, plain: new MeshBasicMaterial({ colorWrite: false, side: DoubleSide }), clear: new Color(), focus: new Vector3(), origin: new Vector3(), turn: 0 } }, [])
  useEffect(() => { const k = phone ? .7 : 1; own.target.setSize(Math.max(1, Math.round(size.width * dpr * k)), Math.max(1, Math.round(size.height * dpr * k))) }, [own, size, dpr, phone])
  useEffect(() => () => { own.target.dispose(); own.plain.dispose(); if (uniforms.amesNear.value === own.target.depthTexture) { uniforms.amesNear.value = null; uniforms.amesReach.value = 0 } }, [own])
  useFrame(({ scene, camera, controls }) => {
    const lens = camera as PerspectiveCamera; if (!lens.isPerspectiveCamera) { uniforms.amesReach.value = 0; return }
    const target = gl.getRenderTarget(), mask = camera.layers.mask, alpha = gl.getClearAlpha(), material = scene.overrideMaterial, background = scene.background; gl.getClearColor(own.clear)
    uniforms.amesNear.value = null; camera.updateMatrixWorld(); camera.layers.set(CONTACT_LAYER); scene.overrideMaterial = own.plain; scene.background = null
    gl.setRenderTarget(own.target); gl.clear(); gl.render(scene, camera)
    scene.overrideMaterial = material; scene.background = background; camera.layers.mask = mask; gl.setRenderTarget(target); gl.setClearColor(own.clear, alpha)
    own.focus.copy((controls as unknown as { target?: Vector3 } | null)?.target ?? own.origin)
    uniforms.amesNear.value = own.target.depthTexture; uniforms.amesLens.value.copy(lens.projectionMatrix)
    uniforms.amesReach.value = .02 * 2 * camera.position.distanceTo(own.focus) * Math.tan(lens.fov * Math.PI / 360)
    own.turn++; uniforms.amesLook.value = phone ? 8 : 14; uniforms.amesTurn.value = phone ? 0 : own.turn * .618034 % 1
  }, 0)
  return null
}
`);

async function patch(rel, swaps) {
  const file = resolve(engine, rel); let s = await readFile(file, 'utf8');
  for (const [from, to] of swaps) { if (s.includes(to)) continue; if (!s.includes(from)) throw Error(`contact shadows: ${rel} has changed: ` + from.slice(0, 70)); s = s.replace(from, () => to); }
  await writeFile(file, s); console.log(`contact shadows ${rel}: in`);
}
await patch('renderer/PhysicalStudioScene.tsx', [
  ["import { StudioBloom } from './StudioBloom'\n", "import { StudioBloom } from './StudioBloom'\nimport { ContactShadow } from './ContactShadow'\n"],
  ['    <AdaptiveSharpness interacting', '    <ContactShadow phone={phone}/>\n    <AdaptiveSharpness interacting'],
]);
const MODEL = 'jewelry/PhysicalStudioModel.tsx', star = "import { STAR_LAYER } from '../renderer/StudioBloom'\n";
await patch(MODEL, [
  [star, star + "import { CONTACT_LAYER, contactShade } from '../renderer/ContactShadow'\n"],
  ["  p.customProgramCacheKey=()=>'ames-polish'\n  p.needsUpdate=true\n", "  p.customProgramCacheKey=()=>'ames-polish'\n  contactShade(p)   /* amesContact */\n"],
  ["p.customProgramCacheKey=()=>'ames-dial-depth-'+thin+k\n", "p.customProgramCacheKey=()=>'ames-dial-depth-'+thin+k;contactShade(p,true)\n"],
  ["/* amesChain */if(photo){", `/* amesChain */if(photo){root.traverse(o=>{if(!(o instanceof Mesh)||Array.isArray(o.material))return;const p=o.material as MeshPhysicalMaterial;if(p.metalness>=.9||p.transmission||o.layers.isEnabled(STAR_LAYER)||/diamond|stone|gem/i.test(p.name))o.layers.enable(CONTACT_LAYER);
      // satin metal (the bangle, the watch links) was still in an even white tent and burned to cream: the same room, seen through its satin
      if(p.isMeshPhysicalMaterial&&p.metalness>=.9&&!p.transmission&&assignment.materials.includes(p)&&!p.userData.amesSatin&&/brushed|satin|matte|frosted|hammered/i.test(p.name)){p.userData.amesSatin=true
        if(/brushed|satin/i.test(p.name)){const white=p.color.r-p.color.b<.2;p.envMap=white?studio.photoWhite:studio.photoMetal;p.envMapIntensity=white?1.1:1.05;p.roughness=.24}
        contactShade(p)}});`],
]);
