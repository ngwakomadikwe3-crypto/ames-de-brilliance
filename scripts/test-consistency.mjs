// What the House shows is what it makes, and it claims only what is so (the owner, 18 Dec 2026: "fix all the mistakes
// and the inconsistencies").   node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-consistency.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { paymentLines, BANK_DETAILS } from '../src/lib/bank-details.ts';
const read = f => readFileSync(f, 'utf8'), web = 'public/ames-engine/demo-pave-solitaire/web/';
const sources = readdirSync('src', { recursive: true }).filter(f => /\.tsx?$/.test(f)).map(f => [f, read('src/' + f)]);

test('every cut of the Pavé Solitaire is held by claws that close over its stone', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const files = readdirSync(web).filter(f => /^solitaire-(all-blue-v2|[a-z]+)\.glb$/.test(f));
  assert.ok(files.length >= 10, 'built by predev / prebuild');
  for (const f of files) {
    const nodes = (await io.read(web + f)).getRoot().listNodes();
    const stone = getBounds(nodes.find(n => /^Solitaire.diamond/.test(n.getName())));
    const claws = nodes.filter(n => /claw/i.test(n.getName()) && n.getMesh() && !/pav|side/i.test(n.getName()));
    assert.ok(claws.length, f + ': claws');
    // the girdle sits about two thirds up a brilliant: a claw that stops below it holds nothing
    const girdle = stone.min[1] + (stone.max[1] - stone.min[1]) * 0.66, tip = Math.max(...claws.map(c => getBounds(c).max[1]));
    assert.ok(tip > girdle, `${f}: claw ${tip} over girdle ${girdle}`);
  }
});

test('the invoice never carries a placeholder bank account', () => {
  assert.ok(!/\[[A-Z ]+\]|undefined|X{3}/.test(paymentLines()));
  assert.match(paymentLines({ ...BANK_DETAILS, accountNumber: '' }), /separately/);
  assert.match(paymentLines({ bank: 'b', accountName: 'n', accountNumber: '1', branch: 'c', swift: 's' }), /Account Number: 1/);
  assert.ok(read('src/app/dashboard/page.tsx').includes('paymentLines('));
});

test('no page says the House is a licensed dealer until that is confirmed', () => {
  for (const [f, s] of sources) assert.ok(!/licensed (diamond )?dealer/i.test(s), f);
});

test('no garbled characters in anything a customer reads', () => {
  for (const [f, s] of sources) assert.ok(!/\uFFFD|â€|Â·/.test(s), f);
});

test('a choice the 3D cannot show is named beside the choices', () => {
  assert.ok(read('src/components/CustomDesigns.tsx').includes('data-unseen-choices'));
});

test('no page or record points at a picture of the ring that is gone', () => {
  const app = 'public/ames-engine/demo-pave-solitaire/app/';
  const all = [...sources, ...readdirSync(app).map(f => [f, read(app + f)]), ['house', read('src/lib/boutique-house-pieces.json')]];
  for (const [f, s] of all) for (const [p] of s.matchAll(/(?:poster|detail)-?[a-z]*-v\d+\.webp/g))
    if (s.includes('demo-pave-solitaire/web/' + p)) assert.ok(existsSync(web + p), `${f}: ${p}`);
});
