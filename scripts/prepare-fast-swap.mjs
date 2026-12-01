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
