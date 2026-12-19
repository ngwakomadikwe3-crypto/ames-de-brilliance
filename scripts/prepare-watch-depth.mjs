// Watches with depth, on their own and inside the Watch Roll (the owner, 18 Dec 2026: hyper-realistic, never toyish).
// A white dial and white-gold bracelet in an evenly bright tent burn out to one flat white. Now a watch's white metal
// reflects the same dark room with soft cards as the rings (bright strips to deep greys), brushed links stay satin, and
// a lacquer dial is a glossy off-white that falls into shade under its rim. Coloured golds are untouched.
// Runs on every install, after prepare-metal-sides (predev / prebuild).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const file = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '../jewelry/PhysicalStudioModel.tsx');
let s = await readFile(file, 'utf8');
const START = '    /* amesWatchDepth', END = '    /* /amesWatchDepth */\n', at = "    if(root.getObjectByName('Solitaire_diamond') ||";
if (s.includes(START)) s = s.slice(0, s.indexOf(START)) + s.slice(s.indexOf(END) + END.length);
if (!s.includes(at)) throw Error('The studio model has changed.');
s = s.replace(at, `    /* amesWatchDepth (scripts/prepare-watch-depth.mjs) */
    const carriesWatch=hands.length>0||!!root.getObjectByName('Staged watches')||!!root.getObjectByName('Staged_watches')
    if(carriesWatch)root.traverse(object=>{
      if(!(object instanceof Mesh)||Array.isArray(object.material))return
      let p=object.material as MeshPhysicalMaterial
      if(!assignment.materials.includes(p)||p.transmission||p.userData.amesWatchDepth)return
      const lacquer=/lacquer dial|enamel dial|white lacquer/i.test(p.name)&&!p.map
      if(!p.isMeshPhysicalMaterial){if(!lacquer)return   // lacquer needs a clear coat, which only the physical material has
        p=new MeshPhysicalMaterial({name:p.name,color:p.color.clone(),side:p.side,metalness:0});object.material=p;materials.push(p)}
      const c=p.color
      if(lacquer){
        p.userData.amesWatchDepth=true
        c.multiplyScalar(.9);p.envMap=studio.photoWhite;p.envMapIntensity=.95;p.roughness=.5;p.clearcoat=.85;p.clearcoatRoughness=.06
        if(/dial/i.test(p.name)){
          object.geometry.computeBoundingBox();const b=object.geometry.boundingBox!,mid=b.getCenter(new Vector3()),half=b.getSize(new Vector3()).multiplyScalar(.5)
          const thin=half.x<half.y&&half.x<half.z?0:half.y<half.z?1:2,k=/square/i.test(url)?'8.':'2.',w=[0,1,2].filter(i=>i!==thin).map(i=>'xyz'[i])
          p.onBeforeCompile=shader=>{
            shader.uniforms.amesMid={value:mid};shader.uniforms.amesHalf={value:half}
            shader.vertexShader='varying vec3 vAmesDial;uniform vec3 amesMid,amesHalf;\\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nvAmesDial=(position-amesMid)/max(amesHalf,vec3(1e-6));')
            shader.fragmentShader='varying vec3 vAmesDial;\\n'+shader.fragmentShader.replace('#include <color_fragment>',
              '#include <color_fragment>\\nvec2 amesD=abs(vec2(vAmesDial.'+w[0]+',vAmesDial.'+w[1]+'));float amesR=pow(pow(amesD.x,'+k+')+pow(amesD.y,'+k+'),1./'+k+');diffuseColor.rgb*=mix(1.,.62,smoothstep(.66,1.,amesR));')
          }
          p.customProgramCacheKey=()=>'ames-dial-depth-'+thin+k
        }
        p.needsUpdate=true;return
      }
      if(p.metalness<.9||c.r-c.b>.2||c.r<.4)return
      p.userData.amesWatchDepth=true
      const brushed=/brushed|satin/i.test(p.name)
      p.envMap=studio.photoWhite;p.envMapIntensity=brushed?.3:1.2;p.roughness=brushed?.36:Math.max(.06,Math.min(p.roughness,.09))
    })
    // a line of set stones (tennis bracelet, rivière): flat link tops all faced one bright card and burned to white, so
    // the stones had nothing to stand out against. The settings sit a stop and a half down; the stones keep their light.
    root.traverse(object=>{
      if(!(object instanceof Mesh)||Array.isArray(object.material)||!/link.setting/i.test(object.name))return
      const p=object.material as MeshPhysicalMaterial,c=p.color
      if(!p.isMeshPhysicalMaterial||p.metalness<.9||c.r-c.b>.2||c.r<.4||p.userData.amesWatchDepth)return
      p.userData.amesWatchDepth=true;p.envMapIntensity=.36;p.roughness=.14;c.multiplyScalar(.9)
    })
    /* /amesWatchDepth */
${at}`);
await writeFile(file, s); console.log('watch depth: patched');
