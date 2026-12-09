// Create your own collection: what the carousel offers, one piece per place, one stone for the whole creation, and
// the creation opening as a collection (with the Boutique pieces in its catalogue).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const C = await import('../src/lib/creation.ts');
const L = await import('../src/lib/collection-logic.ts');
// the designs, as data (custom-designs.ts imports JSON the test runner does not load): codes, places and options
const src = readFileSync('src/lib/custom-designs.ts', 'utf8');
const METAL = { key: 'metal', label: 'Metal', choices: ['925 silver, rhodium plated', '18k white gold', '18k yellow gold', '18k rose gold', 'Platinum'] };
const ACCENT = { key: 'accent', label: 'Accent stones', choices: ['None', 'Sapphire', 'Ruby', 'Emerald'] };
const DESIGNS = [...src.matchAll(/code: '(\w\d{1,2})', name: '([^']+)', category: '(\w+)'/g)].map(([, code, name, category]) => ({ code, name, category, options: [METAL, ACCENT] }));
const house = [
  { assetId: 'demo-pave-solitaire', name: 'Pavé solitaire', category: 'ring', interactiveGlb: '/ames-engine/demo-pave-solitaire/web/a.glb' },
  { assetId: 'ames-tennis-bracelet', name: 'Diamond tennis bracelet', category: 'bracelet', interactiveGlb: '/x.glb' },
  { assetId: 'ames-watch-roll', name: 'AMES leather watch roll', category: 'accessory', interactiveGlb: '/r.glb' },
];
const cat = C.creationCatalogue(house, DESIGNS);

test('the places agree with the collections', () => assert.deepEqual(C.PLACES, [...L.SET_PLACES]));
test('the carousel offers every Boutique piece of a set place and every made-to-order design, no accessories', () => {
  const codes = cat.map(d => d.code);
  assert.ok(codes.includes('demo-pave-solitaire') && codes.includes('ames-tennis-bracelet') && codes.includes('W1') && codes.includes('E2'));
  assert.ok(!codes.includes('ames-watch-roll'));
  assert.equal(new Set(codes).size, codes.length);
  const ring = cat.find(d => d.code === 'demo-pave-solitaire');
  assert.equal(ring.poster, '/ames-engine/demo-pave-solitaire/web/poster-v2.webp');
  assert.deepEqual(ring.options.find(o => o.key === 'accent').choices, ['None', 'Sapphire', 'Ruby', 'Emerald', 'Amethyst', 'Aquamarine', 'Morganite']);
});
test('one piece per place: a second bracelet replaces the first; tapping again takes it out', () => {
  let r = C.pickInto([], cat, 'ames-tennis-bracelet');
  r = C.pickInto(r.picks, cat, 'W1');
  r = C.pickInto(r.picks, cat, 'B2');
  assert.deepEqual(r.picks, ['W1', 'B2']); assert.equal(r.replaced, 'ames-tennis-bracelet');
  r = C.pickInto(r.picks, cat, 'W1');
  assert.deepEqual(r.picks, ['B2']); assert.equal(r.replaced, undefined);
});
test('the creation opens as a collection: pieces in place order, set with the chosen stone', () => {
  const entry = C.creationEntry(['W1', 'demo-pave-solitaire', 'N2'], cat, 'Sapphire');
  assert.deepEqual(entry.pieces, ['N2', 'demo-pave-solitaire', 'W1']);
  assert.equal(entry.defaults.accent, 'Sapphire');
  assert.match(entry.description, /sapphires/);
  assert.equal(C.creationEntry(['W1'], cat, 'Diamond').defaults.accent, 'None');
  const picks = L.startingPicks(entry, cat);
  assert.equal(picks.ring, 'demo-pave-solitaire'); assert.equal(picks.necklace, 'N2');
  // the stone applies to every piece that offers it; a design without amethyst keeps its own and says so
  const set = L.resolveSet(L.pickedCodes(picks).map(c => cat.find(d => d.code === c)), { accent: 'Amethyst' }, {});
  assert.equal(set.find(p => p.code === 'demo-pave-solitaire').choice.accent, 'Amethyst');
  assert.ok(set.find(p => p.code === 'W1').unavailable.length > 0);
  assert.equal(DESIGNS.length, 21);   // the eight designs, the twelve order templates (R1-R10, N3, E3) and the watch roll A1
});
test('the app wires it: the carousel in Collections, the creation with its catalogue, rings tried on at the hand', () => {
  const panel = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8');
  assert.ok(panel.includes('<CreationCarousel') && panel.includes("catalogue={collection.id === 'my-creation' ? creationCatalogue(pieces, CUSTOM_DESIGNS) : undefined}"));
  assert.match(readFileSync('src/components/FullSetTryOn.tsx', 'utf8'), /WRIST = \['watch', 'bracelet', 'ring'\]/);
  assert.ok(readFileSync('src/components/CollectionScene.tsx', 'utf8').includes('ring: { x:'));
});
