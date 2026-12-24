// Every build starts from a clean engine. The scripts/prepare-*.mjs patches are laid on node_modules/ames-engine, and
// Vercel keeps node_modules from one build to the next: the patches then met files already patched by an older version of
// themselves, which either stopped the build or, worse, quietly left the old look in place (24 Dec 2026).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), from = JSON.parse(readFileSync(root + 'package.json', 'utf8')).dependencies['ames-engine'].replace(/^file:/, '');
const tgz = root + from, to = root + 'node_modules/ames-engine';
if (!existsSync(tgz)) throw Error(`restore engine: ${from} is missing`);
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
execFileSync('tar', ['xzf', tgz, '-C', to, '--strip-components=1']);
console.log(`engine restored from ${from}`);
