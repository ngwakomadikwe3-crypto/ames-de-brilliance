// node scripts/check-watch-hands.mjs  (prints OFF-PIVOT for any watch whose hands cannot be set to the time)
// Every model with watch hands: is each hand's pivot at the dial centre (so the viewer can set it to the time)?
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const files = []; const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(glb|gltf)$/.test(f) && /watch|W1|W2|clock/i.test(p)) files.push(p); } };
walk('public');
for (const f of files) {
  let d; try { d = await io.read(f); } catch (e) { console.log('skip', f, e.message.slice(0, 60)); continue; }
  const hands = d.getRoot().listNodes().filter(n => n.getExtras().ames_watch_hand);
  if (!hands.length) { console.log('NO HANDS', f); continue; }
  const centre = hands.find(n => n.getExtras().ames_watch_hand === 'second') ?? hands[0];
  const out = hands.map(n => `${n.getExtras().ames_watch_hand}:${n.getMesh() ? 'mesh' : 'group'} t=${n.getTranslation().map(v => v.toFixed(2)).join(',')}`);
  const bad = hands.some(n => n.getMesh() && Math.hypot(n.getTranslation()[0], n.getTranslation()[1]) > 0.01);
  console.log(bad ? 'OFF-PIVOT' : 'ok       ', f.replace('public/', ''), out.join(' | '));
}
