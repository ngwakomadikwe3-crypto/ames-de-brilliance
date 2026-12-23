// The audit of 23 Dec 2026: the withdrawn name, who may open what, one quality in the hand and at rest, step cuts, and
// the numerals on every watch. Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-house-audit.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
process.env.SESSION_SECRET = 'test-secret-test-secret-test-secret-1234';
const { currentName } = await import('../src/lib/house-name.ts');
const { createPartner, readPartner, routeAccess } = await import('../src/lib/partner-session.ts');
const { CUSTOM_DESIGNS, designConfiguration, defaultChoice } = await import('../src/lib/custom-designs.ts');
const { designLiveUrl } = await import('../src/lib/design-live.ts');
const { dressDial, wordShapes, wordWidth, ROMAN } = await import('../src/lib/watch-dial.ts');
const { dialFaceOf } = await import('../src/lib/dial-faces.ts');
const { customiseFromChat } = await import('../src/lib/chat-customise.ts');

test('the withdrawn name and its trade desk never reach a page', () => {
  for (const s of ['Ames de Brilliante trade desk', 'the AMES DE BRILLIANTE Trading Desk', 'HOUSEofAMES trade desk', "Ames de Brilliante's stone trade desk"]) assert.equal(currentName(s), 'HOUSEofAMES');
  assert.equal(currentName('By Ames de Brilliante'), 'By AMES');
  assert.deepEqual(currentName({ ref: 'ADB-012', list: ['ames de brilliance'] }), { ref: 'AMES-012', list: ['AMES'] });
  assert.equal(currentName('James de Brilliante'), 'James de Brilliante');
  const when = new Date(); assert.equal(currentName({ when }).when, when);
});

test('partners open their own records only; staff pages stay with staff', async () => {
  const q = s => new URLSearchParams(s), t = await readPartner(await createPartner('trader', 'T-1', 'id1')), m = await readPartner(await createPartner('model', 'M-1', 'id2'));
  assert.equal(t.c, 'T-1');
  const pass = await createPartner('trader', 'T-1', 'id1'); assert.equal(await readPartner(pass.slice(0, -3) + 'AAA'), null); assert.equal(await readPartner(''), null);
  assert.equal(routeAccess('/api/trader/T-1', 'GET', q(), t), 'partner'); assert.equal(routeAccess('/api/trader/T-2', 'GET', q(), t), 'staff');
  assert.equal(routeAccess('/api/trader/T-1', 'GET', q(), null), 'staff'); assert.equal(routeAccess('/api/models/M-1', 'GET', q(), m), 'partner');
  assert.equal(routeAccess('/api/models/M-1', 'GET', q(), t), 'staff');
  for (const p of ['/dashboard', '/dashboard/', '/reports', '/api/requests', '/api/site-invites', '/api/stones/x']) for (const who of [null, t, m]) assert.equal(routeAccess(p, 'GET', q(), who), 'staff', p);
  assert.equal(routeAccess('/api/intelligence/orders', 'POST', q(), null), 'open'); assert.equal(routeAccess('/api/intelligence/orders', 'GET', q(), t), 'staff');
  assert.equal(routeAccess('/app', 'GET', q(), null), 'open');
});

test('the engine patches for one quality and for step cuts run before dev and before the build', () => {
  const p = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  for (const s of ['prepare-steady-quality.mjs', 'prepare-step-cuts.mjs', 'prepare-dial-param.mjs']) for (const k of ['predev', 'prebuild']) assert.ok(p[k].includes(s), `${s} in ${k}`);
  const gem = readFileSync('node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts', 'utf8');
  assert.ok(gem.includes('isStepCut') && gem.includes('amesMotion'));
});

