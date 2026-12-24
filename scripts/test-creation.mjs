// Create your own collection: what the carousel offers, one piece per place, one stone for the whole creation, and
// the creation opening as a collection (with the Boutique pieces in its catalogue).
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import './ts-resolve.mjs';   // app modules import each other without extensions
const C = await import('../src/lib/creation.ts');
const L = await import('../src/lib/collection-logic.ts');
// the designs, as data (custom-designs.ts imports JSON the test runner does not load): codes, places and options
const src = readFileSync('src/lib/custom-designs.ts', 'utf8');
const METAL = { key: 'metal', label: 'Metal', choices: ['925 silver, rhodium plated', '18k white gold', '18k yellow gold', '18k rose gold', 'Platinum'] };
const ACCENT = { key: 'accent', label: 'Accent stones', choices: ['None', 'Sapphire', 'Ruby', 'Emerald'] };
const DESIGNS = [...src.matchAll(/code: '(\w\d{1,2})', name: (?:'([^']+)'|"([^"]+)"), category: '(\w+)'/g)].map(([, code, n1, n2, category]) => ({ code, name: n1 ?? n2, category, options: [METAL, ACCENT] }));
const house = [
  { assetId: 'demo-pave-solitaire', name: 'Pavé solitaire', category: 'ring', interactiveGlb: '/ames-engine/demo-pave-solitaire/web/a.glb' },
  { assetId: 'ames-tennis-bracelet', name: 'Diamond tennis bracelet', category: 'bracelet', interactiveGlb: '/x.glb' },
  { assetId: 'ames-watch-roll', name: 'AMES leather watch roll', category: 'accessory', interactiveGlb: '/r.glb' },
];
const cat = C.creationCatalogue(house, DESIGNS);

test('the places agree with the collections', () => assert.deepEqual(C.PLACES, [...L.SET_PLACES]));
test('the carousel offers every Boutique piece of a set place and every made-to-order design; the watch roll as the made-to-order A1 only', () => {
  const codes = cat.map(d => d.code);
  assert.ok(codes.includes('demo-pave-solitaire') && codes.includes('ames-tennis-bracelet') && codes.includes('W1') && codes.includes('E2'));
  assert.ok(!codes.includes('ames-watch-roll') && codes.includes('A1'));
  assert.equal(new Set(codes).size, codes.length);
  const ring = cat.find(d => d.code === 'demo-pave-solitaire');
  assert.equal(ring.poster, '/ames-engine/demo-pave-solitaire/web/poster-v7.webp');   // the blue stone, as its 3D (Dec 2026)
  const stones = ring.options.find(o => o.key === 'accent').choices;
  assert.equal(stones[0], 'None'); assert.equal(stones.length, 36);   // every house stone but plain diamond (None keeps them as designed)
  assert.ok(stones.includes('Champagne diamond') && stones.includes('Paraíba tourmaline') && !stones.includes('Diamond'));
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
  assert.equal(DESIGNS.length, 79);   // the eighteen of 22 Dec for Kids and Seniors (K9-K17, S10-S18), the sixteen of 19 Dec (W3-W6 B4-B7 N4-N7 A2-A5), the seven new designs (R11 R12 R13 N3 B3 E4 E5), the eight designs, the eleven order templates (R1-R10, E3), the watch roll A1, and the seventeen for children and older wearers (K1-K8, S1-S9)
});
test('the app wires it: the carousel in Collections, the creation with its catalogue, rings tried on at the hand', () => {
  const panel = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8');
  assert.ok(panel.includes('<CreationCarousel') && panel.includes("catalogue={collection.id === 'my-creation' ? creationCatalogue(pieces, CUSTOM_DESIGNS) : undefined}"));
  assert.match(readFileSync('src/components/FullSetTryOn.tsx', 'utf8'), /WRIST = \['watch', 'bracelet', 'ring'\]/);
  assert.ok(readFileSync('src/components/CollectionScene.tsx', 'utf8').includes('ring: { x:'));
});

test('every house stone can set a creation; the carousel shows the ones with a studio card', () => {
  assert.equal(C.CREATION_GEMS.length, 36); assert.equal(C.CREATION_GEMS[0].name, 'Diamond');
  assert.ok(C.CREATION_GEMS.filter(g => g.card).length >= 26);
  assert.equal(C.readCreation('?creation=W1&stone=Tanzanite', cat).gem, 'Tanzanite');
  assert.match(C.creationEntry(['W1'], cat, 'Smoky quartz').description, /set with smoky quartz\./);
});
test('the watch roll joins a set in its own place, one per set', () => {
  const entry = C.creationEntry(['A1', 'W1', 'N2'], cat, 'Ruby');
  assert.deepEqual(entry.pieces, ['N2', 'W1', 'A1']);
  assert.equal(L.startingPicks(entry, cat).accessory, 'A1');
  assert.deepEqual(L.pickedCodes(L.startingPicks(entry, cat)), ['N2', 'W1', 'A1']);
});
test('a creation keeps its name and each piece\'s own choices, through a link and back', () => {
  const choices = { W1: { metal: '18k rose gold' }, N2: { length: '45 cm' } };
  const url = C.creationLink('https://x', ['W1', 'N2'], 'Sapphire', '18k white gold', { name: '  Our   anniversary ', choices });
  const back = C.readCreation(new URL(url).search, cat);
  assert.equal(back.name, 'Our anniversary'); assert.deepEqual(back.choices, choices); assert.equal(back.metal, '18k white gold');
  const entry = C.creationEntry(back.picks, cat, back.gem, back.metal, back);
  assert.equal(entry.name, 'Our anniversary'); assert.deepEqual(entry.overrides, choices);
  // a link cannot carry choices for pieces not in it, or anything but short text
  const bad = C.readCreation('?creation=W1&choices=' + encodeURIComponent(JSON.stringify({ W1: { metal: 5, a: 'b' }, ZZ: { x: 'y' } })), cat);
  assert.deepEqual(bad.choices, { W1: { a: 'b' } });
  assert.equal(C.readCreation('?creation=W1&choices=%7Bnot-json', cat).choices, undefined);
  assert.equal(C.creationEntry(['W1'], cat, 'Diamond').name, 'My creation');
});
test('My collections: save, update by id, name the unnamed, remove, read back from storage', () => {
  let { list, saved } = C.saveCollection([], { picks: ['W1'], gem: 'Ruby', name: 'Evening' }, new Date('2026-12-11T10:00:00Z'));
  assert.equal(saved.name, 'Evening'); assert.equal(list.length, 1);
  ({ list } = C.saveCollection(list, { picks: ['W1', 'N2'], gem: 'Ruby', name: 'Evening, two', id: saved.id }));
  assert.equal(list.length, 1); assert.deepEqual(list[0].picks, ['W1', 'N2']); assert.equal(list[0].name, 'Evening, two');
  const second = C.saveCollection(list, { picks: ['B1'], gem: 'Diamond' }, new Date('2026-12-11T11:00:00Z'));
  assert.equal(second.saved.name, 'My collection 2'); assert.equal(second.list[0].id, second.saved.id);
  const back = C.readSaved(JSON.stringify([...second.list, { id: 'gone', picks: ['NOPE'] }, 'junk']), cat);
  assert.deepEqual(back.map(c => c.name), ['My collection 2', 'Evening, two']);
  assert.deepEqual(C.removeCollection(back, second.saved.id).map(c => c.name), ['Evening, two']);
  assert.deepEqual(C.readSaved('not json', cat), []);
  let many = []; for (let i = 0; i < 20; i++) many = C.saveCollection(many, { picks: ['W1'], gem: 'Diamond', id: 'x' + i }).list;
  assert.equal(many.length, C.SAVED_MAX);
});
test('the app wires My collections: save and share carry the whole creation, saved ones reopen', () => {
  const panel = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8'), view = readFileSync('src/components/CollectionView.tsx', 'utf8');
  assert.ok(panel.includes('<MyCollections') && panel.includes("'ames-my-collections'") && panel.includes('saveCollection(saved, { ...c, id: openSaved'));
  assert.ok(view.includes('data-collection-name') && view.includes('data-collection-save') && view.includes('overrides: { ...(entry.overrides'));
  assert.ok(view.includes("const worn = designs.filter(d => d.category !== 'accessory')"));
});

// The owner, 21 Dec 2026: "audit collections and make it intuitive and not confusing, easy to use, choose and make your own"
test('Collections: one choice at a time, a guided builder on the curved ring, pieces chosen by picture, any collection kept', () => {
  const panel = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8'), ring = readFileSync('src/components/CreationCarousel.tsx', 'utf8');
  const view = readFileSync('src/components/CollectionView.tsx', 'utf8'), card = readFileSync('src/components/CollectionCard.tsx', 'utf8'), thumbs = readFileSync('src/lib/design-tiles.ts', 'utf8');
  // the tab opens on building your own; the house's and the saved ones are a tap away
  assert.match(panel, /useState<'build' \| 'house' \| 'saved'>\('build'\)/); assert.match(panel, /data-collections-tabs/);
  // the builder keeps its curved ring: pieces, then a stone, filtered by kind, and says what a choice replaces
  assert.match(ring, /perspective: 800/); assert.match(ring, /\['pieces', t\('Pieces'\)\], \['gems', t\('Stone'\)\]/);
  // (24 Dec 2026: "the distance … is too much … too loud … the font seems like its fading") the ring fits the height of the screen; the words are solid white
  assert.match(ring, /innerHeight - 370/); assert.doesNotMatch(ring, /text-white\/\d/); assert.doesNotMatch(ring, /text-\[1[01]px\]/);
  assert.match(ring, /data-creation-kind=\{k\}/); assert.match(ring, /data-creation-replaces/);
  assert.ok(ring.indexOf('{!picked.length ? <p') > 0 && ring.indexOf('data-creation-gem') > ring.indexOf('{!picked.length ? <p'), 'no stone shown in an empty collection');
  assert.doesNotMatch(ring, /'Create my collection'|in your creation/);
  // nothing floats over the ring (22 Dec 2026: a summary bar covered the pieces): the count and Review are in the steps above it
  assert.doesNotMatch(ring, /data-creation-summary|sticky/); assert.match(ring, /data-creation-review/);
  // inside: the pieces first, by picture; one metal and stones after, in plain words; per-piece metal folded away
  assert.ok(view.indexOf('data-set-places') < view.indexOf('data-set-choices'));
  assert.match(view, /data-set-option=\{id\}/); assert.match(view, /stones: 'Diamonds', accent: 'Colour stones'/); assert.match(view, /data-piece-own/);
  assert.doesNotMatch(view, /Not in my set|Same as the set/);
  // a house collection can be kept and shared too, without touching the one being built
  assert.match(panel, /: c => \{ const r = saveCollection\(saved, \{ \.\.\.c, id: openSaved \?\? undefined \}\); keepSaved\(r\.list\); setOpenSaved\(r\.saved\.id\); return r\.saved\.name; \}/);
  assert.match(view, /`\$\{entry\.name\}, my version`/);
  // pictures in the metal a house collection opens in
  assert.match(card, /metal=\{entry\.defaults\?\.metal\}/);
  for (const code of [...thumbs.match(/WHITE_TILES = new Set\(\[([^\]]+)\]\)/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]))
    assert.ok(existsSync(`public/atelier/designs/${code}/tile-white-v1.webp`), code + ' white tile');
});
