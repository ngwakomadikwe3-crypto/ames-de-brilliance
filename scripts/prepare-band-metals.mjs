// Make it yours metals beyond gold and rose gold, for pieces built in white gold or platinum (the wedding bands):
// ?metal=white-gold (a warmer white), ?metal=palladium (a cooler grey white), ?metal=black-zirconium (oxidised black,
// a touch less polished). Runs after prepare-pave-colour, which adds the gold and rose gold restyling it follows.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
const source=await readFile(file,'utf8');
const anchor="p.roughness=/brushed|satin/i.test(p.name) ? .22 : .085;}handPolish(p)}";
const metals="p.roughness=/brushed|satin/i.test(p.name) ? .22 : .085;}"
  +"{const amesMetal=new URL(url,window.location.origin).searchParams.get('metal'),amesWhite=/white gold|platinum|silver|rhodium/i.test(p.name);"
  +"if(/black zirconium/i.test(p.name)||(amesMetal==='black-zirconium'&&amesWhite)){p.color.setRGB(.075,.075,.08);p.envMapIntensity=/brushed|satin/i.test(p.name) ? 1.2 : .55;p.roughness=Math.max(p.roughness,/brushed|satin/i.test(p.name) ? .3 : .2);}"
  +"else if(/palladium/i.test(p.name)||(amesMetal==='palladium'&&amesWhite)){p.color.setRGB(.78,.8,.81);p.envMapIntensity=1.05;}"
  +"else if(/warm white gold/i.test(p.name)||(amesMetal==='white-gold'&&amesWhite)){p.color.setRGB(.93,.89,.81);}}"
  +"handPolish(p)}";
if(source.includes("amesMetal==='black-zirconium'"))console.log('band metals: already in');
else{
  if(!source.includes(anchor))throw Error('Studio metal restyling has changed.');
  await writeFile(file,source.replace(anchor,metals));console.log('band metals: patched');
}
