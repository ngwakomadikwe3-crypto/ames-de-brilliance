// Customising through the chat (Dec 2026): a message in the customer's own words becomes a house design with those
// choices, every one checked against the design's options; a follow-up changes the piece being designed.
import test from 'node:test';
import assert from 'node:assert/strict';
import './ts-resolve.mjs';
const C = await import('../src/lib/chat-customise.ts');
const { CUSTOM_DESIGNS } = await import('../src/lib/custom-designs.ts');
const read = (q, cur) => C.customiseFromChat(q, cur);

test('a described ring becomes a house design with those choices', () => {
  const r = read('I would like a halo ring in rose gold with an oval ruby, size 7');
  assert.equal(r.code, 'R2');
  assert.equal(r.choice.metal, '18k rose gold'); assert.equal(r.choice.accent, 'Ruby'); assert.equal(r.choice.size, 'N');
  assert.equal(r.choice.side, 'Diamond', 'the stones around stay diamonds unless asked');
  assert.equal(r.choice.cut, 'Round', 'the Halo has no oval cut: nothing is invented');
  assert.deepEqual(r.changed, ['Metal', 'Ring size (UK/SA)', 'Centre stone']);
  assert.match(C.customisationLine(r), /^The Halo · 18k rose gold · N · .*Ruby/);
});
test('a follow-up changes the piece being designed, keeping the rest', () => {
  const first = read('a halo ring in rose gold with a ruby');
  const second = read('make it platinum', first);
  assert.equal(second.code, 'R2'); assert.equal(second.choice.metal, 'Platinum'); assert.equal(second.choice.accent, 'Ruby');
  const third = read('and sapphires around it', second);
  assert.equal(third.choice.side, 'Sapphire'); assert.equal(third.choice.accent, 'Ruby');
  assert.equal(read('thanks, that looks lovely', third), null, 'conversation is not a change');
  assert.equal(read('make it platinum'), null, 'a follow-up needs a piece to change');
});
test('stones, cuts and carats: "emerald cut" is a cut, "an emerald" is a stone', () => {
  const cut = read('an emerald cut diamond solitaire, 2 carats, white gold');
  assert.equal(cut.code, 'R1'); assert.equal(cut.choice.cut, 'Emerald'); assert.equal(cut.choice.accent, 'Diamond'); assert.equal(cut.choice.metal, '18k white gold');
  assert.ok(Object.values(cut.choice).some(v => /^2 ct/.test(v)));
  const stone = read('an emerald solitaire in yellow gold');
  assert.equal(stone.choice.accent, 'Emerald'); assert.equal(stone.choice.metal, '18k yellow gold');
  const trilogy = read('trilogy with a sapphire centre and diamonds on the side, moissanite');
  assert.equal(trilogy.code, 'R7'); assert.equal(trilogy.choice.accent, 'Sapphire'); assert.equal(trilogy.choice.side, 'Diamond'); assert.equal(trilogy.choice.stones, 'Moissanite');
});
test('every kind of piece, and pieces for children', () => {
  assert.equal(read('I want a tennis bracelet with sapphires, 18 cm').code, 'B1');
  assert.equal(read('I want a tennis bracelet with sapphires, 18 cm').choice.length, '18 cm');
  const watch = read('a watch with a leather strap, 44 mm');
  assert.equal(watch.code, 'W1'); assert.equal(watch.choice.strap, 'Leather strap'); assert.equal(watch.choice.case, '44 mm');
  assert.equal(read('a gold necklace for my daughter').code, 'K3');
  assert.equal(read('a signet ring for my son').code, 'K5');
  assert.equal(read("my grandfather's signet in gold").code, 'S5');
  assert.equal(read('cufflinks in silver').code, 'S8');
  assert.equal(read('hidden halo in platinum').code, 'R9');
  assert.equal(read('what is your return policy?'), null);
  assert.equal(read('ke batla go bona tse di leng teng'), null);
});
test('every design can be named, and whatever is read is one of its own choices', () => {
  for (const d of CUSTOM_DESIGNS) {
    const r = read(`${d.name} in platinum with rubies`);
    assert.equal(r?.code, d.code, d.name);
    for (const o of d.options) assert.ok(o.choices.includes(r.choice[o.key]), `${d.code} ${o.key}: ${r.choice[o.key]}`);
  }
});
