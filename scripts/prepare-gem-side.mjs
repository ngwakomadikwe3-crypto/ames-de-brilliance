// Make it yours, side stones: ?side=<gemstone id> sets every stone that is not the centre stone (halo, pavé, shoulder
// and band stones; the centre stone's node is named "... accent") to that gemstone, so a client can have, say, a
// diamond centre in a halo of sapphires. Works alongside ?gem=&gems=accent (the centre). Runs after prepare-gem-accent.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let source=await readFile(file,'utf8');
if(source.includes('amesGemSide'))console.log('gem side: already in');
else{
  const from="o.userData.ames_gemstone_id=gem})}}";
  const to="o.userData.ames_gemstone_id=gem})}const amesGemSide=amesGemParam.get('side');if(amesGemSide&&/^[a-z0-9-]{3,60}$/.test(amesGemSide))root.traverse(o=>{if(o.userData.ames_gemstone_id&&!/accent/i.test(o.name))o.userData.ames_gemstone_id=amesGemSide})}";
  if(source.split(from).length!==2)throw Error('Gem accent code has changed.');
  source=source.replace(from,to);await writeFile(file,source);console.log('gem side: patched');
}
