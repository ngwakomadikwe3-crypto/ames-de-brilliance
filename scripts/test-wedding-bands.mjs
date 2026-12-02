// The wedding bands of Make it yours: every style, family and width has its model; gemstone and metal restyling
// keep the geometry byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const W = await import('../src/lib/wedding-bands.ts');
const glb = f => { const b = readFileSync('public' + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const json = raw => JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 20, new DataView(raw).getUint32(12, true))));

test('every style, family and width has a model; men have no vintage band', () => {
  for (const family of ['Women’s', 'Men’s']) for (const style of Object.keys(W.BAND_STYLES)) for (const width of W.BAND_WIDTHS) {
    const file = W.bandFile(family, style, width);
    if (family === 'Men’s' && style === 'Vintage') { assert.equal(file, ''); continue; }
    assert.ok(file && existsSync('public' + file), `${family} ${style} ${width}: ${file}`);
  }
});
test('metal choices map to the engine restyling; platinum is as built', () => {
  assert.equal(W.bandUrl('/b.glb', 'Platinum'), '/b.glb');
  assert.equal(W.bandUrl('/b.glb', 'Yellow Gold'), '/b.glb?metal=gold');
  assert.equal(W.bandUrl('/b.glb', 'Black Zirconium'), '/b.glb?metal=black-zirconium');
});
test('a gemstone band takes another stone and metal, geometry unchanged', () => {
  const raw = glb(W.bandFile('Women’s', 'Gemstone', '3'));
  const before = json(raw);
  const gems = before.nodes.filter(n => n.extras?.ames_band_gem);
  assert.ok(gems.length >= 1 && gems.every(n => n.extras.ames_gemstone_id === 'stone-sapphire'));
  const out = W.setBandGem(raw, W.BAND_GEMS.Ruby, 'Rose Gold');
  const after = json(out);
  assert.ok(after.nodes.filter(n => n.extras?.ames_band_gem).every(n => n.extras.ames_gemstone_id === 'stone-ruby'));
  assert.ok(after.nodes.filter(n => n.extras?.ames_gemstone_id === 'stone-diamond').length >= 1, 'the diamonds stay diamonds');
  assert.ok(after.materials.some(m => /rose gold/i.test(m.name)) && !after.materials.some(m => /white gold/i.test(m.name)));
  const bin = r => new Uint8Array(r, 20 + new DataView(r).getUint32(12, true));
  assert.deepEqual(bin(out), bin(raw), 'binary chunk byte for byte');
  assert.equal(new DataView(out).getUint32(8, true), out.byteLength);
});
test('only stones the studio renderer has optics for are offered', () => {
  const engine = readFileSync('node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts', 'utf8');
  for (const id of Object.values(W.BAND_GEMS)) assert.ok(engine.includes(`'${id}'`), id);
});
