// node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-accessory-feed.mjs
// The Accessories tab as a customer's own (24 Dec 2026): worn photographs, one line each, their initials and metal.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, statSync } from 'node:fs';
import { ACCESSORY_SHELVES, CUSTOM_DESIGNS, defaultChoice } from '../src/lib/custom-designs.ts';
import { PHOTO_STONE, STORIES, TONES, toneOf, wornPhoto } from '../src/lib/accessory-story.ts';
import { NO_TASTE, cleanInitials, readTaste, withDots } from '../src/lib/taste.ts';
import { ENGRAVING_MAX, engravingKind, engravingLine } from '../src/lib/engraving.ts';
import { ENGRAVE_PLACES } from '../src/lib/engrave-live.ts';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), design = c => CUSTOM_DESIGNS.find(d => d.code === c), codes = [...ACCESSORY_SHELVES.flatMap(s => s.codes), 'S12', 'S15', 'S17'];   // the seniors' own three are photographed worn on their pages
test('every accessory is photographed worn, in yellow, rose and white, and says why in one short line', () => {
  for (const c of codes) { const s = STORIES[c]; assert.ok(s?.hook && s.hook.length <= 48, c); assert.ok(s.worn.startsWith(design(c).name) || s.worn.includes(design(c).name.replace(/^The /, '')), c);
    for (const t of TONES) { const f = 'public' + wornPhoto(c, t.metal); assert.ok(existsSync(f), f); assert.ok(statSync(f).size < 260_000, f + ' is light enough for a phone'); } }
  assert.equal(toneOf('Platinum'), 'white-gold'); assert.equal(toneOf('925 silver, rhodium plated'), 'white-gold');
});
test('the photograph shows the stone the piece opens with', () => { for (const c of codes) { const d = defaultChoice(design(c)); assert.equal(PHOTO_STONE[c] ?? 'Diamond', d.accent ?? d.colour, c); } });
test('no line claims sales, scarcity, popularity or other customers', () => {
  const words = [...Object.values(STORIES).map(s => s.hook), ...ACCESSORY_SHELVES.flatMap(s => [s.label, s.note])].join(' | ');
  assert.doesNotMatch(words, /best.?sell|selling|only \d|left|hurry|last chance|trending|viral|everyone|most loved|\d+ (people|customers)|limited|%/i);
});
test('initials: up to three letters of any alphabet, kept safely on the device', () => {
  assert.equal(cleanInitials('t.m.'), 'TM'); assert.equal(cleanInitials('n4<k>zz'), 'NKZ'); assert.equal(cleanInitials('žé'), 'ŽÉ'); assert.equal(withDots('TM'), 'T.M.'); assert.equal(withDots(''), '');
  assert.deepEqual(readTaste('{"initials":"abcd","tone":"gold"}'), { initials: 'ABC', tone: 'gold' }); assert.deepEqual(readTaste('{"tone":"brass"}'), { initials: '', tone: null });
  for (const bad of [null, '', '{', '7', '"x"']) assert.deepEqual(readTaste(bad), NO_TASTE);
});
test('what engraving costs is said before it is added, and a metal pin is never offered leather', () => {
  const feed = read('src/components/AccessoryFeed.tsx'); assert.match(feed, /data-taste-fee[^\n]*feeText\('pin'\)[^\n]*feeText\('accessory'\)/);
  assert.match(engravingLine({ text: 'TM', style: 'Classic' }, engravingKind(design('S12'))), /^Engraving on the back: “TM” \(Classic, \+P\s?350\)$/);
  assert.match(engravingLine({ text: 'TM', style: 'Classic' }, engravingKind(design('S17'))), /on the face of each/);
  assert.match(engravingLine({ text: 'TM', style: 'Classic' }, engravingKind(design('A1'))), /padded leather/);
  for (const c of codes) if (design(c).engravable) assert.ok(ENGRAVING_MAX[engravingKind(design(c))] >= 3, c);
  assert.ok(!design('A4').engravable, 'the hair pin has no room for letters');
});
test('letters cut into the live piece stand where the order says they go', () => {
  assert.deepEqual(Object.keys(ENGRAVE_PLACES).sort(), ['A3', 'A5', 'A6', 'S17']); assert.ok(ENGRAVE_PLACES.A5.back && !ENGRAVE_PLACES.A3.back && !ENGRAVE_PLACES.S17.back);
  for (const c of ['A3', 'A6', 'S17']) assert.ok(STORIES[c].face, `${c}: seen in the photograph too`);
});
test('the film is upright for TikTok, Reels and Status, and is made on the phone', () => {
  const film = read('src/lib/story-film.ts'); assert.match(film, /w: 1080, h: 1920/); assert.match(film, /video\/mp4;codecs=avc1/); assert.doesNotMatch(film, /fetch\(|XMLHttpRequest|sendBeacon/);
});
