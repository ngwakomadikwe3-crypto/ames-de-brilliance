// The named phones in docs/supported-phones.md get the level promised there.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { levelOf } from '../src/lib/device-level.ts';
const A = 'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36', I = v => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/${v}.0 Mobile/15E148 Safari/604.1`;
const angle = g => `ANGLE (Vendor, ${g}, OpenGL ES 3.2)`;
test('full', () => {
  for (const g of ['Samsung Xclipse 530', 'Samsung Xclipse 920', 'Adreno (TM) 660', 'Adreno (TM) 740', 'Adreno (TM) 830', 'Mali-G78', 'Mali-G710 MC10', 'Mali-G715-Immortalis MC11', 'Some New GPU', '']) assert.equal(levelOf(angle(g), A), 'full', g);
  assert.equal(levelOf('Apple GPU', I(26)), 'full'); assert.equal(levelOf('Apple GPU', I(17)), 'full');
  assert.equal(levelOf('Apple GPU', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram'), 'full', 'an in-app browser');
  assert.equal(levelOf('ANGLE (NVIDIA GeForce RTX 3060)', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0'), 'full');
});
test('standard', () => {
  for (const g of ['Mali-G68', 'Mali-G68 MC4', 'Adreno (TM) 710', 'Adreno (TM) 642L']) assert.equal(levelOf(angle(g), A), 'standard', g);
  assert.equal(levelOf('Apple GPU', I(16)), 'standard');
});
test('pictures', () => { for (const g of ['Mali-G57', 'Mali-G57 MC2', 'Mali-G52', 'Adreno (TM) 610', 'Adreno (TM) 619', 'PowerVR Rogue GE8320', 'Mali-T830']) assert.equal(levelOf(angle(g), A), 'photos', g); });
test('the level decides what is offered', () => {
  const v = readFileSync('src/components/CollectionView.tsx', 'utf8'), j = readFileSync('src/components/EngineJewelryViewer.tsx', 'utf8'), s = readFileSync('src/components/CollectionScene.tsx', 'utf8');
  assert.match(v, /level === 'photos' \? 'Shown in pictures/); assert.match(v, /level === 'full' && <button type="button" onClick=\{\(\) => setTraced/); assert.match(j, /level==='full' && <button/); assert.match(s, /lighter \? Math\.min\(1\.5, device\)/);
});
test('the shop is closed below the standard, a customer\'s own pages are not', async () => {
  const { isShopPath } = await import('../src/lib/phone-gate.ts');
  for (const p of ['/', '/app', '/designs/N1', '/collections/the-house-suite', '/model/W1']) assert.ok(isShopPath(p), p);
  for (const p of ['/app/account', '/app/billing', '/app/settings', '/quote/1', '/success', '/cart', '/privacy', '/terms', '/private', '/login', '/dashboard/enquiries', '/jeweller', '/workspace']) assert.ok(!isShopPath(p), p);
  assert.match(readFileSync('src/app/layout.tsx', 'utf8'), /<PhoneGate>\{children\}<\/PhoneGate>/);
});
