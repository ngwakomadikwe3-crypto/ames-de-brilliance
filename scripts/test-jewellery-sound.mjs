// node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-jewellery-sound.mjs
// The jewellery's own sounds (jewellery-sound.ts) and the hand gestures taken out of the viewers (owner, 21 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { kindOf, metalOf } from '../src/lib/jewellery-sound.ts';

test('each piece makes the sound its kind makes', () => {
  assert.equal(kindOf('/ames-engine/ames-pear-fringe-necklace/web/pear-fringe-necklace-v3.glb'), 'chain');
  assert.equal(kindOf('/ames-engine/ames-diamond-tennis-bracelet/web/tennis.glb'), 'chain');
  assert.equal(kindOf('/ames-engine/ames-iced-watch/web/watch-square.glb'), 'watch');
  assert.equal(kindOf('/ames-engine/ames-pear-drop-earrings/web/earrings-oval.glb'), 'earrings');
  assert.equal(kindOf('/atelier/designs/R1/solitaire.glb'), 'ring');
  assert.equal(kindOf('/atelier/designs/K2/bangle.glb'), 'bangle');
});

test('each metal is read from the model address', () => {
  assert.equal(metalOf('/x/ring.glb?metal=rose-gold'), 'rose');
  assert.equal(metalOf('/x/ring.glb?metal=gold'), 'yellow');
  assert.equal(metalOf('/x/ring.glb?metal=white-gold'), 'white');
  assert.equal(metalOf('/x/ring.glb?metal=palladium'), 'platinum');
  assert.equal(metalOf('/x/watch-steel.glb'), 'steel');
});

test('sounds wait for a touch, can be switched off, and stay quiet', () => {
  const s = readFileSync('src/lib/jewellery-sound.ts', 'utf8');
  assert.match(s, /hasBeenActive\) return null/, 'silent until the customer has touched the page');
  assert.match(s, /!readSoundsOn\(\)/, 'the switch is honoured');
  assert.match(s, /out\.gain\.value = 0\.55/);
  const viewer = readFileSync('src/components/EngineJewelryViewer.tsx', 'utf8');
  assert.match(viewer, /data-viewer-sounds/, 'the viewer menu has the switch');
  assert.match(readFileSync('src/components/CustomerProfile.tsx', 'utf8'), /data-profile-sounds/, 'Profile has the switch');
  assert.ok(existsSync('src/app/dev/sounds/page.tsx'));
  assert.match(readFileSync('src/app/dev/sounds/page.tsx', 'utf8'), /NODE_ENV !== 'development'\) notFound\(\)/, 'the sound board is development only');
});

test('no hand-gesture control in the 3D viewers (try-on and hand scan keep the camera)', () => {
  for (const f of ['EngineJewelryViewer', 'ChatVisualStage', 'CollectionScene'])
    assert.doesNotMatch(readFileSync(`src/components/${f}.tsx`, 'utf8'), /HandClasp|data-viewer-gestures/, f);
  assert.match(readFileSync('src/components/LiveHand.tsx', 'utf8'), /<HandClasp/, 'live hand try-on still uses the camera');
  assert.match(readFileSync('src/components/SavedHandPanel.tsx', 'utf8'), /<HandClasp/, 'hand scan still uses the camera');
});
