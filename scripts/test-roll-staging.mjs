// The Watch Roll is shown carrying its watches, and a customer can take them out (Dec 2026, the owner: "make sure the
// watches are staged inside the accessories for people to see how it works and the watch can be removed").
//   node --test scripts/test-roll-staging.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
const json = f => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
const files = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb'));

test('every roll (6 leathers x 1-4 pillows) carries one watch a pillow, in one group the page can hide', () => {
  assert.equal(files.length, 24);
  for (const f of files) {
    const j = json('public/atelier/designs/A1/' + f), n = Number(f.match(/-(\d)\.glb$/)[1]);
    const groups = j.nodes.filter(x => x.name === 'Staged watches');
    assert.equal(groups.length, 1, f + ': one staged group (re-running the staging adds none)');
    assert.deepEqual(groups[0].extras.ames_staged, { label: 'watches', design: 'W1' }, f);
    assert.equal(groups[0].children.length, n, f + ': a watch for each pillow');
    for (const c of groups[0].children) assert.ok(j.nodes[c].children.some(k => /^Watch head/.test(j.nodes[k].name)), f + ': a whole watch head');
    // carried, never unclasped or laid flat inside the roll
    assert.ok(!j.nodes.some(x => x.extras?.ames_link !== undefined || x.extras?.ames_bracelet), f + ': no bracelet controls');
    // each watch round its own suede bolster (the box pillows, which hid the bracelets, are gone)
    const bolsters = j.nodes.filter(x => x.name === 'Watch bolsters');
    assert.equal(bolsters.length, 1, f + ': one bolster mesh');
    assert.ok(!j.nodes.some(x => x.name === 'Watch pillows'), f + ': no box pillows');
    assert.ok(j.materials.some(m => m.name === 'Cream suede bolster'), f + ': cream suede, seen under the watch');
    assert.ok(j.materials.some(m => /yellow gold/i.test(m.name)) && !j.materials.some(m => /white gold/i.test(m.name)), f + ': a gold watch');
    // the roll itself is unchanged: its lid still opens
    assert.ok(j.nodes.some(x => x.extras?.ames_open?.label === 'case'), f + ': the lid');
  }
});

test('the cushion is solid: its faces look outward (inside out, one saw through it to its far wall)', () => {
  const src = readFileSync('scripts/stage-roll-watches.mjs', 'utf8');
  assert.match(src, /the cushion is inside out/); assert.match(src, /raw\(i - 47/);
});

test('the Watch Roll design says what it stages; the viewer offers to take it out and put it back', () => {
  assert.match(readFileSync('src/lib/custom-designs.ts', 'utf8'), /code: 'A1'[^]*?staged: \{ name: 'Staged watches', label: 'watches' \}/);
  const viewer = readFileSync('src/components/EngineJewelryViewer.tsx', 'utf8');
  assert.ok(viewer.includes('data-viewer-staged'));
  assert.ok(viewer.includes('`Take the ${staged.label} out`') && viewer.includes('`Put the ${staged.label} back`'));
  assert.ok(viewer.includes("new CustomEvent('ames:hide', { detail: { names: stagedOut ? [stagedNode] : [] } })"));
  const stage = readFileSync('src/components/CustomDesigns.tsx', 'utf8');
  assert.ok(stage.includes('staged={design.staged}'));
  assert.ok(stage.includes("cameraPreset={design.staged ? 'setting'"), 'the camera looks into the open roll');
});
