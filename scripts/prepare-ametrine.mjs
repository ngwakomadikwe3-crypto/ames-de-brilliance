// Two-colour Ametrine (Dec 2026). Ametrine is amethyst and citrine grown in one crystal: purple at one end of the
// stone, gold at the other. The studio traces light through each stone and darkens it by the stone's one body colour
// over the distance travelled; this teaches that tracer two colour zones. The boundary is a plane across the middle
// of the stone's length (found from its own shape, so it holds for the loose stone and for one set in a piece). Each
// point of the stone's face shows the colour of the zone it sits in (light bounced through the other half mixed both
// ends into peach), with a soft blend across the middle as natural zoning has. Every other stone has the zone
// switched off (a plane nothing reaches), so their light is exactly as before. The stone stays one closed volume (the earlier idea, two meshes, left each half
// open: light leaked out through the cut, and the halves showed a grey band).
// Runs on every install after the other engine patches (predev/prebuild). Checks each text it changes.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'..','materials/PhysicalStudioGem.ts');
let s=await readFile(file,'utf8');
if(s.includes('amesZoneAbsorption')){console.log('ametrine: already in');process.exit(0)}
const swaps=[
  ["import { Color, Matrix4, MeshPhysicalMaterial, Vector3 } from 'three'","import { Color, Matrix4, MeshPhysicalMaterial, Vector3, Vector4 } from 'three'"],
  // the zones, worked out from the stone's own shape
  ["  const uniforms = {\n    amesBvh: { value: bvh },",
   `  // two-colour stones (Ametrine): the boundary across the middle of the stone's length, and the second zone's colour
  const amesZoneOn = id === 'stone-ametrine', amesZoneAlongX = size.x >= size.z, amesZoneCentre = geometry.boundingBox!.getCenter(new Vector3())
  const amesZone = amesZoneOn ? new Vector4(amesZoneAlongX ? 1 : 0, 0, amesZoneAlongX ? 0 : 1, amesZoneAlongX ? amesZoneCentre.x : amesZoneCentre.z) : new Vector4(0, 0, 0, 1)
  // a clear golden citrine (the citrine stone's own deep orange read salmon beside the purple)
  const amesZoneAbsorption = new Color(amesZoneOn ? '#f0b432' : '#ffffff')
  const uniforms = {
    amesZone: { value: amesZone }, amesZoneAbsorption: { value: amesZoneAbsorption },
    amesZoneSoft: { value: Math.max(size.x, size.z) * .07 },   // the blend across the middle: 7% of the stone's length
    amesBvh: { value: bvh },`],
  ["      uniform float amesRoomGain;\n","      uniform float amesRoomGain;\n      uniform vec4 amesZone;\n      uniform vec3 amesZoneAbsorption;\n      uniform float amesZoneSoft;\n"],
  // each run of light through the stone, split at the zone boundary
  ["          throughput *= pow(max(absorption,vec3(.0001)),vec3(travel/max(distanceScale,.000001)));",
   `          float amesIn=smoothstep(-amesZoneSoft,amesZoneSoft,dot(amesZone.xyz,amesLocalPosition)-amesZone.w);
          throughput *= pow(max(mix(absorption,amesZoneAbsorption,amesIn),vec3(.0001)),vec3(travel/max(distanceScale,.000001)));`],
  // the faint body colour seen on the surface follows the zone too
  ["      totalDiffuse = (transmitted + 0.055 * attenuationColor) * (1.-faceF);",
   "      vec3 amesTint = mix(attenuationColor, amesZoneAbsorption, smoothstep(-amesZoneSoft, amesZoneSoft, dot(amesZone.xyz, amesLocalPosition) - amesZone.w));\n      totalDiffuse = (transmitted + 0.055 * amesTint) * (1.-faceF);"],
  // the shader's code changed: a new program, not one cached from before
  ["material.customProgramCacheKey = () => `ames-physical-bvh-v8-","material.customProgramCacheKey = () => `ames-physical-bvh-v9-"],
];
for(const [a,b] of swaps){if(!s.includes(a))throw Error('ametrine: PhysicalStudioGem has changed: '+a.slice(0,80));s=s.replace(a,b)}
await writeFile(file,s);console.log('ametrine: patched');
