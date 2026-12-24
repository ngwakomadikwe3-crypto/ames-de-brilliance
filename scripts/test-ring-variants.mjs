// The made-to-order rings' Make it yours: the shape choices swap the 3D model (src/lib/design-variants.json, built by
// scripts/blender/order/order_to_app.py, every variant casting-checked); metal and stone colour recolour it live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = f => readFileSync(f, 'utf8');
const variants = JSON.parse(read('src/lib/design-variants.json'));
const designs = read('src/lib/custom-designs.ts');
const choicesOf = (code, key) => {
  const block = designs.slice(designs.indexOf(`code: '${code}'`)); const opts = block.slice(0, block.indexOf('\n  },'));
  const m = opts.match(new RegExp(`key: '${key}', label: '[^']+', choices: \\[([^\\]]+)\\]`));
  assert.ok(m, `${code} offers ${key}`); return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
};
const glbOf = code => designs.match(new RegExp(`\\.\\.\\.tmpl\\('${code}', '([^']+)'\\)`))[1];

test('every ring choice that changes the shape has its own model, on disk', () => {
  for (const code of ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10']) {
    const v = variants[code]; assert.ok(v, code);
    const lists = v.keys.map(k => choicesOf(code, k));
    const combos = lists.reduce((acc, l) => acc.flatMap(a => l.map(c => [...a, c])), [[]]);
    for (const c of combos) {
      const file = v.files[c.join('|')];
      assert.ok(file, `${code} ${c.join(' + ')}`);
      assert.ok(existsSync('public' + file), file);
    }
    // the first choice of each is the design's own model
    assert.equal(v.files[lists.map(l => l[0]).join('|')], `/atelier/designs/${code}/${code}-${glbOf(code)}.glb`, `${code} default`);
  }
});

const stonesIn = f => {
  const glb = readFileSync('public' + f); const n = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + n).toString());
  return { json, count: json.nodes.filter(x => x.extras?.ames_gemstone_id === 'stone-diamond').length };
};

test('the number of stones the client picks is the number on the piece', () => {
  const want = { R1: { 'One stone': c => c === 1, 'With pavé shoulders': c => c >= 9 },
                 R2: { 'Halo only': c => c >= 17,   // the halo hugs the stone since the ring audit: a smaller circle, one stone fewer
                       'Halo and pavé shoulders': c => c >= 26 },
                 R4: { None: c => c === 0, Five: c => c === 5, Nine: c => c === 9 },
                 R5: { 'Centre and halo': c => c >= 12, 'Centre stone only': c => c === 1 },
                 R6: { 'One stone': c => c === 1, 'With pavé shoulders': c => c >= 9 },
                 R7: { 'Three stones': c => c === 3, 'With pavé shoulders': c => c >= 11 },
                 R8: { 'Two stones': c => c === 2, 'With pavé shoulders': c => c >= 10 },
                 R9: { 'Hidden halo': c => c >= 9, 'With pavé shoulders': c => c >= 17 } };
  for (const [code, rules] of Object.entries(want)) {
    const at = variants[code].keys.indexOf('count');
    for (const [label, file] of Object.entries(variants[code].files)) {
      const n = stonesIn(file).count;
      assert.ok(rules[label.split('|')[at]](n), `${code} ${label}: ${n} stones`);
    }
  }
  for (const [label, file] of Object.entries(variants.R3.files)) assert.equal(stonesIn(file).count, Number(label.split(',')[0]), label);
});

test('the signet is a diamond signet, on every face', () => {
  for (const f of Object.values(variants.R5.files)) {
    const { json, count } = stonesIn(f);
    assert.ok(count >= 1, `${f}: ${count} stones`);
    assert.ok(json.nodes.some(x => x.name === 'Centre stone accent'), `${f}: the centre stone takes the stone choice`);
  }
  assert.match(designs, /code: 'R5'[\s\S]*?CENTRE_STONE\]/, 'the signet offers the centre stone colour');
});

test('the app picks the variant, then adds the live metal, centre stone and side stone colours', () => {
  const live = read('src/lib/design-live.ts');
  assert.match(live, /if \(side\) q\.set\('side', side\);/);
  // the stone codes must be ones the engine knows (an unknown code silently shows as diamond)
  const engine = read('node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts');
  assert.match(live, /ACCENT_GEM: Record<string, string> = STONE_ID;/);   // the 36 stones live in src/lib/house-stones.ts
  const ids = read('src/lib/house-stones.ts').match(/id: 'stone-[a-z-]+'/g).map(m => m.slice(5, -1));
  assert.equal(ids.length, 36);
  for (const id of ids) assert.ok(engine.includes(`'${id}'`), id);
  assert.match(read('scripts/prepare-gem-side.mjs'), /!\/accent\/i\.test\(o\.name\)\)o\.userData\.ames_gemstone_id=amesGemSide/);
  assert.match(read('package.json'), /prepare-gem-accent\.mjs && node scripts\/prepare-gem-side\.mjs/);
  for (const code of ['R1', 'R2', 'R5', 'R6', 'R7', 'R8', 'R9']) assert.match(designs.slice(designs.indexOf(`code: '${code}'`)).split('\n  },')[0], /METAL, RING_SIZE[\s\S]*CENTRE_STONE, SIDE_STONES\]/, code);
  for (const code of ['R3', 'R4']) assert.match(designs.slice(designs.indexOf(`code: '${code}'`)).split('\n  },')[0], /STONE_COLOUR/, code);
  assert.match(live, /export function designModel\(/);
  assert.match(live, /const glb = designModel\(design, choice\);/);
});

test('made-to-order tiles keep their size under a single featured piece', () => {
  assert.match(read('src/app/globals.css'), /\[data-featured-piece\] \[data-custom-designs\] \.ames-piece-tile \.ames-piece-image \{ flex:none; height:clamp\(124px,31dvh,290px\); min-height:0; \}/);
});

test('one product per row: Boutique pieces, made-to-order designs and gemstones', () => {
  const boutique = read('src/components/EngineBoutiquePanel.tsx');
  // house pieces of jewellers; and one worn feed for the house's own, Kids and Seniors (24 Dec 2026)
  assert.equal((boutique.match(/grid grid-cols-1[^"]*" data-one-per-row/g) || []).length, 1); assert.equal((read('src/components/AccessoryFeed.tsx').match(/grid grid-cols-1[^"]*" data-one-per-row/g) || []).length, 1); assert.equal((boutique.match(/<AccessoryFeed /g) || []).length, 2);
  assert.ok(!/grid grid-cols-2 items-start/.test(boutique), 'no two-up product grid left');
  assert.match(read('src/components/EngineCataloguePanel.tsx'), /mx-auto grid max-w-\[480px\] grid-cols-1 gap-6" data-one-per-row/);
  assert.match(read('src/app/globals.css'), /\[data-featured-piece\] \[data-custom-designs\] > \.grid \{ flex:none; grid-template-rows:none; \}/);
});
