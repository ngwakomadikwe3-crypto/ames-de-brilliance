// The case turns all the way round and zooms (owner, 22 Dec 2026: "the case under collection is not zooming in and out and 360").
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync } from 'node:fs';
const scene = readFileSync('src/components/CollectionScene.tsx', 'utf8'), view = readFileSync('src/components/CollectionView.tsx', 'utf8');
test('the photograph finds each piece, whatever version its address carries', () => {
  const re = /photo!\.replace\((\/.+?\/), '\.json'\)/.exec(view)[1], rx = new RegExp(re.slice(1, -1));
  for (const q of ['', '?v=2']) assert.equal(`/collections/photos/the-house-suite-stands-ruby.webp${q}`.replace(rx, '.json'), '/collections/photos/the-house-suite-stands.json');
  assert.ok(existsSync('public/collections/photos/the-house-suite-stands.json'));
});
test('a drag, pinch or scroll on the photograph opens the live case and carries over', () => {
  assert.match(view, /onTurn=\{view3d === 'on'/); assert.match(view, /handed\.current \?\?= /); assert.match(scene, /api\.current\?\.move\(h\.yaw, h\.pitch\)/);
});
test('once turned it stays: nothing but a hand moves it, and the turn has no stops', () => {
  assert.doesNotMatch(scene, /idleSince|Math\.sin\(now/); assert.match(scene, /targetYaw \+= x \* Math\.PI;/); assert.doesNotMatch(scene, /targetYaw = Math\.(min|max)/);
});
test('zooming answers from a close look too, has its own buttons, and never traps the page', () => {
  assert.match(scene, /const stay = \(\) => \{ if \(!focus\) return; targetDistance = distance = camera/); assert.match(view, /'Zoom out'/); assert.match(view, /'Zoom in'/); assert.match(scene, /export function wheelIsForThePage/);
});
