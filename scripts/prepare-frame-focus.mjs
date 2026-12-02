// Pendant necklaces: frame the design, not the whole chain. A piece may carry an empty with extras ames_focus (its
// size in mm, at the middle of the pendant or riviera); the studio then scales and centres on that box instead of
// the full 42 cm loop, so the pendant fills the view as in a product photograph. Laid flat (unclasped), the line is
// drawn that much smaller again so the whole chain still fits. Pieces without a focus are untouched.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let source=await readFile(file,'utf8');
if(source.includes('amesFrameRatio'))console.log('frame focus: already in');
else{
  const frame="const bounds=new Box3().setFromObject(root), scale=2.6/Math.max(...bounds.getSize(new Vector3()).toArray())\n    root.position.sub(bounds.getCenter(new Vector3()));";
  const focus="const bounds=new Box3().setFromObject(root)\n"
    +"    let amesFrame=bounds;{let f:Object3D|null=null;root.traverse(o=>{if(!f&&typeof o.userData.ames_focus==='number')f=o});"
    +"if(f){root.updateMatrixWorld(true);const o=f as Object3D,size=o.userData.ames_focus*o.getWorldScale(new Vector3()).x;"
    +"amesFrame=new Box3().setFromCenterAndSize(o.getWorldPosition(new Vector3()),new Vector3(size,size,size))}}\n"
    +"    const scale=2.6/Math.max(...amesFrame.getSize(new Vector3()).toArray())\n"
    +"    root.userData.amesFrameRatio=Math.max(...amesFrame.getSize(new Vector3()).toArray())/Math.max(...bounds.getSize(new Vector3()).toArray())\n"
    +"    root.position.sub(amesFrame.getCenter(new Vector3()));";
  const flat="const flatScale=Math.min(1,built.span*1.5/(info.length_mm+16))";
  const flatFocus="const flatScale=Math.min(1,built.span*1.5/(info.length_mm+16))*Math.min(1,built.root.userData.amesFrameRatio??1)";
  if(!source.includes(frame)||!source.includes(flat))throw Error('Studio framing has changed.');
  source=source.replace(frame,focus).replace(flat,flatFocus);
  await writeFile(file,source);console.log('frame focus: patched');
}
