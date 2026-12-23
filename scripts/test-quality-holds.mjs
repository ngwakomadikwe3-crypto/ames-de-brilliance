// Owner, 23 Dec 2026: "why do the stones and jewelry keep losing quality?"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const scene = fs.readFileSync('src/components/CollectionScene.tsx', 'utf8');

test('no stone is ever left out, and rest is always the full picture', () => {
  assert.doesNotMatch(scene, /mesh\.count\s*=/, 'stones are not thinned');
  assert.match(scene, /const light = moving \? lightness : 0/, 'lighter only while it turns');
  assert.match(scene, /settledAt = 0; draw\(false\)/, 'full quality once it rests');
  assert.match(scene, /lightness--/, 'and the lighter picture is given back too');
});
test('a case nobody touches is not drawn over and over', () => assert.match(scene, /if \(settledAt \|\| now < awakeUntil/));
test('the single-piece viewer holds its sharpness when the page redraws it', () => {
  const patch = fs.readFileSync('scripts/prepare-sharp-spin.mjs', 'utf8');
  assert.match(patch, /dpr !== held\.current/);
  const engine = 'node_modules/ames-engine/src/engine/renderer/AdaptiveSharpness.tsx';
  if (fs.existsSync(engine)) assert.match(fs.readFileSync(engine, 'utf8'), /amesHeldSharpness/);
});
