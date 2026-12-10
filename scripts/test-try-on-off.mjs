// The old try-ons (3D hand, portrait, set, saved hand, camera size guide) stay switched off by one switch
// (src/lib/try-on.ts). The live camera wrist try-on (src/lib/live-try-on.ts) is built but switched off too:
// the owner judged it not good enough (Dec 2026). Its code stays, ready to switch back on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = f => readFileSync(f, 'utf8');

test('old try-ons: one switch, off', () => {
  assert.match(read('src/lib/try-on.ts'), /export const TRY_ON_ENABLED = false;/);
});

test('old try-ons: every way in is closed by the switch', () => {
  assert.match(read('src/components/FittingHand.tsx'), /if \(!TRY_ON_ENABLED \|\| /, 'the old Try on button');
  assert.match(read('src/components/SizeGuide.tsx'), /if\(!TRY_ON_ENABLED\)return null;/, 'the camera size guide');
  const coll = read('src/components/CollectionView.tsx');
  assert.match(coll, /const canTry = TRY_ON_ENABLED && /, 'the full-set try-on');
  assert.match(coll, /\{TRY_ON_ENABLED && <p [^>]*>\{t\('Try on the set:/, 'its note');
  const designs = read('src/components/CustomDesigns.tsx');
  assert.match(designs, /const canTryOn = TRY_ON_ENABLED && /);
  // the 'try-on opens when…' note was removed for a quieter page; nothing else opens a try-on there
  assert.doesNotMatch(designs, /Try-on opens when/);
  assert.match(read('src/components/CustomerProfile.tsx'), /\{TRY_ON_ENABLED && <SavedHandPanel\/>\}/, 'the saved hand');
});

test('no landing page promises a try-on', () => {
  for (const f of ['src/components/landing/Landing.tsx', 'src/app/page.tsx', 'src/app/app/page.tsx'])
    assert.ok(!/try[- ]on|try it on/i.test(read(f)), f);
});

test('live wrist try-on: off, and only ever for watches and bracelets', () => {
  const lib = read('src/lib/live-try-on.ts');
  assert.match(lib, /export const LIVE_TRY_ON_ENABLED = false;/);
  assert.match(lib, /return LIVE_TRY_ON_ENABLED && /, 'every way in goes through the switch');
  assert.match(lib, /LIVE_TRY_ON_CATEGORIES = \['watch', 'bracelet'\] as const/);
});

test('live wrist try-on: wired into the piece view and the made-to-order designs', () => {
  const fh = read('src/components/FittingHand.tsx');
  assert.match(fh, /liveTryOnFor\(/);
  assert.ok(fh.indexOf('data-live-try-on-button') < fh.indexOf('if (!TRY_ON_ENABLED || '), 'checked before the old switch');
  const designs = read('src/components/CustomDesigns.tsx');
  assert.match(designs, /const canLiveTryOn = !!design\.glb && liveTryOnFor\(design\.category\)/);
});

test('live wrist try-on: back camera on phones, photo, flip, strip', () => {
  const ui = read('src/components/LiveTryOn.tsx');
  for (const hook of ['data-live-tip', 'data-live-flip', 'data-live-shutter', 'data-live-photo', 'data-live-strip', 'data-live-piece'])
    assert.ok(ui.includes(hook), hook);
  assert.match(ui, /environment/, 'phones start on the back camera');
  assert.match(ui, /bg-black\/55/, 'the tip sits on a dark pill so it reads over skin');
  assert.match(read('src/components/ArTryOn.tsx'), /facingMode: \{ ideal: facing \}/);
});

test('live wrist try-on: every strip tile has a picture on disk', () => {
  const lib = read('src/lib/live-try-on.ts');
  assert.match(lib, /image: `\/atelier\/designs\/\$\{d\.code\}\/tile-v3\.webp`/);
  for (const f of ['public/atelier/live/iced-watch-rect.webp', 'public/atelier/live/iced-watch-slim.webp',
                   'public/atelier/designs/W1/tile-v3.webp', 'public/atelier/designs/W2/tile-v3.webp',
                   'public/atelier/designs/B1/tile-v3.webp', 'public/atelier/designs/B2/tile-v3.webp'])
    assert.ok(existsSync(f), f);
});
