// The Watch Roll's shadow stays under it. A piece with an ames_focus frame (scripts/prepare-frame-focus.mjs) is centred
// on that frame, not on itself, but the studio floor was still set half the piece's height below the centre. For a roll
// framed with its lid open the floor then cut across the leather. Pieces that open get their floor at their own foot;
// every other piece (the pendants, which hang) is untouched. Runs after prepare-frame-focus.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const file = resolve(dirname(require.resolve('ames-engine')), '../jewelry/PhysicalStudioModel.tsx');
let source = await readFile(file, 'utf8');
if (source.includes('amesFloorDrop')) console.log('open floor: already in');
else {
  const centre = '    root.position.sub(amesFrame.getCenter(new Vector3()));', floor = 'return {floor:-size.y/2,';
  if (!source.includes(centre) || !source.includes(floor)) throw Error('Studio floor has changed.');
  source = source.replace(centre, '    root.userData.amesFloorDrop=amesFrame.getCenter(new Vector3()).y-bounds.getCenter(new Vector3()).y\n' + centre)
    .replace(floor, 'return {floor:-size.y/2-(built.opens.length?(built.root.userData.amesFloorDrop??0)*built.scale:0),');
  await writeFile(file, source); console.log('open floor: patched');
}
