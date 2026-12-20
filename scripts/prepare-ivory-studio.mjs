// The live view's metal sees the same set as the Boutique's photographs (scripts/blender/photo_tiles.py, studio_light):
// a pale table, a large softbox overhead, a tall light at each side and narrow dark gaps between them. The studio before
// it had a black card low in front and a near-black table, so every flat face and underside went brown or black (the
// owner, 19 Dec 2026: "hyper realistic ... something that can be bought from a store"). The earlier studio stays in the file, unused, so the steps that shape it can run again.
// Runs on every install, after the other studio steps (predev / prebuild).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const file = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '../renderer/createStripStudioEnvironment.ts');
let s = await readFile(file, 'utf8');
const START = '\n/* amesIvoryStudio', call = /return (?:photo|ivory)Studio\(gl, profile === 'photo-white'\)/;
if (s.includes(START)) s = s.slice(0, s.indexOf(START));
if (!call.test(s)) throw Error('The photo studio has changed.');
s = s.replace(call, "return ivoryStudio(gl, profile === 'photo-white')") + `
/* amesIvoryStudio (scripts/prepare-ivory-studio.mjs) */
function ivoryStudio(gl: WebGLRenderer, white = false): { texture: Texture; dispose: () => void } {
  const scene = new Scene(), disposables: { dispose: () => void }[] = []
  const geometry = new SphereGeometry(20, 288, 144), material = new MeshBasicMaterial({ vertexColors: true, side: BackSide, toneMapped: false })
  const p = geometry.getAttribute('position'), colours = new Float32Array(p.count * 3), rad = Math.PI / 180
  const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (lo: number, hi: number, x: number) => { const t = clamp((x - lo) / (hi - lo)); return t * t * (3 - 2 * t) }
  for (let i = 0; i < p.count; i++) {
    const A = -Math.atan2(p.getX(i), p.getZ(i)) / rad + 18, E = Math.asin(Math.max(-1, Math.min(1, p.getY(i) / 20))) / rad
    const box = (a0: number, e0: number, w: number, h: number, soft: number) => Math.pow(clamp((1 - Math.max(Math.abs(((A - a0 + 540) % 360 + 360) % 360 - 180) / w, Math.abs(E - e0) / h)) / soft), 1.5)
    let L = E < 0 ? .13 + .70 * ease(-62, -6, E) * (.62 + .38 * Math.cos((A + 35) * rad)) : (white ? .17 : .20) + .34 * ease(-5, 70, E)
    L *= (1 - .80 * box(-28, 12, 9, 34, .5)) * (1 - .82 * box(74, 8, 10, 40, .5)) * (1 - .8 * box(-112, 8, 13, 38, .5)) * (1 - .75 * box(160, 12, 16, 34, .5))
    L += 4.6 * box(-62, 34, 21, 30, .55) + 2.6 * box(40, 30, 16, 34, .7) + 1.7 * box(112, 24, 15, 32, .6) + 2 * box(-158, 34, 20, 24, .6) + 5 * ease(56, 80, E) * (.75 + .25 * Math.cos((A + 60) * rad))
    if (white) {
      // white metal has no colour to show it is metal, only contrast: a dim room, a few soft lights, deep gaps
      L = E < 0 ? .15 + .66 * ease(-64, -10, E) * (.66 + .34 * Math.cos((A + 35) * rad)) : .13 + .26 * ease(0, 70, E)
      L *= (1 - .84 * box(-28, 8, 11, 42, .5)) * (1 - .84 * box(74, 4, 12, 46, .5)) * (1 - .82 * box(-112, 4, 15, 44, .5)) * (1 - .78 * box(160, 8, 18, 40, .5))
      L += 1.1 * box(8, -30, 13, 24, .8) + .9 * box(-66, -34, 12, 24, .8) + .9 * box(118, -32, 14, 24, .8)     // light kicked up off the table in strips, so a band's underside has lines, not one tone
      L += 2.7 * box(-62, 30, 15, 32, .7) + 1.8 * box(40, 26, 13, 36, .8) + 1.3 * box(112, 22, 12, 34, .7) + 1.5 * box(-158, 30, 15, 26, .7) + 2.6 * ease(60, 84, E) * (.7 + .3 * Math.cos((A + 60) * rad))
    }
    if (!white) {
      // yellow and rose gold (20 Dec 2026): the even room made them mustard and salmon paint. The same lights as the white metals' room,
      // with the gaps left a little lighter, so gold falls to deep amber and never to brown or black
      L = E < 0 ? .17 + .64 * ease(-64, -10, E) * (.62 + .38 * Math.cos((A + 35) * rad)) : .14 + .30 * ease(0, 70, E)
      L *= (1 - .66 * box(-28, 8, 11, 42, .5)) * (1 - .62 * box(74, 4, 12, 46, .5)) * (1 - .66 * box(-112, 4, 15, 44, .5)) * (1 - .72 * box(160, 8, 18, 40, .5))
      L += 1.5 * box(8, -30, 12, 24, .8) + 1.2 * box(-66, -34, 11, 24, .8) + 1.2 * box(118, -32, 13, 24, .8)
      L += 4.2 * box(-62, 32, 15, 30, .7) + 2.6 * box(40, 28, 12, 34, .8) + 1.8 * box(112, 24, 12, 32, .7) + 2 * box(-158, 32, 15, 25, .7) + 4 * ease(58, 82, E) * (.7 + .3 * Math.cos((A + 60) * rad))
    }
    colours.set(E < 0 && !white ? [L * 1.03, L, L * .95] : [L, L, L], i * 3)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3)); scene.add(new Mesh(geometry, material)); disposables.push(geometry, material)
  const generator = new PMREMGenerator(gl), target: WebGLRenderTarget = generator.fromScene(scene, 0.02)
  generator.dispose(); disposables.forEach(d => d.dispose())
  return { texture: target.texture, dispose: () => target.dispose() }
}
`;
await writeFile(file, s); console.log('ivory studio: patched');

