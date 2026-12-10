// The polished metals' surface in the photographic finish: a fine, uneven polish instead of a mathematically perfect
// mirror. Real polished gold and platinum vary slightly in gloss across the surface (polishing marks, the way the metal
// was worked), which breaks each reflection very slightly; a perfect mirror is what reads as chrome or plastic. As the
// metal-material videos do with a roughness map: roughness varies +-14% around the house value in a fine 3D noise sized
// to the piece (features about 1/260 of its size: under 0.1 mm on a ring, too fine to read as a pattern). Runs on every install (predev/prebuild).
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let s=await readFile(file,'utf8');
if(s.includes('amesMicroPolish'))console.log('metal polish: already in');
else{
  const a="p.envMap=white?studio.photoWhite:studio.photoMetal;p.envMapIntensity=PHOTO.metalIntensity*(rose?1.5:1);p.roughness=Math.min(p.roughness,PHOTO.metalRoughness)}";
  if(!s.includes(a))throw Error('The photographic metal loop has changed.');
  s=s.replace(a,"p.envMap=white?studio.photoWhite:studio.photoMetal;p.envMapIntensity=PHOTO.metalIntensity*(rose?1.5:1);p.roughness=Math.min(p.roughness,PHOTO.metalRoughness);amesMicroPolish(p,root)}");
  s+=`
/** A fine, uneven polish (see scripts/prepare-metal-polish.mjs): roughness varies in a 3D value noise sized to the piece. */
function amesMicroPolish(p:MeshPhysicalMaterial,root:Object3D){
  if((p.userData as {amesPolish?:boolean}).amesPolish)return
  p.userData.amesPolish=true
  const size=new Box3().setFromObject(root).getSize(new Vector3()).length()||1
  const freq=260/size
  const previous=p.onBeforeCompile.bind(p)
  p.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer)
    shader.uniforms.amesPolishFreq={value:freq}
    if(shader.fragmentShader.includes('amesNoise'))return     // already polished (a shared or re-run shader)
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\\nvarying vec3 vAmesPolishPos;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\\nvAmesPolishPos=(modelMatrix*vec4(transformed,1.0)).xyz;')
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',\`#include <common>
varying vec3 vAmesPolishPos;
uniform float amesPolishFreq;
float amesHash(vec3 q){q=fract(q*.3183099+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}
float amesNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(amesHash(i),amesHash(i+vec3(1,0,0)),f.x),mix(amesHash(i+vec3(0,1,0)),amesHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(amesHash(i+vec3(0,0,1)),amesHash(i+vec3(1,0,1)),f.x),mix(amesHash(i+vec3(0,1,1)),amesHash(i+vec3(1,1,1)),f.x),f.y),f.z);}\`)
      .replace('#include <roughnessmap_fragment>',\`#include <roughnessmap_fragment>
{vec3 q=vAmesPolishPos*amesPolishFreq;float n=amesNoise(q)*.65+amesNoise(q*2.7+7.1)*.35;
 roughnessFactor=clamp(roughnessFactor*(.86+.28*n),.03,1.);}\`)
  }
  p.customProgramCacheKey=()=>'ames-polish'
  p.needsUpdate=true
}
`;
  await writeFile(file,s);console.log('metal polish: patched');
}
