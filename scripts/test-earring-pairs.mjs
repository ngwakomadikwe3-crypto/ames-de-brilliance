// Earrings are shown as the pair they are sold as, with their stones intact (Dec 2026 audit), and every piece's page
// keeps the name and Make it yours above the category bar on a phone.
//   node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-earring-pairs.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './ts-resolve.mjs';
const { CUSTOM_DESIGNS } = await import('../src/lib/custom-designs.ts');

const gltf = file => { const b = readFileSync(file); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };

test('every earring design is a pair: "Earring left" and "Earring right", each with its stone tagged for the studio', () => {
  for (const d of CUSTOM_DESIGNS.filter(d => d.category === 'earrings')) {
    const j = gltf('public' + d.glb.split('?')[0]);
    const roots = j.scenes[j.scene ?? 0].nodes.map(i => j.nodes[i].name).sort();
    assert.deepEqual(roots, ['Earring left', 'Earring right'], `${d.code} ${d.name}: ${roots.join(', ')}`);
    // a stone without its tags is drawn as plain white glass: each earring keeps its own
    const tagged = j.nodes.filter(n => n.extras?.ames_gemstone_id || n.extras?.ames_optical_mode);
    assert.ok(tagged.length >= 2, `${d.code}: stone tags on ${tagged.length} nodes`);
  }
});

test('the pairing script leaves a pair alone and copies every tag', () => {
  const s = readFileSync('scripts/pair-earrings.mjs', 'utf8');
  assert.ok(s.includes("already a pair") && s.includes('setExtras({ ...node.getExtras() })') && s.includes("'Earring left'") && s.includes("'Earring right'"));
});

test('designs and Collections use the Boutique phone stage, so Make it yours is in view and clear of the page corner', () => {
  const css = readFileSync('src/app/globals.css', 'utf8');
  assert.match(css, /\[data-design-detail\] > \[data-design-stage\],\s*\.ames-app-shell \[data-collection\] > \[data-collection-stage\] \{\s*height: max\(300px, min\(calc\(100dvh/);
  assert.match(css, /\[data-piece-primary\], \.ames-app-shell \[data-collection\] \.ames-piece-info \[data-choice-summary\] \{ padding-right: 44px; \}/);
  assert.ok(readFileSync('src/components/CustomDesigns.tsx', 'utf8').includes('data-design-stage'));
  assert.ok(readFileSync('src/components/CollectionView.tsx', 'utf8').includes('data-collection-stage'));
  assert.ok(readFileSync('src/components/MakeItYours.tsx', 'utf8').includes('WebkitLineClamp: 2'));
});

test('a collection shows Make it yours under its name, before the strip of its pieces', () => {
  const v = readFileSync('src/components/CollectionView.tsx', 'utf8');
  assert.ok(v.indexOf('<MakeItYours summary={summary}') < v.indexOf('data-set-strip'), 'Make it yours must come before the set strip');
});
