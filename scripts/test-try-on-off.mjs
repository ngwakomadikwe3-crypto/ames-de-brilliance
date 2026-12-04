// Try-on is switched off across the app: one switch (src/lib/try-on.ts) closes every way in, and no page offers it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(f, 'utf8');

test('one switch, off', () => {
  assert.match(read('src/lib/try-on.ts'), /export const TRY_ON_ENABLED = false;/);
});

test('every way in is closed by the switch', () => {
  assert.match(read('src/components/FittingHand.tsx'), /if \(!TRY_ON_ENABLED \|\| /, 'the Try on button on Boutique, Gemstones and designs');
  assert.match(read('src/components/SizeGuide.tsx'), /if\(!TRY_ON_ENABLED\)return null;/, 'the camera size guide');
  const coll = read('src/components/CollectionView.tsx');
  assert.match(coll, /const canTry = TRY_ON_ENABLED && /, 'the full-set try-on');
  assert.match(coll, /\{TRY_ON_ENABLED && <p [^>]*>\{t\('Try on the set:/, 'its note');
  const designs = read('src/components/CustomDesigns.tsx');
  assert.match(designs, /const canTryOn = TRY_ON_ENABLED && /);
  assert.match(designs, /\{TRY_ON_ENABLED && !canTryOn && <section/);
  assert.match(read('src/components/CustomerProfile.tsx'), /\{TRY_ON_ENABLED && <SavedHandPanel\/>\}/, 'the saved hand');
});

test('no page promises a try-on', () => {
  for (const f of ['src/components/landing/Landing.tsx', 'src/app/page.tsx', 'src/app/app/page.tsx'])
    assert.ok(!/try[- ]on|try it on/i.test(read(f)), f);
});
