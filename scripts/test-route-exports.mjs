// Every API route file exports only what Next allows there: its request handlers and route settings. Anything else
// fails Next's build type check (Dec 2026: the chat photo route exported its size limit).
//   node --test scripts/test-route-exports.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ALLOWED = new Set(['GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'DELETE', 'PATCH', 'runtime', 'dynamic', 'dynamicParams', 'revalidate', 'fetchCache', 'preferredRegion', 'maxDuration', 'generateStaticParams']);
const routes = []; (function walk(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (/^route\.(ts|tsx|js)$/.test(f)) routes.push(p); } })('src/app');
test('API routes export only handlers and route settings', () => {
  const bad = [];
  for (const file of routes) for (const m of readFileSync(file, 'utf8').matchAll(/^export\s+(?:async\s+)?(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)) if (!ALLOWED.has(m[1])) bad.push(`${file}: ${m[1]}`);
  assert.ok(routes.length > 10);
  assert.deepEqual(bad, []);
});
