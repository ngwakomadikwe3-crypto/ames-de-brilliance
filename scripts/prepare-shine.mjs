// More shine on every piece in the studio (Dec 2026, the owner: "work on the shine on all the jewelry").
// White gold, platinum and silver: a darker room but brighter cards, so a band carries brighter highlights AND keeps
// the deep lines that show it is polished (brightening the room instead turned it into glossy white plastic before:
// see prepare-white-metal-depth). Every polished metal: a crisper polish. Diamonds: a brighter room seen through
// the stone, with a deeper shadow around the viewer and sharper facet edges, so the whites are whiter and the
// black-and-white pattern stays crisp (more light alone made the stone milky). The jewellery is exposed a little
// brighter; the silk behind it is the page's own and is not touched.
// Runs on every install after the other engine patches (predev/prebuild). Each swap checks the text it changes.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const engine=resolve(dirname(require.resolve('ames-engine')),'..');
const MARK='amesShine';

async function patch(rel,swaps){
  const file=resolve(engine,rel);let s=await readFile(file,'utf8');
  if(s.includes(MARK)){console.log(`shine ${rel}: already in`);return}
  for(const [a,b] of swaps){if(!s.includes(a))throw Error(`shine: ${rel} has changed: `+a.slice(0,70));s=s.replace(a,b)}
  await writeFile(file,s);console.log(`shine ${rel}: patched`);
}

await patch('jewelry/PhysicalStudioModel.tsx',[
  ['export const PHOTO={metalIntensity:1,metalRoughness:.07,',
   'export const PHOTO={/* amesShine */metalIntensity:1.15,whiteIntensity:1.5,metalRoughness:.05,diamondLight:1.9,'],
  ['p.envMap=white?studio.photoWhite:studio.photoMetal;p.envMapIntensity=PHOTO.metalIntensity*(rose?1.5:1);',
   'p.envMap=white?studio.photoWhite:studio.photoMetal;p.envMapIntensity=(white?PHOTO.whiteIntensity:PHOTO.metalIntensity)*(rose?1.5:1);'],
]);
await patch('materials/PhysicalStudioGem.ts',[
  ['photo?: { gemDistance: number; gemHeadShadow: number; gemSpecular: number; gemLight: number }) {',
   'photo?: { gemDistance: number; gemHeadShadow: number; gemSpecular: number; gemLight: number; diamondLight?: number }) {'],
  ['  if (photo && /diamond/.test(id)) photo = undefined',
   '  // (diamonds keep their optics; only the room they see is lit brighter, as a jeweller\'s daylight lamps light it) amesShine\n  const amesDiamondLight = photo?.diamondLight ?? 1\n  if (photo && /diamond/.test(id)) photo = undefined'],
  ["amesSoftness: { value: id === 'stone-diamond' || id === 'stone-fancy-color-diamond' ? .05 : .11 },",
   "amesSoftness: { value: id === 'stone-diamond' || id === 'stone-fancy-color-diamond' ? (amesDiamondLight > 1 ? .035 : .05) : .11 },"],
  ['amesHeadShadow: { value: diamond ? .8 : photo ? photo.gemHeadShadow : .4 },',
   'amesHeadShadow: { value: diamond ? (amesDiamondLight > 1 ? .93 : .8) : photo ? photo.gemHeadShadow : .4 },'],
  ['amesRoomGain: { value: photo && !diamond ? photo.gemLight : 1 },',
   'amesRoomGain: { value: photo && !diamond ? photo.gemLight : /diamond/.test(id) ? amesDiamondLight : 1 },'],
]);
await patch('renderer/createStripStudioEnvironment.ts',[
  ['white ? .22 /* amesWhiteDepth */ : .045','white ? .17 /* amesWhiteDepth amesShine */ : .045'],
]);
await patch('renderer/PhysicalStudioScene.tsx',[
  ['const STUDIO_EXPOSURE = 1\n','const STUDIO_EXPOSURE = 1.12 /* amesShine */\n'],
]);
