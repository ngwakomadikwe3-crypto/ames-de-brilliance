// node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-choice-words.mjs
// The short line under a piece's name reads on its own (rings audit, 21 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOM_DESIGNS } from '../src/lib/custom-designs.ts';
import { configurationWords } from '../src/lib/choice-words.ts';
const line = (code, choice = {}) => { const d = CUSTOM_DESIGNS.find(x => x.code === code); return configurationWords(d.options.map(o => [o.label, choice[o.key] ?? o.choices[0]])).join(' · '); };

test('every ring choice says what it is', () => {
  assert.equal(line('R1'), '18k yellow gold · Emerald cut · 0.5 ct · Four claws · One stone · Moissanite');
  assert.equal(line('R2'), '18k white gold · Round cut · 0.5 ct · Halo only · Moissanite · Sapphire centre');
  assert.equal(line('R1', { size: 'N', prongs: 'Six' }), '18k yellow gold · Size N · Emerald cut · 0.5 ct · Six claws · One stone · Moissanite');
  assert.equal(line('R4'), '18k yellow gold · 6 mm', 'a band with no stones names no stones');
  assert.equal(line('R4', { count: 'Five' }), '18k yellow gold · 6 mm · Five stones · Moissanite');
});

test('rings are consistent', () => {
  const rings = CUSTOM_DESIGNS.filter(d => d.category === 'ring');
  for (const d of rings) {
    const size = d.options.find(o => o.key === 'size');
    assert.ok(size && size.label === 'Ring size (UK/SA)' && size.choices[0] === 'Not sure yet', `${d.code} has the ring sizes`);
    if (!d.audience || d.audience === 'seniors') assert.ok(size.choices.includes('Z+3'), `${d.code}: adult sizes reach Z+3`);
    const count = d.options.find(o => o.key === 'count');
    if (count && /Number|Stones|Diamonds/.test(count.label)) assert.ok(['Number of stones'].includes(count.label), `${d.code}: ${count.label}`);
    for (const o of d.options.filter(o => o.key === 'width')) {
      const mm = o.choices.slice(1).map(parseFloat); assert.deepEqual(mm, [...mm].sort((a, b) => a - b), `${d.code} widths in order after the house's choice`);
    }
    if (d.options.some(o => o.key === 'count' && o.choices.includes('Five') && o.label === 'Number of stones')) assert.ok(d.options.some(o => o.key === 'stones' || o.key === 'family'), `${d.code}: which stones`);
  }
});
