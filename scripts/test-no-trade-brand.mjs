// The app is HOUSEofAMES and its jewellery is AMES. The old company name was first limited to the legal pages, then
// removed everywhere at the owner's request (18 Dec 2026), and its stone-trade section went before it. The dealer
// licence claims made in the old name went with it: they are never moved onto another name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk('src').filter(f => /\.(tsx?|css|json)$/.test(f));

test('the old company name appears nowhere in the app or its published content', () => {
  const old = /de[\s_-]*brillian(te|e\b|ce)|amesdebrill/i;
  const published = walk('public').filter(f => /\.(json|svg|html|txt|webmanifest)$/.test(f));
  assert.deepEqual([...files, ...published, 'README.md', 'schema.sql', 'scripts/ames-pieces/dial.py'].filter(f => old.test(readFileSync(f, 'utf8'))), []);
});

test('the legal pages make no dealer-licence claim in the house name', () => {
  for (const p of ['terms', 'privacy', 'compliance', 'legal']) assert.doesNotMatch(readFileSync(`src/app/${p}/page.tsx`, 'utf8'), /licensed diamond dealer/i, p);
  assert.doesNotMatch(readFileSync('src/lib/ai.ts', 'utf8'), /Licence No\. \[\]/);
});

test('the stone-trade section is gone: no page, no form, no API, no links', () => {
  for (const f of ['src/app/trade/page.tsx', 'src/components/TradeEnquiryForm.tsx', 'src/app/api/trade-enquiries/route.ts', 'src/lib/trade-enquiry.ts'])
    assert.ok(!existsSync(f), f);
  const linked = files.filter(f => /href=["'{`]+\/trade\b|LINKS\.trade|data-trade-link|lp-trade/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(linked, []);
});

test('trade enquiries already received still show on the staff desk', () => {
  const desk = readFileSync('src/components/StoneRequests.tsx', 'utf8');
  assert.match(desk, /rows\.some\(r=>r\.enquiryType==='trade'\) && <div/);
  assert.match(readFileSync('src/lib/stone-requests.ts', 'utf8'), /export type EnquiryType = 'jewelry' \| 'trade';/);
});
