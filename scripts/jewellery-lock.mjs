// The approved jewellery, sealed (owner, 23 Dec 2026: "i dont know why you keep on changing the quality of the jewelry").
// scripts/jewellery-lock.json holds a fingerprint of every published model, and of every file that decides how metal,
// stones and light look. test-jewellery-lock.mjs fails if any of them changes, so no other work can alter a piece unseen.
// Since 25 Dec 2026 (owner: "lock in the good quality stones") it also seals the finished engine, file by file, as the build
// leaves it (`engine`), the viewer, and the models made during the build (`made`). verify-look.mjs checks the engine at the end
// of every build, so a deployment whose stones are not the approved ones stops instead of going live.
// After a change the owner asked for and has seen: node scripts/jewellery-lock.mjs --approve
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

export const LOCK = 'scripts/jewellery-lock.json';
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 20);
/** A model's fingerprint: its shapes, stones, surfaces and pictures. The weight noted inside it may be corrected freely. */
export function modelPrint(file) {
  const b = readFileSync(file); if (b.toString('latin1', 0, 4) !== 'glTF') return hash(b);
  const n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)); delete j.asset;
  const bare = JSON.stringify(j, (k, v) => k === 'extras' ? undefined : v);
  return hash(Buffer.concat([Buffer.from(bare), b.subarray(20 + n)]));
}
// the patches that set the look of the live 3D, and the shop's own tones and light
const LOOK = /^scripts\/prepare-[\w-]+\.mjs$|^src\/lib\/(metal-tone|watch-dial|dial-faces|necklace-stage|engrave-live)\.ts$|^src\/lib\/dial-glyphs\.json$|^scripts\/stone-(bench\.mjs|cuts\.json)$|^src\/components\/EngineJewelryViewer\.tsx$|^src\/lib\/(ar\/real-gems|ar\/jewel-dress|ames-cad\/(stone|poster)|trace-collection|necklace-stage|diamond-colour|diamond-sparkle|metal-studio-env)\.ts$/;
const under = dir => readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => `${e.parentPath}/${e.name}`).sort();
/** The engine as the build leaves it, every patch laid on, and the versions of what it draws with. */
export function engine() {
  const dir = 'node_modules/ames-engine/src', version = p => JSON.parse(readFileSync(`node_modules/${p}/package.json`, 'utf8')).version;
  return { ...Object.fromEntries(under(dir).map(f => [f.slice(dir.length + 1), hash(readFileSync(f))])), three: version('three'), 'three-mesh-bvh': version('three-mesh-bvh') };
}
/** The models made during the build: the Gemstones page's rings, bracelets, earrings, necklaces and watches, and the cut stones. */
export function made() {
  return Object.fromEntries(['jewellery-samples', 'gallery-cuts', 'ames-cad-rings'].map(d => { const h = createHash('sha256'); for (const f of under(`public/ames-engine/${d}`).filter(f => /\.(glb|gltf)$/.test(f))) h.update(f).update(readFileSync(f)); return [d, h.digest('hex').slice(0, 20)]; }));
}
export function current() {
  const files = [...new Set(execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'public', 'scripts', 'src/lib', 'src/components'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n'))].filter(f => f && existsSync(f));
  const tracked = new Set(execFileSync('git', ['ls-files', 'public'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n'));
  const models = Object.fromEntries(files.filter(f => f.endsWith('.glb') && tracked.has(f)).sort().map(f => [f, modelPrint(f)]));
  const look = Object.fromEntries(files.filter(f => LOOK.test(f)).sort().map(f => [f, hash(readFileSync(f))]));
  return { models, look, engine: engine(), made: made() };
}
if (process.argv[1]?.endsWith('jewellery-lock.mjs')) {
  const now = current();
  if (process.argv.includes('--approve')) { writeFileSync(LOCK, JSON.stringify(now, null, 1) + '\n'); console.log(`Sealed: ${Object.keys(now.models).length} models, ${Object.keys(now.look).length} look files, ${Object.keys(now.engine).length} engine files, ${Object.keys(now.made).length} sets of built models.`); }
  else console.log('Add --approve to seal the jewellery as it is now.');
}
