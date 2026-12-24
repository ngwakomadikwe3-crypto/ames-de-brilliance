// Engraving (Dec 2026): rings inside the band, watches on the case back, the buyer's words, an added fee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './ts-resolve.mjs';
const E = await import('../src/lib/engraving.ts');
test('what can be engraved: letters of any alphabet, digits and a few marks, to the piece\'s length', () => {
  assert.equal(E.cleanEngraving('T & N · 2026!!', 'ring'), 'T & N 2026');
  assert.equal(E.cleanEngraving('Thabo ♥ Naledi', 'ring'), 'Thabo ♥ Naledi');
  assert.equal(E.cleanEngraving('Kgosi Mokoena 12/12/2026 forever', 'ring').length, E.ENGRAVING_MAX.ring);
  assert.equal(E.cleanEngraving('Kgosi Mokoena 12/12/2026', 'watch'), 'Kgosi Mokoena 12/12/2026');
  assert.equal(E.cleanEngraving('<script>', 'ring'), 'script');
  assert.equal(E.cleanEngraving('   Zoë', 'ring'), 'Zoë');
});
test('the quote carries the words, the place, the lettering and the fee; nothing when empty or not a ring or watch', () => {
  const line = E.engravingLine({ text: 'T & N', style: 'Script' }, 'ring');
  assert.match(line, /^Engraving inside the band: “T & N” \(Script, \+P\s?350\)$/);
  assert.match(E.engravingLine({ text: 'K.M.', style: 'Classic' }, 'watch'), /on the case back/);
  assert.equal(E.engravingLine({ text: '   ', style: 'Classic' }, 'ring'), '');
  assert.equal(E.engravingLine({ text: 'AB', style: 'Classic' }, 'earrings'), '');   // (necklaces: engravable pendants only, Dec 2026)
  assert.match(E.engravingLine({ text: 'Naledi', style: 'Script' }, 'bracelet'), /inside the bangle/);   // the bangle and cuff marked engravable
  assert.equal(E.engravingLine(null, 'ring'), '');
  assert.equal(E.withEngraving('R1 The Solitaire · Metal: 18k yellow gold', null, 'ring'), 'R1 The Solitaire · Metal: 18k yellow gold');
  assert.match(E.withEngraving('R1 · x', { text: 'AB', style: 'Classic' }, 'ring'), /^R1 · x · Engraving inside the band/);
});
test('rings and watches offer it, on design pages and the Boutique ring and watch; the old two-word choices are gone', () => {
  const designs = readFileSync('src/components/CustomDesigns.tsx', 'utf8'), panel = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8'), data = readFileSync('src/lib/custom-designs.ts', 'utf8');
  assert.ok(designs.includes('<EngravingField category={kind}') && designs.includes('kind = engravingKind(design)') && designs.includes('configuration={withEngraving(configuration, engraving, kind)}'));
  assert.ok(panel.includes('<EngravingField category={piece.category!}') && panel.includes("configuration={withEngraving(options, engraving, piece.category ?? '')}"));
  assert.ok(!data.includes("label: 'Inside engraving'"));
  assert.deepEqual([...E.ENGRAVABLE].sort(), ['ring', 'watch']);
});
test('Kids and Seniors: built from scratch, split into girls and boys, women and men, each with every kind of jewellery', async () => {
  const { existsSync } = await import('node:fs');
  const src = readFileSync('src/lib/custom-designs.ts', 'utf8');
  const { CUSTOM_DESIGNS } = await import('../src/lib/custom-designs.ts');
  const entries = CUSTOM_DESIGNS.filter(d => d.audience).map(d => [, d.code, d.category, d.audience, d.wearer, , d.glb.split('/').pop().slice(d.code.length + 1, -4)]);
  assert.equal(entries.length, 34);
  const kinds = {};
  for (const [, code, category, audience, wearer, , file] of entries) {
    assert.equal(audience, code.startsWith('K') ? 'kids' : 'seniors');
    assert.ok(audience === 'kids' ? ['girls', 'boys'].includes(wearer) : ['women', 'men'].includes(wearer), code + ' wearer');
    (kinds[wearer] ??= new Set()).add(category);
    assert.ok(existsSync(`public/atelier/designs/${code}/${code}-${file}.glb`), code + ' model');
    assert.ok(existsSync(`public/atelier/designs/${code}/tile-v5.webp`), code + ' tile');
  }
  // every wearer has a ring, a necklace and a bracelet, and earrings (or, for men, cufflinks)
  for (const w of ['girls', 'boys', 'women', 'men'])
    for (const k of ['ring', 'necklace', 'bracelet', w === 'men' ? 'cufflinks' : 'earrings']) assert.ok(kinds[w].has(k), `${w}: ${k}`);
  assert.ok(src.includes("category === 'kids' || category === 'seniors' ? d.audience === category : d.category === category && !d.audience"));
  const panel = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8');
  assert.ok(panel.includes('designsForWearer(wearer[category])') && panel.includes('data-wearer-option'));
  // every new piece passed the casting checks when it was built
  const report = JSON.parse(readFileSync('scripts/blender/order/young_and_golden-report.json', 'utf8'));
  Object.assign(report, JSON.parse(readFileSync('scripts/blender/order/generations-report.json', 'utf8')));
  for (const [, code, kind] of entries) if (kind !== 'watch') assert.ok(report[code]?.glb && !report[code].errors, code);
});
test('SAME knows what the customer kept: the wishlist with its choices and the saved collections, short and clean', async () => {
  const S = await import('../src/lib/same-context.ts');
  const wish = JSON.stringify([{ kind: 'design', code: 'R7', name: 'The Trilogy', setting: 'ring', options: 'R7 The Trilogy · Metal: 18k rose gold · Centre cut: Oval', price: { currency: 'BWP', amount: 38500 } }]);
  const saved = JSON.stringify([{ id: 'c1', name: 'Our <anniversary>', picks: ['N2', 'R7'], gem: 'Tanzanite' }]);
  const ctx = S.sameContext(wish, saved);
  assert.match(ctx, /Wishlist: The Trilogy \(18k rose gold · Oval cut\), BWP 38500/);
  assert.match(ctx, /Saved collections: Our anniversary : N2, R7, in Tanzanite|Saved collections: Our anniversary: N2, R7, in Tanzanite/);
  assert.ok(!/[<>{}[\]]/.test(ctx));
  assert.equal(S.sameContext(null, null), ''); assert.equal(S.acceptContext({ x: 1 }), ''); assert.equal(S.acceptContext('a'.repeat(5000)).length, S.CONTEXT_MAX);
  assert.ok(readFileSync('src/app/api/ames/route.ts', 'utf8').includes('customer_context: customerContext'));
});
test('the Watch Roll takes initials or a name in padded leather, on its end, for its own fee', () => {
  assert.match(E.engravingLine({ text: 'tm', style: 'Classic' }, 'accessory'), /^Initials on the end of the roll, in padded leather: “TM” \(\+P\s?450\)$/);
  assert.equal(E.cleanEngraving('Thabo Mokoena', 'accessory').length, 10);
  assert.ok(readFileSync('src/lib/custom-designs.ts', 'utf8').includes("code: 'A1', name: 'The Watch Roll', category: 'accessory', engravable: true"));
  const roll = readFileSync('scripts/brand-watch-roll.mjs', 'utf8');
  // the name is plain padded leather (the owner: no stitching on the branding)
  assert.ok(roll.includes("'AMES appliqué (padded leather letters)'") && !roll.includes('saddleStitch'));
  // and no stitching on the roll at all (Dec 2026, the owner: take it off): no thread or punched-hole material in any roll
  for (const f of [...readdirSync('public/atelier/designs/A1').filter(n => n.endsWith('.glb')).map(n => 'public/atelier/designs/A1/' + n), 'public/ames-engine/ames-watch-roll/web/watch-roll-v2.glb']) {
    const json = JSON.parse(readFileSync(f).subarray(20, 20 + readFileSync(f).readUInt32LE(12)).toString('utf8'));
    assert.ok(!json.materials.some(m => /saddle cord|punched hole|thread|stitch/i.test(m.name ?? '')), f);
    assert.ok(json.materials.some(m => /Genuine leather/.test(m.name ?? '')), f);
  }
});
test('every piece whose words promise engraving offers it, in the right place (Dec 2026 audit: pendants, the medallion, cufflinks)', async () => {
  const { CUSTOM_DESIGNS } = await import('../src/lib/custom-designs.ts');
  for (const d of CUSTOM_DESIGNS) {
    const offered = E.ENGRAVABLE.has(d.category) || !!d.engravable;
    if (/engrave/i.test(d.summary)) assert.ok(offered, `${d.code} ${d.name} says it can be engraved but offers no engraving`);
    if (offered) assert.ok(E.ENGRAVING_PLACE[E.engravingKind(d)], `${d.code}: no place to engrave a ${d.category}`);
    if (offered && d.category === 'accessory' && d.code !== 'A1') assert.notEqual(E.engravingKind(d), 'accessory', `${d.code} is metal: never padded leather`);
  }
  for (const c of ['K3', 'K7', 'S7', 'S9', 'S8']) assert.ok(CUSTOM_DESIGNS.find(d => d.code === c).engravable, c);
  assert.match(E.engravingLine({ text: 'Lerato 2026', style: 'Script' }, 'necklace'), /^Engraving on the back of the pendant: “Lerato 2026” \(Script, \+P\s?350\)$/);
  assert.equal(E.cleanEngraving('T.M.K. and more', 'cufflinks'), 'T.M.K');
  assert.match(E.engravingLine({ text: 'TM', style: 'Block capitals' }, 'cufflinks'), /on the back of each face/);
});
