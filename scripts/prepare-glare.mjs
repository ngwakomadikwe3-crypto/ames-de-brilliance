// Less glare from the light above (Dec 2026, the owner: "the light above the jewelry makes it shine too much").
// Seen face-up, a flat polished face (a signet's top, a halo's rim) mirrored the whole overhead softbox and went flat
// white. As a ring photographer does: a dark lens port in the middle of the overhead light, so a flat face seen from
// above shows a dark centre framed by bright light and reads as polished metal. Nothing else changes: the first
// version also lowered the exposure, the white metal, the softbox and the coloured diamonds' light, and the owner
// saw the jewellery lose its quality ("the jewelry lost its quality"), so those are the prepare-shine values again.
// This version puts them back on an engine the first one patched (Vercel's build cache), then adds the port.
// Runs after prepare-shine (predev/prebuild). Each swap checks the text it changes.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const engine=resolve(dirname(require.resolve('ames-engine')),'..');

// [file, the first version's text, the prepare-shine text it replaced]
const undo=[
  ['renderer/createStripStudioEnvironment.ts','0xfffaf2, 6, m => m.position.set(0, 9, 0))','0xfffaf2, 9, m => m.position.set(0, 9, 0))'],
  ['renderer/PhysicalStudioScene.tsx','const STUDIO_EXPOSURE = 1.04 /* amesShine amesGlare */\n','const STUDIO_EXPOSURE = 1.12 /* amesShine */\n'],
  ['jewelry/PhysicalStudioModel.tsx','whiteIntensity:1.3,/* amesGlare */','whiteIntensity:1.5,'],
  ['materials/PhysicalStudioGem.ts',"id === 'stone-diamond' ? amesDiamondLight : /diamond/.test(id) ? Math.min(amesDiamondLight, 1.15) : 1 /* amesGlare */ },",'/diamond/.test(id) ? amesDiamondLight : 1 },'],
];
for(const [rel,first,shine] of undo){
  const file=resolve(engine,rel);let s=await readFile(file,'utf8');
  if(s.includes(first)){s=s.replace(first,shine);await writeFile(file,s);console.log(`glare ${rel}: first version undone`)}
  else if(!s.includes(shine))throw Error(`glare: ${rel} has changed: `+shine.slice(0,70));
}

const rel='renderer/createStripStudioEnvironment.ts',file=resolve(engine,rel);let s=await readFile(file,'utf8');
const softbox='add(new PlaneGeometry(9, 9), 0xfffaf2, 9, m => m.position.set(0, 9, 0))                       // big overhead softbox';
const port='\n  add(new PlaneGeometry(3.4, 3.4), 0x0b0b0b, 1, m => m.position.set(0, 8.8, 0))                // its dark lens port (amesGlare)';
if(s.includes('its dark lens port (amesGlare)'))console.log(`glare ${rel}: lens port already in`);
else{if(!s.includes(softbox))throw Error(`glare: ${rel} has changed: the overhead softbox`);await writeFile(file,s.replace(softbox,softbox+port));console.log(`glare ${rel}: lens port added`)}
