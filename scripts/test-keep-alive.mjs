// Appwrite stays awake: a daily cron reads it once, through the private-site gate (Dec 2026 audit: the free plan's
// pause took the catalogue, chat and sign-in down 76 times between October and December).
//   node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-keep-alive.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { isOpenPath } = await import('../src/lib/site-invite.ts');

test('the keep-alive runs every day and passes the private-site gate', () => {
  const crons = JSON.parse(readFileSync('vercel.json', 'utf8')).crons;
  const c = crons.find(c => c.path === '/api/cron/keep-alive');
  assert.ok(c, 'scheduled in vercel.json');
  assert.match(c.schedule, /^\d+ \d+ \* \* \*$/, 'daily');
  assert.equal(isOpenPath('/api/cron/keep-alive'), true);
});

test('the keep-alive makes one small read, says when the project is paused, and does not call Appwrite again within ten minutes', () => {
  const s = readFileSync('src/app/api/cron/keep-alive/route.ts', 'utf8');
  assert.ok(s.includes('getDb().get({ databaseId: DB_ID })') && !s.includes('ensureReady'));
  assert.ok(s.includes("project_paused") && s.includes('10 * 60_000'));
});
