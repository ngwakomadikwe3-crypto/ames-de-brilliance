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
  for (const code of ['R1', 'R2', 'R3', 'R4', 'R5']) {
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

test('the signet is a diamond signet, on every face', () => {
  for (const f of Object.values(variants.R5.files)) {
    const glb = readFileSync('public' + f); const n = glb.readUInt32LE(12);
    const json = JSON.parse(glb.subarray(20, 20 + n).toString());
    const stones = json.nodes.filter(x => x.extras?.ames_gemstone_id === 'stone-diamond');
    assert.ok(stones.length >= 12, `${f}: ${stones.length} stones`);
    assert.ok(json.nodes.some(x => x.name === 'Centre stone accent'), `${f}: the centre stone takes the stone choice`);
  }
  assert.match(designs, /code: 'R5'[\s\S]*?CENTRE_STONE\]/, 'the signet offers the centre stone colour');
});

test('the app picks the variant, then adds the live metal and stone', () => {
  const live = read('src/lib/design-live.ts');
  assert.match(live, /export function designModel\(/);
  assert.match(live, /const glb = designModel\(design, choice\);/);
});

test('made-to-order tiles keep their size under a single featured piece', () => {
  assert.match(read('src/app/globals.css'), /\[data-featured-piece\] \[data-custom-designs\] \.ames-piece-tile \.ames-piece-image \{ flex:none; height:clamp\(124px,31dvh,290px\); min-height:0; \}/);
});
