// The customer-facing app is HOUSEofAMES only: the AMES DE BRILLIANTE name and its stone-trade section were removed
// (Dec 2026). The company name stays only where a licensed dealer, data controller or account holder must be named:
// the Terms, Privacy, Compliance and Legal pages, the request form's data consent, AI report licence lines and the
// staff invoice's bank account name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LEGAL = ['src/app/terms/', 'src/app/privacy/', 'src/app/compliance/', 'src/app/legal/', 'src/app/request/page.tsx',
  'src/lib/ai.ts', 'src/app/dashboard/page.tsx'];
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk('src').filter(f => /\.(tsx?|css|json)$/.test(f));

test('the name appears only where the law or the bank needs it', () => {
  const hits = files.filter(f => /BRILLIANTE/i.test(readFileSync(f, 'utf8')) && !LEGAL.some(l => f.startsWith(l)));
  assert.deepEqual(hits, []);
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
