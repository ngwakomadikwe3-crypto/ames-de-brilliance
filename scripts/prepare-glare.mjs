// Less glare from the light above (Dec 2026, the owner: "the light above the jewelry makes it shine too much and
// also the centre stone wont change"). Seen face-up, a flat polished face (a signet's top, a halo's rim) mirrored the
// whole overhead softbox and went flat white, and the centre stone under it read white whatever its colour.
// As a ring photographer does: a dark lens port in the middle of the overhead light, so a flat face seen from above
// shows a dark centre framed by bright light (it reads as polished metal, not a white plate), a softer softbox, and
// the extra brightness of prepare-shine taken back a little. The brighter diamond room is for colourless diamonds
// only: a pink, blue or yellow diamond keeps its colour instead of paling to white.
// Runs after prepare-shine (predev/prebuild). Each swap checks the text it changes.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const engine=resolve(dirname(require.resolve('ames-engine')),'..');
const MARK='amesGlare';

async function patch(rel,swaps){
  const file=resolve(engine,rel);let s=await readFile(file,'utf8');
  if(s.includes(MARK)){console.log(`glare ${rel}: already in`);return}
  for(const [a,b] of swaps){if(!s.includes(a))throw Error(`glare: ${rel} has changed: `+a.slice(0,70));s=s.replace(a,b)}
  await writeFile(file,s);console.log(`glare ${rel}: patched`);
}

await patch('renderer/createStripStudioEnvironment.ts',[
  ['add(new PlaneGeometry(9, 9), 0xfffaf2, 9, m => m.position.set(0, 9, 0))                       // big overhead softbox',
   'add(new PlaneGeometry(9, 9), 0xfffaf2, 6, m => m.position.set(0, 9, 0))                       // big overhead softbox\n'+
   '  add(new PlaneGeometry(3.4, 3.4), 0x0b0b0b, 1, m => m.position.set(0, 8.8, 0))                // its dark lens port (amesGlare)'],
]);
await patch('renderer/PhysicalStudioScene.tsx',[
  ['const STUDIO_EXPOSURE = 1.12 /* amesShine */\n','const STUDIO_EXPOSURE = 1.04 /* amesShine amesGlare */\n'],
]);
await patch('jewelry/PhysicalStudioModel.tsx',[
  ['whiteIntensity:1.5,','whiteIntensity:1.3,/* amesGlare */'],
]);
await patch('materials/PhysicalStudioGem.ts',[
  ['/diamond/.test(id) ? amesDiamondLight : 1 },',
   "id === 'stone-diamond' ? amesDiamondLight : /diamond/.test(id) ? Math.min(amesDiamondLight, 1.15) : 1 /* amesGlare */ },"],
]);