const watch = (extra = []) => {
  const root = new Group(), head = new Group(); head.name = 'Watch head'; root.add(head);
  const pts = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, b = (i + 1) / 48 * Math.PI * 2; pts.push(0, 0, 0, Math.cos(a) * 15, Math.sin(a) * 15, 0, Math.cos(b) * 15, Math.sin(b) * 15, 0); }
  const dial = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pts), 3)), new MeshStandardMaterial()); dial.name = 'Dial'; head.add(dial);
  for (const n of ['Dial numerals', 'Hour hand', 'Minute hand', 'Second hand', ...extra]) { const o = new Mesh(new BufferGeometry(), new MeshStandardMaterial()); o.name = n; head.add(o); }
  return { root, head, dial, get: n => head.getObjectByName(n) };
};
test('a watch changes its numerals and goes back exactly as it was designed', () => {
  const w = watch(), own = w.dial.material;
  for (const face of ['roman', 'numbers', 'markers', 'digital', 'roman', 'digital']) {
    assert.ok(dressDial(w.root, face)); assert.equal(w.get('Dial numerals').visible, false);
    assert.equal(w.get('Hour hand').visible, face !== 'digital', 'a digital face has no hands');
    assert.equal(w.head.children.filter(o => o.name === 'AMES dial face').length, 1);
    if (face !== 'digital') assert.equal(w.get('AMES dial face').children.length, face === 'markers' ? 13 : 12);
    for (const o of w.get('AMES dial face').children) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; assert.ok(Math.hypot(o.position.x, o.position.y) + Math.max(b.max.x, b.max.y) * .7 < 15.2, `${face} stays on the dial`); }
  }
  assert.ok(dressDial(w.root, null)); assert.equal(w.dial.material, own); assert.ok(w.head.children.every(o => o.visible && o.name !== 'AMES dial face'));
  assert.equal(dressDial(w.root, null), false);
  const dated = watch(['Date window frame']); dressDial(dated.root, 'roman'); assert.equal(dated.get('AMES dial face').children.length, 11, 'the date keeps its place at three');
});
test('every numeral can be drawn', () => { for (const s of [...ROMAN, ...Array.from({ length: 12 }, (_, i) => String(i + 1)), 'AMES', 'SUN 28', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT 30']) { assert.ok(wordShapes(s, 1).length >= 1, s); assert.ok(wordWidth(s, 1) > 0); } });

test('all house watches offer numbers, Roman numerals, markers and digital', () => {
  const watches = CUSTOM_DESIGNS.filter(d => d.category === 'watch'); assert.ok(watches.length >= 8);
  for (const d of watches) {
    const o = d.options.find(x => x.key === 'numerals'); assert.deepEqual([...o.choices].sort(), ['Digital', 'Markers', 'Numbers', 'Roman numerals'], d.code);
    const base = defaultChoice(d); assert.equal(dialFaceOf(designLiveUrl(d, base)), null, `${d.code} opens as designed`);
    for (const c of o.choices.slice(1)) { const url = designLiveUrl(d, { ...base, numerals: c }); assert.ok(dialFaceOf(url), `${d.code} ${c}`); assert.match(designConfiguration(d, { ...base, numerals: c }), new RegExp(d.code === 'W1' && c === 'Markers' ? 'baguette markers' : `Numerals: ${c}`)); }
    assert.ok(!designConfiguration(d, base).includes('Numerals:'));
    const said = customiseFromChat(`show me the ${d.name.replace(/^The /, '')} with a digital dial`); assert.equal(said?.choice.numerals, 'Digital', d.name);
  }
  const w1 = CUSTOM_DESIGNS.find(d => d.code === 'W1');
  assert.ok(designConfiguration(w1, defaultChoice(w1)).includes('Dial: White lacquer, Roman numerals'), 'the words its prices were saved under');
  assert.ok(designConfiguration(w1, { ...defaultChoice(w1), numerals: 'Numbers' }).includes('Dial: White lacquer · '));
  assert.ok(!designConfiguration(w1, { ...defaultChoice(w1), numerals: 'Digital' }).includes('Dial:'), 'a digital face is black glass, not lacquer');
});
