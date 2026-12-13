// Polished metal is drawn from both sides (Dec 2026, the owner: "the face of the watch also shows the background,
// which every watch is doing"). The studio builds its own metal material and dropped the model's side setting, so
// every metal face was drawn one-sided: a part modelled with its faces turned inward (a watch's rehaut, the top of
// its bezel) was skipped, and the page's silk showed through the watch face between the dial and the bezel stones.
// Drawn from both sides, three.js turns the normal toward the viewer, so such a part shades as it should.
// Runs on every install with the other engine patches (predev/prebuild). Each swap checks the text it changes.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const engine=resolve(dirname(require.resolve('ames-engine')),'..');
const MARK='amesMetalSides';
const rel='jewelry/jewelryGlbMaterials.ts', file=resolve(engine,rel);
let s=await readFile(file,'utf8');
if(s.includes(MARK)) console.log(`metal sides ${rel}: already in`);
else {
  const swaps=[
    ["import { CanvasTexture, Color, MeshPhysicalMaterial,","import { CanvasTexture, Color, DoubleSide, MeshPhysicalMaterial,"],
    ["  const whiteMetal = opticsProfile === 'mounted-gem-studio' && WHITE_METAL_NAME.test(source?.name ?? '')\n  const material = new MeshPhysicalMaterial({\n",
     "  const whiteMetal = opticsProfile === 'mounted-gem-studio' && WHITE_METAL_NAME.test(source?.name ?? '')\n  const material = new MeshPhysicalMaterial({\n    side: DoubleSide, /* amesMetalSides: a part modelled inside-out is still drawn */\n"],
  ];
  for(const [a,b] of swaps){if(!s.includes(a))throw Error(`metal sides: ${rel} has changed: `+a.slice(0,70));s=s.replace(a,b)}
  await writeFile(file,s);console.log(`metal sides ${rel}: patched`);
}
