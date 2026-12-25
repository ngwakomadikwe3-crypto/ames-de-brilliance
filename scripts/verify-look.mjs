// The last step of every build (prebuild): the engine that draws the stones and metals must be the one the owner approved
// (scripts/jewellery-lock.json). If anything differs, the build stops here and the live site stays as it is.
import { readFileSync } from 'node:fs';
import { LOCK, engine } from './jewellery-lock.mjs';
const sealed = JSON.parse(readFileSync(LOCK, 'utf8')).engine, now = engine();
const changed = [...new Set([...Object.keys(sealed), ...Object.keys(now)])].filter(f => sealed[f] !== now[f]);
if (changed.length) throw Error(`the stones and metals are not the approved ones: ${changed.join(', ')}. If the owner has seen and approved this, run: node scripts/jewellery-lock.mjs --approve`);
console.log(`the approved look: ${Object.keys(now).length} engine files checked`);
