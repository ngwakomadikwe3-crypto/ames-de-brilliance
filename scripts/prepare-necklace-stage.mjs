// Every necklace on its stand (the owner, 24 Dec 2026). The shop's src/lib/necklace-stage lays a necklace on a velvet neck
// form and works out how it lies open on a pad; here the engine asks for that while it builds the piece, frames the front
// of the necklace instead of cutting it off, opens it along one smooth path, and lets it sway instead of turning its back.
// Runs on every install after prepare-real-diamond (predev / prebuild). Idempotent; stops the build if the engine changed.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const engine = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '..');
async function patch(rel, swaps) {
  const file = resolve(engine, rel); let s = await readFile(file, 'utf8');
  if (s.includes('amesStage')) { console.log(`necklace stage ${rel}: already in`); return; }
  for (const [a, b] of swaps) { if (s.split(a).length !== 2) throw Error(`necklace stage: ${rel} has changed: ` + a.slice(0, 80)); s = s.replace(a, () => b); }
  await writeFile(file, s); console.log(`necklace stage ${rel}: patched`);
}
await patch('jewelry/PhysicalStudioModel.tsx', [
  ['const STUDIO_CUTS = new Set', `type AmesPose = { p: Vector3; q: Quaternion; out: Vector3 }
/** The shop's stand for a necklace (src/lib/necklace-stage), when the page has one. */
type AmesStage = { open: Map<number, AmesPose> | null; frame: Box3; openFrame: Box3 | null; mount(): void; show(p: number): void; shadow(gl: import('three').WebGLRenderer, scene: import('three').Scene, layer: number): void; dispose(): void }
/** How much smaller a piece must be drawn to stay whole in a square picture at three-quarter, all the way round: 1 = not at all. */
function amesWhole(root: Object3D, box: Box3, scale: number) {
  const c = box.getCenter(new Vector3()), pts: number[] = [], v = new Vector3(); root.updateMatrixWorld(true)
  root.traverse(o => { const m = o as Mesh, a = m.isMesh ? m.geometry?.getAttribute('position') : null; if (!a) return; const step = Math.max(1, Math.floor(a.count / 160))
    for (let i = 0; i < a.count; i += step) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).sub(c).multiplyScalar(scale); pts.push(v.x, v.y, v.z) } })
  const view = cameraFraming('three_quarter'), tan = Math.tan(DIAMOND_CALIBRATION.camera.fov * Math.PI / 360) * .95, sin = Math.sin(view.phi), cos = Math.cos(view.phi)
  let k = 1
  for (let turn = 0; turn < 8; turn++) { const a = view.theta + turn * Math.PI / 4, sa = Math.sin(a), ca = Math.cos(a)
    for (let i = 0; i < pts.length; i += 3) { const x = pts[i], y = pts[i + 1], z = pts[i + 2], near = (x * sa + z * ca) * sin + y * cos, across = Math.abs(x * ca - z * sa), up = Math.abs(y * sin - (x * sa + z * ca) * cos)
      k = Math.min(k, view.radius * tan / Math.max(1e-6, Math.max(across, up) + near * tan)) } }
  return k
}
const STUDIO_CUTS = new Set`],
  ["import {Spherical} from 'three'\n", "import {Spherical} from 'three'\nimport { cameraFraming } from '../renderer/cameraFraming'\nimport { DIAMOND_CALIBRATION } from '../calibration'\n"],
  ['    const bounds=new Box3().setFromObject(root)\n', `    const amesStage=(globalThis as unknown as {amesStageNecklace?:(root:Object3D)=>AmesStage|null}).amesStageNecklace?.(root)??null
    const bounds=amesStage?amesStage.frame.clone().applyMatrix4(root.matrixWorld):new Box3().setFromObject(root)\n`],
  ["{let f:Object3D|null=null;root.traverse(o=>{if(!f&&typeof o.userData.ames_focus==='number')f=o});", "{let f:Object3D|null=null;if(!amesStage)root.traverse(o=>{if(!f&&typeof o.userData.ames_focus==='number')f=o});"],
  // the whole piece stays in the picture however it is turned: a tall cluster, a signet or a pair of studs ran off the
  // edge at three-quarter. Only a piece that would run off is drawn smaller; every other keeps its size.
  ['    const scale=2.6/Math.max(...amesFrame.getSize(new Vector3()).toArray())\n', '    const scale=2.6/Math.max(...amesFrame.getSize(new Vector3()).toArray())*(amesStage||amesFrame!==bounds?1:amesWhole(root,bounds,2.6/Math.max(...bounds.getSize(new Vector3()).toArray())))\n'],
  ['    return {root,updateJoints,', '    amesStage?.mount()\n    return {amesStage,root,updateJoints,'],
  ['  useEffect(()=>()=>{const drop=()=>{built.materials', '  useEffect(()=>()=>{const drop=()=>{built.amesStage?.dispose();built.materials'],
  ['    const flatScale=Math.min(1,', `    const laid=built.amesStage?.open?built.amesStage:null,widest=(b:Box3)=>Math.max(...b.getSize(new Vector3()).toArray())
    const flatScale=laid?widest(laid.frame)/widest(laid.openFrame!):Math.min(1,`],
  ['    const unroll=(q:number)=>{\n', `    const fromFront=laid?(()=>{const low=links.reduce((a,l)=>{const y=laid.open!.get(l.order)!.p;return !a||l.object.getWorldPosition(new Vector3()).y<a.y?{y:l.object.getWorldPosition(new Vector3()).y,o:l.order,p:y}:a},null as null|{y:number;o:number;p:Vector3})!.o
      return links.map(l=>Math.min(1,Math.abs(l.order-low)/(links.length/2)))})():[]
    const unroll=(q:number)=>{
      // a necklace goes from its neck form to its pad along one path: every link lifts off, travels and is set down, the front first
      if(laid){links.forEach((l,i)=>{const o=laid.open!.get(l.order)!,t=ease(Math.min(1,Math.max(0,q*1.3-.3*fromFront[i])))
        l.object.position.lerpVectors(l.p,o.p,t).addScaledVector(o.out,Math.sin(t*Math.PI));l.object.quaternion.slerpQuaternions(l.q,o.q,t)});return}\n`],
  ["      el.dataset.amesBraceletState=p>=1?'flat'", `      if(laid){laid.show(p);amesShade.current=true;if(pivot.current){const u=pivot.current.userData;u.amesSway=p>=1?.12:.42;if(p>=1){u.amesHeld??=u.amesPhase??0;u.amesPhase=0}else if(p<=0&&u.amesHeld!==undefined){u.amesPhase=u.amesHeld;delete u.amesHeld}}}
      el.dataset.amesBraceletState=p>=1?'flat'`],
  ['toT.divideScalar(links.length||1);apply(from)', 'toT.divideScalar(links.length||1);if(laid)toT=laid.openFrame!.getCenter(new Vector3()).applyMatrix4(built.root.matrixWorld);apply(from)'],
  ['duration=Math.max(1,1700*Math.abs(target-from))\n      curl=0', 'duration=Math.max(1,(laid?2300:1700)*Math.abs(target-from))\n      curl=0'],
  ['  const flatProgress=useRef(0),reapply', `  // The necklace's shadow is drawn again whenever its links have moved.
  const amesShade=useRef(true)
  useEffect(()=>{amesShade.current=true;if(pivot.current){if(built.amesStage)pivot.current.userData.amesSway=.42;else delete pivot.current.userData.amesSway}},[built])
  useFrame(()=>{if(!built.amesStage||!amesShade.current||!built.root.visible)return;amesShade.current=false;built.amesStage.shadow(gl,stageScene,CONTACT_LAYER)})
  const flatProgress=useRef(0),reapply`],
  ['if(pinned>=0&&p===0)return', 'if((pinned>=0&&p===0)||built.amesStage)return   // a necklace on its stand is turned, not folded'],
  ["    {!gl.domElement.closest('[data-ring-photo]') && <StudioStage", "    {!built.amesStage && !gl.domElement.closest('[data-ring-photo]') && <StudioStage"],
]);
await patch('renderer/useControlledTurntable.ts', [
  ["p.rotation.order='YXZ';p.rotation.y+=yaw;", "p.rotation.order='YXZ';/* amesStage: a necklace on its form sways, its front always in view */const sway=p.userData.amesSway as number|undefined;if(sway){const at=(p.userData.amesPhase as number|undefined)??0,next=at+Math.abs(yaw)*1.15;p.userData.amesPhase=next;p.rotation.y+=sway*(Math.sin(next)-Math.sin(at));invalidate();return}p.rotation.y+=yaw;"],
]);
