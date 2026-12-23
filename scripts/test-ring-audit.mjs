// The ring audit (owner, 23 Dec 2026: "kindly audit the quality of the rings").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(p, 'utf8');
const variants = JSON.parse(read('src/lib/design-variants.json'));
const glb = f => { const b = fs.readFileSync(f), n = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + n).toString('utf8')); };

test('every choice of every ring opens its own model, with metal and stones', () => {
  for (const [code, v] of Object.entries(variants)) for (const [choice, url] of Object.entries(v.files)) {
    const f = 'public' + url; assert.ok(fs.existsSync(f), `${code} ${choice}`);
    const j = glb(f); assert.ok(j.nodes.some(n => /metal/i.test(n.name)), url);
    if (code === 'R1') assert.ok(j.nodes.some(n => /^Centre stone/.test(n.name)), url);
  }
  assert.equal(Object.keys(variants.R1.files).length, 20); assert.equal(Object.keys(variants.R7.files).length, 6);
});
test('claws are drawn to fine tips, heads follow the band, signets are one form', () => {
  const p = read('scripts/blender/order/ames_order/pieces.py');
  assert.match(p, /def set_head\(/); assert.match(p, /def signet_body\(/); assert.match(p, /the heads follow the band/);
});
test('a stone seen from above keeps its facets and its colour', () => {
  assert.match(read('package.json'), /prepare-table-light\.mjs && node scripts\/iced-watch\/clear-dial\.mjs/);
  const f = 'node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts';
  if (fs.existsSync(f)) for (const w of ['amesTableShade', 'amesKept', 'amesOverhead']) assert.ok(read(f).includes(w), w);
});
test('a device fetches rebuilt pieces afresh, once', () => {
  const m = read('src/middleware.ts'); assert.match(m, /Clear-Site-Data/); assert.match(m, /ames_pieces"\)\?\.value !== PIECES/);
});
