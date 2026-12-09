import test from 'node:test';
import assert from 'node:assert/strict';
process.env.SESSION_SECRET = 'x'.repeat(40);
const { createSiteInvite, readSiteInvite, isOpenPath } = await import('../src/lib/site-invite.ts');

test('an invite lets its guest in until it lapses; a forged or cancelled one does not', async () => {
  const token = await createSiteInvite('Lerato', 30);
  const invite = await readSiteInvite(token);
  assert.equal(invite?.n, 'Lerato');
  assert.equal(await readSiteInvite(token.slice(0, -2) + 'AA'), null);
  assert.equal(await readSiteInvite('abc.def'), null);
  process.env.SITE_INVITE_VERSION = '2';            // the House cancels every invite at once
  assert.equal(await readSiteInvite(token), null);
  delete process.env.SITE_INVITE_VERSION;
});

test('only the door, the invite link, staff sign-in and scheduled jobs are open', () => {
  for (const p of ['/private', '/invite', '/login', '/api/auth/login', '/api/cron/follow-ups', '/_next/static/x.js']) assert.ok(isOpenPath(p), p);
  for (const p of ['/', '/designs/R1', '/api/ames', '/atelier/designs/R1/tile-v3.webp', '/app']) assert.ok(!isOpenPath(p), p);
});
