// Regression tests for the personal hand try-on fit (hand-fit.ts) and the guided capture (hand-capture.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute, Group, Object3D, Vector3 } from 'three';
import { skinSection, braceletOval, ellipsePerimeter, layLinks } from '../src/lib/hand-fit.ts';
import { albedoForStudio, checkFrame, handLabel, viewOf } from '../src/lib/hand-capture.ts';

// a finger: an elliptical tube (half widths 8 x 7 mm) whose centre is off the bone line, with a neighbour finger beside it
function fingers() {
  const pos = [];
  const tube = (cx, cy, hs, hu) => { for (let z = -6; z <= 6; z += 0.5) for (let k = 0; k < 48; k++) { const t = (k / 48) * Math.PI * 2; pos.push(cx + hs * Math.cos(t), cy + hu * Math.sin(t), z); } };
  tube(2, -1.5, 8, 7);       // the ring finger, 2 mm to the side and 1.5 mm toward the palm of the bone
  tube(18.5, -1, 8, 7);      // its neighbour, 0.5 mm away at the web
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const n = pos.length / 3; g.setAttribute('skinIndex', new Float32BufferAttribute(new Array(n * 4).fill(0), 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  return g;
}

test('the ring is fitted to the skin, not the bone line, and ignores the finger beside it', () => {
  const sec = skinSection(fingers(), null, new Vector3(), new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(1, 0, 0), 1.2, 16);
  assert.ok(sec, 'a section is found');
  assert.ok(Math.abs(sec.centre.x - 2) < 0.6 && Math.abs(sec.centre.y + 1.5) < 0.6, `centre ${sec.centre.x.toFixed(2)}, ${sec.centre.y.toFixed(2)}`);
  assert.ok(Math.abs(sec.halfSide - 8) < 0.7, `half width ${sec.halfSide.toFixed(2)}`);
  assert.ok(Math.abs(sec.top - 7) < 0.7, `back of the finger, from the centre, at ${sec.top.toFixed(2)}`);
});

test('a linked bracelet keeps its length: snug at the sides, the slack hangs toward the palm', () => {
  const ov = braceletOval(175, 27, 19, 1.6);
  assert.ok(Math.abs(ellipsePerimeter(ov.a, ov.b) - 175) < 0.5, 'perimeter = bracelet length');
  assert.ok(Math.abs(ov.a - (27 + 0.9 + 1.6)) < 1e-6, 'sides keep only their clearance');
  assert.ok(ov.drop > 0, 'the slack drops');
  const snug = braceletOval(140, 27, 19, 1.6); assert.equal(snug.drop, 0);
});

test('links are re-laid rigidly: their spacing along the bracelet is kept', () => {
  const parent = new Group(), links = [], n = 40, R = 25.6;
  for (let i = 0; i < n; i++) { const o = new Object3D(); const t = (i / n) * Math.PI * 2; o.position.set(R * Math.cos(t), R * Math.sin(t), 0); parent.add(o); links.push(o); }
  const gaps = () => links.map((l, i) => l.position.distanceTo(links[(i + 1) % n].position));
  const before = gaps();
  const ov = braceletOval(2 * Math.PI * R, 22, 15, 1.2);
  const restore = layLinks(links, new Vector3(0, 0, 1), new Vector3(), { a: ov.a, b: ov.b, e1: new Vector3(1, 0, 0), e2: new Vector3(0, 1, 0), shift: new Vector3() });
  const after = gaps();
  after.forEach((g, i) => assert.ok(Math.abs(g - before[i]) < 0.25, `gap ${i}: ${before[i].toFixed(2)} -> ${g.toFixed(2)}`));
  restore(); gaps().forEach((g, i) => assert.ok(Math.abs(g - before[i]) < 1e-6));
});

test('capture: handedness from the tracker label, views from the facing, specific guidance', () => {
  assert.equal(handLabel('Right'), 'right'); assert.equal(handLabel('Left'), 'left'); assert.equal(handLabel(undefined), null);
  assert.equal(viewOf(0.9), 'back'); assert.equal(viewOf(-0.9), 'palm'); assert.equal(viewOf(0.1), 'side'); assert.equal(viewOf(0.4), null);
  // a hand whose wrist runs off the bottom of the frame
  const low = Array.from({ length: 21 }, (_, i) => ({ x: 0.5, y: 0.97 - (i ? 0.3 + (i % 4) * 0.03 : 0), z: 0 }));
  assert.equal(checkFrame(low, 'back', 'right', 0.75, 0).message, 'Move back slightly so your wrist is visible.');
});

test('the captured skin colour is corrected for the studio light (darker, warmer), never lighter', () => {
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  for (const seen of ['#edc9a9', '#ddb390', '#8d5a3c', '#4a2c1e']) {
    const a = hex(albedoForStudio(seen)), s = hex(seen);
    a.forEach((v, i) => assert.ok(v <= s[i], `${seen} channel ${i}`));
    assert.ok(a[0] / Math.max(1, a[2]) >= s[0] / Math.max(1, s[2]), `${seen} keeps its warmth`);
  }
});

import { braceletHang, sizeForRing, fingerRingMm, RING_SIZES, wristAround } from '../src/lib/hand-fit.ts';

test('a bracelet hangs the way gravity pulls: toward the palm, the back, or the side', () => {
  const L = 175, hs = 27, hu = 19;
  const palmDown = braceletHang(L, hs, hu, 1.6, { s: 0, u: -1 });
  const palmUp = braceletHang(L, hs, hu, 1.6, { s: 0, u: 1 });
  const side = braceletHang(L, hs, hu, 1.6, { s: 1, u: 0 });
  for (const h of [palmDown, palmUp, side]) assert.ok(Math.abs(ellipsePerimeter(h.a, h.b) - L) < 0.5, 'keeps its length');
  assert.ok(palmDown.centre.u < -1 && palmUp.centre.u > 1, 'slack follows gravity');
  assert.ok(side.centre.s > 1 && Math.abs(side.centre.u) < 1e-6, 'sideways too');
  // resting on the wrist's top: the oval's top touches the wrist (plus clearance) on the side gravity pulls away from
  assert.ok(Math.abs(palmUp.b - palmUp.centre.u - (hu + 0.9 + 1.6)) < 1e-6);
});

test('a known ring size sets the hand size; sizes map US to UK/SA with the right bore', () => {
  const us7 = RING_SIZES.find(r => r.us === 7);
  assert.equal(us7.uk, 'N½'); assert.ok(Math.abs(us7.mm - 17.32) < 0.05);
  const w = 18.5, k = sizeForRing(w, us7.mm);
  assert.ok(Math.abs(fingerRingMm(w * k) - us7.mm) < 1e-6, 'the scaled finger takes the ring exactly');
  assert.ok(Math.abs(wristAround(60, 40) - Math.PI * (3 * 50 - Math.sqrt(110 * 90))) < 0.5);
});


test('nails the customer chose are not counted as finger: long nails keep the finger its own length', async () => {
  const { shapeFromMorph, templateMorph } = await import('../src/lib/hand-morph.ts');
  const TM = { joints: Array.from({ length: 21 }, (_, i) => [0, i * 4, 0]), fingers: [18, 17, 17, 16, 14], fingersMid: [16, 15, 15, 14, 12], palm: 80, wrist: 55, wristDepth: 40 };
  const morph = { version: 1, side: 'right', bones: templateMorph(TM).bones, widthBase: [null, null, null, null, null], widthMid: [null, null, null, null, null], palm: null, wrist: null, middle: 80, sizeFrom: 'photo', fingerLength: 1, toneShift: 0 };
  const plain = shapeFromMorph(TM, morph), nails = shapeFromMorph(TM, { ...morph, nailShape: { length: 5.4, outline: 'square' } });
  const tipLen = s => Math.hypot(...[0, 1, 2].map(k => s.joints[12][k] - s.joints[11][k]));
  assert.ok(tipLen(nails) < tipLen(plain), 'the last bone is shorter once the nail is known');
});
