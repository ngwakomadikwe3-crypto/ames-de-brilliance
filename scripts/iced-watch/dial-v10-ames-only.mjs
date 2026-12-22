// The iced watch's dial (watch-v10.glb, which build-diamond-designs.py turns into the Square, Slim, Round and pink-and-yellow
// watches) printed the longer, withdrawn name and pressed it into the relief map. Both pictures are replaced by AMES-only ones
// (scripts/iced-watch/dial-ames-only.py on each). Re-running with the same pictures changes nothing.
//   node scripts/iced-watch/dial-v10-ames-only.mjs <dial.jpeg> <relief.png>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readFileSync, writeFileSync } from 'node:fs';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const file = 'public/ames-engine/ames-iced-watch/web/watch-v10.glb', [dial, relief] = process.argv.slice(2);
const doc = await io.read(file), tex = name => doc.getRoot().listTextures().find(t => t.getName() === name);
if (!dial) { for (const n of ['AMES dial', 'AMES dial relief']) { const t = tex(n); writeFileSync(`/tmp/${n.replace(/ /g, '-')}.${t.getMimeType().split('/')[1]}`, t.getImage()); } console.log('extracted'); process.exit(0); }
tex('AMES dial').setImage(new Uint8Array(readFileSync(dial))); tex('AMES dial relief').setImage(new Uint8Array(readFileSync(relief)));
await io.write(file, doc); console.log('watch-v10 dial: AMES only');
