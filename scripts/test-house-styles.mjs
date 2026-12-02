// The necklace, bracelet and bangle styles of Make it yours: each style and stone shape is a real model, its main
// stones can be set to a gemstone, pendants carry a framing focus, and quotes name the chosen style.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const H = await import('../src/lib/house-styles.ts');
const W = await import('../src/lib/wedding-bands.ts');
const glb = f => { const b = readFileSync('public' + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const json = raw => JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 20, new DataView(raw).getUint32(12, true))));
const all = [['necklace', '', H.NECKLACE_STYLES], ['bracelet', 'Bracelets', H.BRACELET_STYLES], ['bracelet', 'Bangles', H.BANGLE_STYLES]];

test('every style and shape has a model with stones; unshaped styles fall back to round', () => {
  for (const [kind, family, styles] of all) for (const [style, slug] of Object.entries(styles)) for (const shape of H.STONE_SHAPES) {
    const file = H.houseStyleFile(kind, family, style, shape);
    assert.ok(file && existsSync('public' + file), `${style} ${shape}: ${file}`);
    if (!H.SHAPED.has(slug)) assert.ok(file.endsWith('-round.glb'), `${style} is built round only`);
    const nodes = json(glb(file)).nodes;
    assert.ok(nodes.some(n => n.extras?.ames_gemstone_id), `${file} has stones`);
    assert.ok(nodes.some(n => n.extras?.ames_band_gem), `${file} tags its main stones for gemstones`);
  }
  assert.equal(H.houseStyleFile('ring', 'Women’s', 'Tennis', 'Round'), '');
  assert.equal(H.houseStyleFile('necklace', '', 'Original', 'Round'), '');
});
test('chains are built link by link (unclasp, lay flat, try on); bangles are solid', () => {
  for (const [kind, family, styles] of all) for (const style of Object.keys(styles)) {
    const j = json(glb(H.houseStyleFile(kind, family, style, 'Round')));
    const info = j.nodes.map(n => n.extras?.ames_bracelet).find(Boolean);
    if (family === 'Bangles') { assert.equal(info, undefined, style); continue; }
    assert.ok(info && info.links === j.nodes.filter(n => typeof n.extras?.ames_link === 'number').length, style);
    if (kind === 'necklace') assert.equal(info.lay, 'hang');
  }
});
test('pendants and the riviera carry a framing focus; the engine reads it', () => {
  for (const style of ['Bow Tie', 'Illusion', 'Cluster', 'Prong Set']) {
    const f = json(glb(H.houseStyleFile('necklace', '', style, 'Round'))).nodes.filter(n => n.extras?.ames_focus);
    assert.equal(f.length, 1, style); assert.ok(!f[0].scale, `${style}: focus in the piece's millimetres`);
  }
  const engine = readFileSync('node_modules/ames-engine/src/engine/jewelry/PhysicalStudioModel.tsx', 'utf8');
  assert.ok(engine.includes('ames_focus') && engine.includes('amesFrameRatio'), 'run scripts/prepare-frame-focus.mjs');
});
test('a gemstone bracelet sets only its main stones', () => {
  const raw = glb(H.houseStyleFile('bracelet', 'Bracelets', 'Tennis', 'Pear'));
  const after = json(W.setBandGem(raw, W.BAND_GEMS.Emerald, 'Yellow Gold'));
  assert.ok(after.nodes.filter(n => n.extras?.ames_band_gem).every(n => n.extras.ames_gemstone_id === 'stone-emerald'));
});
test('quotes and titles name the chosen style', () => {
  assert.equal(H.styleTitle('ring', 'Women’s', 'Gemstone'), 'Women’s Gemstone wedding band');
  assert.equal(H.styleTitle('ring', 'Men’s', 'Diamond Set'), 'Men’s Diamond Set wedding band');
  assert.equal(H.styleTitle('necklace', '', 'Bow Tie'), 'Bow Tie necklace');
  assert.equal(H.styleTitle('bracelet', 'Bracelets', 'Tennis'), 'Tennis bracelet');
  assert.equal(H.styleTitle('bracelet', 'Bangles', 'Fancy Bangles'), 'Crossover bangle');
  const route = readFileSync('src/app/api/manufacturing-enquiries/route.ts', 'utf8');
  assert.ok(/const title=q\.title\|\|q\.color/.test(route) && route.includes('sendStoneRequestNotice(ref,title,'));
});
test('try-on wears the chosen metal in a warm lit studio, never black', async () => {
  const dress = readFileSync('src/lib/ar/jewel-dress.ts', 'utf8');
  for (const m of ['gold', 'rose-gold', 'white-gold', 'palladium', 'black-zirconium']) assert.ok(dress.includes(`'${m}'`) || dress.includes(`${m}:`), m);
  for (const f of ['src/components/CloneTryOn.tsx', 'src/components/FittingHandScene.tsx'])
    assert.match(readFileSync(f, 'utf8'), /createMetalStudioEnvironment\([^)]*'#a39d93'\)/, f);
});