// White gold was cream and rose gold salmon in the brighter set: white gold is a polished silver-white. A coloured stone looked out on one blank grey floor, which lay over its table as a flat
// film: it now sees the diamonds' room of bright lights and dark gaps, with its colour a little deeper.
const model = resolve(dirname(file), '../jewelry/PhysicalStudioModel.tsx'); let m = await readFile(model, 'utf8');
const swap = (from, to) => { if (m.includes(to)) return; if (!m.includes(from)) throw Error('The live model has changed: ' + from.slice(0, 60)); m = m.replace(from, to); };
const MARK = '/* amesIvoryLook */', anchor = '/** Hand polish: a real polished surface', old = m.indexOf(MARK);
if (old >= 0) m = m.slice(0, old) + m.slice(m.indexOf('\n', old) + 1);
if (!m.includes(anchor)) throw Error('The live model has changed: the photographic look.');
m = m.replace(anchor, MARK + ' Object.assign(PHOTO,{whiteIntensity:1.22,gemDistance:1.5,gemHeadShadow:.35,gemSpecular:.08,gemLight:2.5})\n' + anchor);
m = m.replace('PHOTO.metalIntensity)*(rose?1.08:1);', 'PHOTO.metalIntensity)*(rose?1.5:1);');   // an engine an earlier version patched
swap('PHOTO.metalIntensity)*(rose?1.5:1);', 'PHOTO.metalIntensity)*(rose?.98:1);');
swap("source,id.includes('diamond')?studio.diamond:studio.environment,", "source,id.includes('diamond')||photo?studio.diamond:studio.environment,");
m = m.replace(/setRGB\((?:\.96,\.47,\.36|\.95,\.56,\.44|\.94,\.53,\.36|\.90,\.49,\.39|\.92,\.53,\.385)\)/g, 'setRGB(.92,.53,.385)');   // 18K rose: a deep copper-pink gold, not salmon or orange
m = m.replace(/setRGB\(\.93,(?:\.89,\.81|\.935,\.94)\)/g, 'setRGB(.885,.875,.855)');   // white gold: a polished silver-white metal, a breath warmer than platinum; never cream, never paper white (the owner, 20 Dec 2026)
// the watch's white dial is enamel, not metal: in the dimmer room of the white metals it keeps the light it had
swap('p.envMap=studio.photoWhite;p.envMapIntensity=.95;p.roughness=.5;', 'p.envMap=studio.photoWhite;p.envMapIntensity=1.5;p.roughness=.5;');
// A chain is wire a millimetre thick: on screen a link is a few pixels wide, its bright and dark lines blend into
// one flat colour, and it read as plastic (the owner, 20 Dec 2026: "why des white gold look like that"). Its links get their own
// copy of the metal, darker where the wire turns away (as links shade one another), lit from one side, with more contrast.
const C0 = '/* amesChain */', C1 = '/* /amesChain */', loop = 'amesMicroPolish(p,root)}';
m = m.replace(/\n?\/\* amesChain \*\/[\s\S]*?\/\* \/amesChain \*\//g, '');
if (m.split(loop).length !== 2) throw Error('The photographic metal loop has changed.');
m = m.replace(loop, () => loop + '\n' + C0 + `if(photo){const wires=new Map<MeshPhysicalMaterial,MeshPhysicalMaterial>()
      root.traverse(object=>{if(!(object instanceof Mesh)||Array.isArray(object.material)||!/oval link|cable chain|fine chain|box link|chain metal|hinge|(^| )chain( |$)/i.test((object.name+' '+object.geometry.name+' '+(object.parent?.name??'')).replace(/_/g,' ')))return
        const p=object.material as MeshPhysicalMaterial
        if(!assignment.materials.includes(p)||(p.envMap!==studio.photoWhite&&p.envMap!==studio.photoMetal))return
        let w=wires.get(p)
        if(!w){w=p.clone();w.userData={...p.userData,amesPolish:false};amesMicroPolish(w,root);const polish=w.onBeforeCompile.bind(w)
          w.onBeforeCompile=(shader,renderer)=>{polish(shader,renderer);if(shader.fragmentShader.includes('amesWire'))return
            shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','{float amesWire=saturate(dot(normal,normalize(vViewPosition)));float amesLit=smoothstep(-.35,.75,dot(normal,normalize(vec3(-.55,.75,.12))));outgoingLight*=mix(.2,1.,smoothstep(.15,.9,amesWire))*mix(.42,1.,amesLit);outgoingLight*=pow(max(dot(outgoingLight,vec3(.3,.6,.1)),1e-4)/.45,.25);}\\n#include <opaque_fragment>')}
          w.customProgramCacheKey=()=>'ames-wire';materials.push(w);wires.set(p,w)}
        object.material=w})}` + C1);
// The white dial was one even disc. It sits in a well: the rim shades it on the side the light comes from, and the lacquer
// falls away gently across its face.
const dial = /diffuseColor\.rgb\*=mix\(1\.,\.62,smoothstep\(\.66,1\.,amesR\)\)[^;]*;/;
if (!dial.test(m)) throw Error('The watch dial has changed.');
m = m.replace(dial, () => "diffuseColor.rgb*=mix(1.,.62,smoothstep(.66,1.,amesR))*mix(1.,.80,smoothstep(-.9,1.1,dot(vec2(vAmesDial.'+w[0]+',vAmesDial.'+w[1]+'),vec2(.5,-.8))))*mix(1.,.66,smoothstep(.74,1.12,pow(pow(abs(vAmesDial.'+w[0]+'-.10),'+k+')+pow(abs(vAmesDial.'+w[1]+'+.16),'+k+'),1./'+k+')));");
m = m.replace("/square/i.test(url)?'8.':'2.'", "/square|W5/i.test(url)?'8.':'2.'");   // the rectangular watch (W5) is shaded by its own straight rim, not an oval
await writeFile(model, m);

// Light that runs straight through a coloured stone and out of its back meets the setting it sits in, not an open room:
// seen as a bright even floor it made a flat grey window across the table. It now falls into the shade of the setting.
const gem = resolve(dirname(file), '../materials/PhysicalStudioGem.ts'); let g = await readFile(gem, 'utf8');
const room = 'float head = smoothstep(.87, .975, dot(d, toEye)) * amesHeadShadow;', seat = room + ' if (amesFire < .5) head = max(head, .66 * smoothstep(.1, .7, -dot(d, toEye))); /* amesSeat */';
if (!g.includes('/* amesSeat */')) { if (!g.includes(room)) throw Error('The stone shader has changed.'); await writeFile(gem, g.replace(room, seat).replace("ames-physical-bvh-v9-", "ames-physical-bvh-v10-")); }
