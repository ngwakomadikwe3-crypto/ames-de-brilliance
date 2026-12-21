// What the House shows is what it makes, and it claims only what is so (the owner, 18 Dec 2026: "fix all the mistakes
// and the inconsistencies").   node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-consistency.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CUSTOM_DESIGNS, defaultChoice } from '../src/lib/custom-designs.ts';
import { pieceStory } from '../src/lib/piece-story.ts';
import { LEGAL, contactLines } from '../src/lib/legal-details.ts';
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

test('the legal pages cite the law in force, claim no licence, show no placeholder, and rough diamonds are not on offer', () => {
  const page = p => read(`src/app/${p}/page.tsx`), legal = ['terms', 'privacy', 'compliance', 'request'].map(page).join('');
  assert.match(page('privacy'), /Data Protection Act, 2024/); assert.ok(!/Act,? 2018|dealer licence|Kimberley/i.test(legal));
  for (const k of ['Information and Data Protection Commission', 'within one month', 'outside Botswana', 'Dify', 'Appwrite', 'Vercel', 'DeepSeek']) assert.ok(page('privacy').includes(k), k);
  for (const k of ['within six months', 'within seven days', 'Competition and Consumer Authority', '20%']) assert.ok(page('terms').includes(k), k);
  assert.ok(contactLines().every(l => l && !/\[|TODO|undefined/.test(l)) && contactLines().some(l => l.includes('WhatsApp')));
  assert.ok(contactLines({ ...LEGAL, email: 'a@b.c' }).includes('Email: a@b.c'));
  assert.match(read('src/app/api/sourcing/route.ts'), /rough\/i\.test\(d\("type"\)\)/);
});

test('soft goods and watches look like what they are: every roll keeps its grain and its soft shadow', () => {
  const dir = 'public/atelier/designs/A1/';
  for (const f of readdirSync(dir).filter(n => n.endsWith('.glb'))) {
    const b = readFileSync(dir + f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    for (const n of ['Case body', 'Case body lining', 'Case lid', 'Case lid lining', 'Watch bolsters']) {
      const a = j.meshes[j.nodes.find(x => x.name === n).mesh].primitives[0].attributes;
      assert.ok('TEXCOORD_0' in a && 'COLOR_0' in a, `${f} ${n}: run restore-roll-grain.mjs, then bake-roll-shadow.mjs`);
    }
  }
  const { predev, prebuild } = JSON.parse(read('package.json')).scripts;
  for (const s of [predev, prebuild]) assert.ok(s.indexOf('prepare-ostrich-leather') < s.indexOf('prepare-fine-leather') && s.includes('prepare-watch-depth'));
});

test('the House says who makes the jewellery: the company it works with, not itself (the owner, 19 Dec 2026)', () => {
  for (const p of ['terms', 'compliance']) assert.match(read(`src/app/${p}/page.tsx`), /made and supplied by the jewellery company we work with/, p);
  // the customer buys from and pays the house, which answers for the piece (the owner, 19 Dec 2026)
  for (const k of ['HOUSEofAMES sells you the jewellery', 'You pay HOUSEofAMES, never the company that makes your piece', 'return it to us, not to the maker']) assert.ok(read('src/app/terms/page.tsx').includes(k), k);
  for (const [f, s] of sources) assert.ok(!/HOUSEofAMES (designs and )?makes|we make your piece/i.test(s), f);
});

test('the spoken description follows the choices, says only what a design offers, and never uses a stranger as the owner', () => {
  for (const d of CUSTOM_DESIGNS) { const s = pieceStory(d, defaultChoice(d)); assert.ok(s.startsWith('This is ') && s.length < 520 && !/undefined|None|Not sure/.test(s), `${d.code}: ${s}`); }
  const r1 = CUSTOM_DESIGNS.find(d => d.code === 'R1'), said = pieceStory(r1, { ...defaultChoice(r1), metal: 'Platinum', cut: 'Oval', accent: 'Ruby' });
  for (const w of ['platinum', 'an oval', 'ruby']) assert.ok(said.includes(w), said);
  assert.ok(!pieceStory(r1, { metal: 'say something rude' }).includes('rude'));
  const route = read('src/app/api/voice/route.ts');
  assert.ok(route.includes("OWNER_VOICE_CONSENT === 'yes'") && !route.includes("q.get('text')"));
  // colleagues' voices only with their signed consent; the device's own voices only when no real voice is on, named as
  // such, and never stepping in for a real voice that fails (21 Dec 2026)
  assert.match(read('src/lib/house-voices.ts'), /AMES_PIECE_VOICES_CONSENT === 'yes'/);
  const pv = read('src/components/PieceVoice.tsx');
  assert.match(pv, /house\.length \? \[\.\.\.house, [^\n]*\] : d\.ready \? \[\{ label: 'The owner'[^\n]*\] : device\)/, 'device voices only when no real voice is on');
  assert.match(pv, /Read by your device’s own voices/);
  assert.match(pv, /const fail = \(\) => \{[^\n]*setState\('error'\)/, 'a real voice that fails says so, never falls back');
});

test('no design opens in silver: each has its signature look first', () => {
  for (const d of CUSTOM_DESIGNS) { const m = d.options.find(o => o.key === 'metal'); if (m) assert.ok(!/silver/i.test(m.choices[0]) && m.choices.length === 5, d.code); }
});
