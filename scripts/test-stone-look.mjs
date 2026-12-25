// The quality of the stones, measured (the owner, 25 Dec 2026: "fix it once and for all and lock in the good quality stones").
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { CUTS, LAMPS, LOOK, measure } from './stone-bench.mjs';
const VIEWS = [{ yaw: 25, rise: 42 }, { yaw: 200, rise: 35 }, { yaw: 110, rise: 55 }, { yaw: 12, rise: 80 }, { yaw: 12, rise: 80, tip: 80 }, { yaw: 0, rise: 89, tip: 90 }];   // the last two hang, facing the viewer; the very last dead-on, as on a watch
const mean = (cut, look) => { const m = VIEWS.map(v => measure(cut, { ...v, look })); return Object.fromEntries(['dark', 'blank', 'grey', 'cool'].map(k => [k, m.reduce((a, b) => a + b[k], 0) / m.length])); };
// how dark each cut's finished stone is, as approved on 25 Dec 2026: a quarter less, and the stones are going grey again
const DARK = { round: .126, oval: .263, pear: .289, cushion: .163, princess: .189, emerald: .177 };
for (const cut of Object.keys(CUTS)) test(`${cut}: true blacks, whites with shading, no smoke, and never a cream tint`, () => {
  const m = mean(cut); assert.ok(m.dark > DARK[cut] * .75 && m.dark < DARK[cut] * 1.3, `dark ${m.dark}`); assert.ok(m.blank < .18, `blank white ${m.blank}`); assert.ok(m.grey < .12, `one flat grey ${m.grey}`); assert.ok(m.cool > 1 && m.cool < 14, `white balance ${m.cool}`);
});
test('the meter sees the old faults: smoke, and lights that burn out', () => {
  for (const c of ['round', 'pear']) assert.ok(mean(c, { smoke: .5, left: .3 }).dark < DARK[c] * .75, 'smoke lifts the blacks'); assert.ok(mean('round', { gain: 5, knee: 0, curve: 0 }).blank > .18, 'too much light burns the whites');
});
test('the engine draws with the very numbers measured here', () => {
  const E = 'node_modules/ames-engine/src/engine/', gem = readFileSync(E + 'materials/PhysicalStudioGem.ts', 'utf8'), room = readFileSync(E + 'renderer/createStripStudioEnvironment.ts', 'utf8');
  assert.match(gem, new RegExp(`AMES_REAL_LIGHT = ${LOOK.gain}\\b`)); assert.match(gem, /amesHeadShadow: \{ value: amesReal \? \(small \? \.35 : \.6\) /); assert.match(gem, /amesSpread: \{ value: amesWhite \? \.02 /); assert.match(gem, /specularIntensity = \.5 /);
  assert.ok(gem.includes('throughput * .02') && gem.includes('smoothstep(.86, .975, dot(d, toEye))') && gem.includes('vec3(.4)), m = y * k, over = max(m - .55, 0.)')); assert.doesNotMatch(gem, /amesSettle|vec3\(\.46\)/);
  assert.equal((room.match(/\. \* lamp\(d, /g) ?? []).length, LAMPS.length); assert.ok(room.includes('1.3 * pow(up, 1.2) * (.15 + 1.36 * gaps)') && room.includes('vec3(.975, .995, 1.03)'));
});
