import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import * as THREE from 'three';
import { arrangeTray } from '../src/lib/unclasp.ts';
import { currentName } from '../src/lib/house-name.ts';

const read = p => fs.readFileSync(p, 'utf8');
const OLD = /ames[\s_-]+de[\s_-]+brillian/i;

test('the withdrawn name is nowhere in the app, its public text or its 3D files', () => {
  const files = execSync('git ls-files src public', { maxBuffer: 1e8 }).toString().split('\n')
    .filter(f => /\.(ts|tsx|css|json|html|svg|md|txt|glb)$/.test(f) && f !== 'src/lib/house-name.ts' && fs.existsSync(f));
  for (const f of files) {
    let text;
    if (f.endsWith('.glb')) {   // the file's own JSON: names, titles, credits
      const fd = fs.openSync(f, 'r'), head = Buffer.alloc(20); fs.readSync(fd, head, 0, 20, 0);
      const json = Buffer.alloc(head.readUInt32LE(12)); fs.readSync(fd, json, 0, json.length, 20); fs.closeSync(fd); text = json.toString('utf8');
    } else text = read(f);
    assert.ok(!OLD.test(text), `${f} still carries it`);
  }
});

test('the first watches, whose dials printed it, are gone and old links open today\'s watch', () => {
  const web = 'public/ames-engine/ames-iced-watch/web/';
  for (const n of ['watch', ...[2, 3, 4, 5, 6, 7, 8, 9].map(v => 'watch-v' + v)]) assert.ok(!fs.existsSync(`${web}${n}.glb`), n);
  assert.match(read('next.config.ts'), /watch-v:old\(\[2-9\]\)\.glb/);
});

test('text saved before the change is shown as AMES; addresses are left alone', () => {
  assert.deepEqual(currentName([{ caption: 'Ames de Brilliante, new', url: 'https://x.io/ames-de-brilliante.mp4', n: 3, none: null }]),
    [{ caption: 'AMES, new', url: 'https://x.io/ames-de-brilliante.mp4', n: 3, none: null }]);
});

test('the jewellery is signed AMES: the lid, the photographs, the watch backs and clasps', () => {
  assert.match(read('src/lib/boutique-stands.ts'), /fillText\('AMES'/);
  assert.match(read('src/components/CollectionView.tsx'), /data-lid-wordmark[\s\S]{0,260}<AmesMark/);
  for (const f of ['ames_watch_parts', 'create_w1_classic_pave', 'create_w2_square_boutique']) assert.doesNotMatch(read(`scripts/blender/${f}.py`), /HOUSE ?of ?AMES['"]/i);
});

test('the case only moves when a hand moves it', () => {
  const s = read('src/components/CollectionScene.tsx');
  assert.doesNotMatch(s, /idleSince/);
  assert.match(s, /stay\(\)/);
});

test('the intro is short', () => {
  const s = read('src/components/VideoIntro.tsx');
  assert.match(s, /intro-v2\.mp4/); assert.match(s, /finish\(\), 4000\)/);
  const b = fs.readFileSync('public/intro/intro-v2.mp4'), i = b.indexOf('mvhd');
  assert.ok(b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16) <= 2);
});

test('unclasped, no piece lies over another and all stay inside the case', () => {
  const box = (w, d) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(w, 6, d, 12, 1, 12))); return g; };
  for (const withRing of [true, false]) {
    const items = [{ category: 'necklace', root: box(150, 70) }, { category: 'earrings', root: box(70, 62) }, { category: 'bracelet', root: box(62, 50) }, { category: 'watch', root: box(190, 34) }, { category: 'ring', root: box(52, 34) }];
    assert.ok(arrangeTray(items, withRing) >= 3);
    const boxes = items.map(i => { i.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(i.root); });
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => assert.ok(!a.intersectsBox(b))));
  }
});

test('laid open, a drop points away from the neck and never sinks into the velvet', () => {
  const s = read('src/lib/boutique-stands.ts');
  assert.match(s, /const back = hang < 0/); assert.match(s, /Math\.max\(L\.lift\[i\], -best\)/);
});
