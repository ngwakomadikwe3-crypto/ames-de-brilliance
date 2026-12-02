// Make it yours: a metal or leather-strap choice restyles the same model file (?metal=gold, ?leather=cognac only
// change materials after loading). Load and cache the file once, under its address without those choices, so a
// change of metal or strap reuses the download instead of fetching the whole model again.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const root=resolve(dirname(require.resolve('ames-engine')),'..');
const helper="\nconst modelFileUrl=(url:string)=>{if(!url.includes('?'))return url;const [path,query]=url.split('?');const q=new URLSearchParams(query);q.delete('metal');q.delete('leather');const rest=q.toString();return rest?path+'?'+rest:path}\n";
async function patch(rel, from, to) {
  const file=resolve(root,rel); let source=await readFile(file,'utf8');
  if(source.includes('const modelFileUrl='))return console.log('fast swap: already in',rel);
  if(!source.includes(from))throw Error('Engine changed: '+rel);
  source=source.replace(from,to);
  // After the imports.
  const lastImport=[...source.matchAll(/^import .*$/gm)].pop();
  const at=lastImport.index+lastImport[0].length;
  source=source.slice(0,at)+helper+source.slice(at);
  await writeFile(file,source); console.log('fast swap: patched',rel);
}
await patch('jewelry/PhysicalStudioModel.tsx','const {scene} = useGLTF(url)','const {scene} = useGLTF(modelFileUrl(url))');
await patch('renderer/PhysicalStudioScene.tsx','useMemo(()=>useGLTF.preload(modelUrl),[modelUrl])','useMemo(()=>useGLTF.preload(modelFileUrl(modelUrl)),[modelUrl])');
// A swapped-out piece keeps its materials until its background shader compile settles: three's compileAsync polls
// each material's program, and one disposed mid-compile has none (an uncaught "reading 'isReady'" each swap).
{
  const file=resolve(root,'jewelry/PhysicalStudioModel.tsx'); let source=await readFile(file,'utf8');
  const dispose="useEffect(()=>()=>{built.materials.forEach(m=>m.dispose());built.geometries.forEach(g=>g.dispose())},[built])";
  const later="useEffect(()=>()=>{const drop=()=>{built.materials.forEach(m=>m.dispose());built.geometries.forEach(g=>g.dispose())};const c=(built.root.userData as {amesCompiled?:Promise<unknown>}).amesCompiled;if(c)void c.catch(()=>{}).then(drop);else drop()},[built])";
  const compile="ready=gl.compileAsync(built.root,camera,stageScene)}";
  const kept="ready=gl.compileAsync(built.root,camera,stageScene);built.root.userData.amesCompiled=ready}";
  if(source.includes('amesCompiled'))console.log('fast swap: compile-safe disposal already in');
  else{
    if(!source.includes(dispose)||!source.includes(compile))throw Error('Engine changed: material disposal');
    await writeFile(file,source.replace(dispose,later).replace(compile,kept));console.log('fast swap: compile-safe disposal patched');
  }
}
// And in three itself: a material disposed while compileAsync polls has no program; count it as done rather than
// throwing on every poll (the swap and the detailed-stone pass both replace materials while a compile runs).
{
  const file=resolve(dirname(require.resolve('three')),'three.module.js'); const source=await readFile(file,'utf8');
  const from='if ( program.isReady() ) {', to='if ( program === undefined || program.isReady() ) {';
  if(source.includes(to))console.log('fast swap: three compile poll already safe');
  else if(!source.includes(from))throw Error('three changed: compileAsync poll');
  else{await writeFile(file,source.replace(from,to));console.log('fast swap: three compile poll made safe')}
}
