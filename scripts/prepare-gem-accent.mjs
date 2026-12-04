// Make it yours on the made-to-order designs: their accent stones are named, not tagged. ?gem=<id>&gems=accent sets
// the piece's band stones (ames_band_gem) and every stone whose node is named "accent" (the watches' bracelet accents,
// the bangle's accent line, the rivière's accents) to that gemstone; the other stones stay as designed.
// Runs after prepare-gem-param, which reads ?gem= and &gems=all.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let source=await readFile(file,'utf8');
if(source.includes('amesGemAccent'))console.log('gem accent: already in');
else{
  const from="if(o.userData.ames_gemstone_id&&(all||o.userData.ames_band_gem))o.userData.ames_gemstone_id=gem";
  const to="const amesGemAccent=amesGemParam.get('gems')==='accent';if(o.userData.ames_gemstone_id&&(all||o.userData.ames_band_gem||(amesGemAccent&&/accent/i.test(o.name))))o.userData.ames_gemstone_id=gem";
  if(!source.includes(from))throw Error('Gem param has changed.');
  source=source.replace(from,to);await writeFile(file,source);console.log('gem accent: patched');
}
