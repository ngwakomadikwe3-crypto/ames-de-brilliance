// A piece set in the customer's gemstone, named on its model URL: ?gem=stone-sapphire sets the piece's main stones
// (the nodes tagged ames_band_gem) to that gemstone; &gems=all sets every stone. The file is read once and shared:
// the loader's key leaves gem and gems out, as it does metal and leather, so choosing a stone only rebuilds the
// materials. Used by the Gemstones catalogue's watches (the house watches, any case shape, any stone).
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let source=await readFile(file,'utf8');
if(source.includes('amesGemParam'))console.log('gem param: already in');
else{
  const key="q.delete('metal');q.delete('leather');";
  const keyGem="q.delete('metal');q.delete('leather');q.delete('gem');q.delete('gems');";
  const clone="const root=scene.clone(true), geometries: BufferGeometry[]=[], materials: Material[]=[], diagnostics: object[]=[]";
  const set=clone+"\n    {const amesGemParam=new URL(url,window.location.origin).searchParams,gem=amesGemParam.get('gem');if(gem&&/^[a-z0-9-]{3,60}$/.test(gem)){const all=amesGemParam.get('gems')==='all'"
    +";root.traverse(o=>{if(o.userData.ames_gemstone_id&&(all||o.userData.ames_band_gem))o.userData.ames_gemstone_id=gem})}}";
  if(!source.includes(key)||!source.includes(clone))throw Error('Engine changed: model URL or clone');
  source=source.replace(key,keyGem).replace(clone,set);
  await writeFile(file,source);console.log('gem param: patched');
}
