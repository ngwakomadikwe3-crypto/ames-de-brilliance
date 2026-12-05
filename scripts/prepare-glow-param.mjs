// ?glow=0 on a page leaves out the studio glow (StudioBloom) for that view only: the design-tile capture uses it,
// because the glow's soft halo turns into a pale disc when a render is cut out onto the dark silk. Nothing in the app
// passes it; the live viewer looks exactly as before. Runs after prepare-studio-finish.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../renderer/PhysicalStudioScene.tsx');
let source=await readFile(file,'utf8');
if(source.includes('amesGlowParam'))console.log('glow param: already in');
else{
  const from='{!phone && <StudioBloom/>}';
  if(!source.includes(from))throw Error('The studio pass mount has changed.');
  source=source.replace(from,"{!phone && !(typeof window!=='undefined' && new URLSearchParams(window.location.search).get('glow')==='0') /* amesGlowParam */ && <StudioBloom/>}");
  await writeFile(file,source);console.log('glow param: patched');
}
