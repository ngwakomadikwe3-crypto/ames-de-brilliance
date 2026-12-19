// The accessories, as audited on 18 Dec 2026.   node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-accessories.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { settingSchema } from '../src/lib/supplier-pricing.ts';
import { categoryKey } from '../src/lib/ames-boutique-content.ts';
import { CUSTOM_DESIGNS } from '../src/lib/custom-designs.ts';
const read = f => readFileSync(f, 'utf8');

test('every made-to-order design can be quoted: no category the price service refuses', () => {
  for (const d of CUSTOM_DESIGNS) assert.ok(settingSchema.safeParse(d.category).success, `${d.code} ${d.category}`);
  assert.equal(settingSchema.parse('cufflinks'), 'accessory', 'one price record, the same as the chat uses');
  assert.equal(settingSchema.safeParse('teapot').success, false);
});

test('a link opens Accessories by its key or by the name on its tab', () => {
  for (const q of ['accessory', 'accessories', 'Accessories']) assert.equal(categoryKey(q), 'accessory', q);
  assert.equal(categoryKey('watch'), 'watch'); assert.equal(categoryKey('rings'), 'ring'); assert.equal(categoryKey('collections'), 'collections');
  assert.equal(categoryKey('nothing'), null); assert.equal(categoryKey(null), null);
});

test('every roll is framed with room for its open lid, whatever its size', () => {
  for (const f of readdirSync('public/atelier/designs/A1').filter(n => n.endsWith('.glb'))) {
    const b = readFileSync('public/atelier/designs/A1/' + f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    const marks = j.nodes.filter(n => typeof n.extras?.ames_focus === 'number');
    assert.equal(marks.length, 1, f); assert.ok(marks[0].extras.ames_focus >= 200, f + ': room for the corner-on view'); assert.equal(b.readUInt32LE(8), b.length, f + ': whole file');
  }
});

test('every leather and size the Watch Roll offers has its model', () => {
  const a1 = CUSTOM_DESIGNS.find(d => d.code === 'A1'), { files } = JSON.parse(read('src/lib/design-variants.json')).A1;
  const [colours, sizes] = a1.options.map(o => o.choices);
  for (const c of colours) for (const s of sizes) assert.ok(existsSync('public' + files[`${c}|${s}`]), `${c}, ${s}`);
});

test('leather initials are never called engraving', () => {
  assert.match(read('src/components/CustomDesigns.tsx'), /design\.category === 'accessory' \? `\$\{t\('Padded leather'\)\}/);
});

test('the shadow floor sits under an opening piece however it is framed, in dev and in the build', () => {
  const { predev, prebuild } = JSON.parse(read('package.json')).scripts;
  for (const s of [predev, prebuild]) assert.ok(s.indexOf('prepare-frame-focus') < s.indexOf('prepare-open-floor') && s.includes('prepare-open-floor'));
  assert.match(read('scripts/prepare-open-floor.mjs'), /built\.opens\.length\?/);
});

test('jewelled accessories are never spoken of as leather, and keep their metal and stones live', async () => {
  const { pieceStory } = await import('../src/lib/piece-story.ts'); const { designLiveUrl } = await import('../src/lib/design-live.ts');
  for (const code of ['A2', 'A3', 'A4', 'A5']) {
    const d = CUSTOM_DESIGNS.find(x => x.code === code), c = Object.fromEntries(d.options.map(o => [o.key, o.key === 'metal' ? '18k yellow gold' : o.choices[1] ?? o.choices[0]]));
    assert.doesNotMatch(pieceStory(d, c), /leather|suede/, code); assert.match(designLiveUrl(d, c), /metal=.*gem=.*side=/, code);
  }
  assert.match(pieceStory(CUSTOM_DESIGNS.find(x => x.code === 'A1'), {}), /leather, lined in suede/);
});
