// Watches show today's date. A watch carries all 31 numbers of its date wheel ('Date n', extras ames_date_digit = n);
// the studio shows only today's, from the moment the piece is built and again on every tick of the hands (so a
// page left open past midnight turns the date over). Pieces without a date wheel are untouched.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let source=await readFile(file,'utf8');
if(source.includes('amesDates'))console.log('watch date: already in');
else{
  const collect="root.traverse(object=>{const kind=object.userData.ames_watch_hand;if(kind==='hour'||kind==='minute'||kind==='second')hands.push({object,kind})})";
  const withDates=collect+"\n    const amesDates:Object3D[]=[];root.traverse(object=>{if(typeof object.userData.ames_date_digit==='number')amesDates.push(object)})\n"
    +"    root.userData.amesDates=amesDates;{const day=new Date().getDate();for(const d of amesDates)d.visible=d.userData.ames_date_digit===day}";
  const tick="      for(const {object,kind} of built.hands){";
  const withDay="      {const day=now.getDate();for(const d of (built.root.userData.amesDates??[]) as Object3D[])d.visible=d.userData.ames_date_digit===day}\n"+tick;
  if(!source.includes(collect)||!source.includes(tick))throw Error('Watch hands have changed.');
  source=source.replace(collect,withDates).replace(tick,withDay);
  await writeFile(file,source);console.log('watch date: patched');
}
