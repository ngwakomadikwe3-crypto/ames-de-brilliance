// Keep the view on the piece. The studio zooms toward the cursor or the pinch (zoomToCursor), and OrbitControls then
// moves the orbit's centre to where the camera looks. On a necklace that is mostly empty space inside the chain, so
// zooming in again and again carried the centre, and the camera with it, through the loop: the pendant ended up
// behind the camera and the chain was seen from inside, in pieces. Now the orbit centre is kept inside the piece's
// bounds (so a zoom still reaches the pendant at the foot of the loop), and the camera is kept outside them: if a zoom
// or a turn would take it in, it slides back along its line to the centre, keeping the angle. Laid flat (unclasped),
// panning along the line stays free. And the zoom only heads toward the cursor or the fingers when they are on the
// piece: over empty space it comes straight in on the centre.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let source=await readFile(file,'utf8');
if(source.includes('amesViewBounds'))console.log('view bounds: already in');
else{
  const anchor="  const controls = useThree(state => state.controls) as unknown as OrbitControlsImpl | null\n";
  if(!source.includes(anchor))throw Error('Studio controls have changed.');
  const bounds=anchor
    +"  // amesViewBounds: the orbit centre stays on the piece, and the camera never goes inside the piece's bounds\n"
    +"  useEffect(()=>{if(!controls)return;const box=new Box3(),dir=new Vector3(),d=new Vector3();let busy=false\n"
    +"    const hold=()=>{if(busy||controls.enablePan||!pivot.current)return;box.setFromObject(pivot.current);if(box.isEmpty())return\n"
    +"      const t=controls.target,cam=camera.position;d.copy(t).clamp(box.min,box.max).sub(t);t.add(d);cam.add(d)\n"
    +"      box.expandByScalar(.12);if(!box.containsPoint(cam))return\n"
    +"      dir.copy(cam).sub(t);const r=dir.length();if(r<1e-6)return;dir.divideScalar(r);let exit=Infinity\n"
    +"      for(const k of ['x','y','z'] as const){const v=dir[k];if(Math.abs(v)>1e-9)exit=Math.min(exit,((v>0?box.max[k]:box.min[k])-t[k])/v)}\n"
    +"      if(exit>r&&exit<Infinity){cam.copy(t).addScaledVector(dir,exit);busy=true;controls.update();busy=false}}\n"
    +"    // zoom toward the cursor or the fingers only when they are on the piece; over empty space (inside a necklace's loop)\n"
    +"    // the zoom comes straight in on the centre, so the piece never slides out of view\n"
    +"    const el=gl.domElement,ray=new Raycaster(),at=new Vector2(),touch=new Map<number,{x:number;y:number}>();let last=0\n"
    +"    const aim=(x:number,y:number)=>{if(!pivot.current)return;const r=el.getBoundingClientRect();at.set((x-r.left)/r.width*2-1,-((y-r.top)/r.height)*2+1)\n"
    +"      camera.updateMatrixWorld();ray.setFromCamera(at,camera);controls.zoomToCursor=ray.intersectObject(pivot.current,true).length>0}\n"
    +"    const onWheel=(e:WheelEvent)=>aim(e.clientX,e.clientY)\n"
    +"    const onDown=(e:PointerEvent)=>{if(e.pointerType==='touch')touch.set(e.pointerId,{x:e.clientX,y:e.clientY})}\n"
    +"    const onMove=(e:PointerEvent)=>{if(!touch.has(e.pointerId))return;touch.set(e.pointerId,{x:e.clientX,y:e.clientY});const now=performance.now()\n"
    +"      if(touch.size===2&&now-last>90){last=now;const [a,b]=[...touch.values()];aim((a.x+b.x)/2,(a.y+b.y)/2)}}\n"
    +"    const onUp=(e:PointerEvent)=>{touch.delete(e.pointerId)}\n"
    +"    el.addEventListener('wheel',onWheel,{capture:true,passive:true});el.addEventListener('pointerdown',onDown,true);el.addEventListener('pointermove',onMove,true);window.addEventListener('pointerup',onUp,true);window.addEventListener('pointercancel',onUp,true)\n"
    +"    controls.addEventListener('change',hold)\n"
    +"    return()=>{controls.removeEventListener('change',hold);el.removeEventListener('wheel',onWheel,{capture:true});el.removeEventListener('pointerdown',onDown,true);el.removeEventListener('pointermove',onMove,true);window.removeEventListener('pointerup',onUp,true);window.removeEventListener('pointercancel',onUp,true);controls.zoomToCursor=true}},[controls,camera,gl])\n";
  source=source.replace(anchor,bounds);
  await writeFile(file,source);console.log('view bounds: patched');
}
