import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadMediaContent, searchMedia, isMediaReview } from '../src/lib/ames-media-content.ts';
import { localMediaInteractionStore } from '../src/lib/ames-media-interactions.ts';

const root = new URL('../public/ames-engine/', import.meta.url);
const fetcher = async url => {
  try { return { ok: true, json: async () => JSON.parse(await readFile(new URL(url.replace('/ames-engine/', ''), root), 'utf8')) }; }
  catch { return { ok: false }; }
};

test('engine items keep exact asset identity and approval state', async () => {
  const records = await loadMediaContent(fetcher);
  // the Media catalogue leads with the House's own pieces (earrings, iced watch, tennis bracelet, solitaire), then the
  // studio's motion studies
  assert.equal(records.length, 14);
  assert.deepEqual([...new Set(records.map(record => record.assetId))], ['ames-pear-drop-earrings', 'ames-iced-watch', 'ames-tennis-bracelet', 'demo-pave-solitaire', 'dev-test-solitaire-mount', 'dev-test-pendant-001']);
  assert.ok(records.every(record => record.product.assetId === record.assetId));
  assert.ok(records.every(isMediaReview));
  assert.equal(records.filter(record => record.mediaType === 'video').length, 4);
  assert.equal(records[0].poster, '/ames-engine/ames-pear-drop-earrings/web/poster-v4.webp');
});

test('search uses supplied name and category without invented metal or shape', async () => {
  const records = await loadMediaContent(fetcher);
  assert.equal(searchMedia(records, 'openwork pavé ring').length, 0);   // the openwork study left the catalogue
  assert.equal(searchMedia(records, 'ring').length, 6);
  assert.equal(searchMedia(records, 'earrings').length, 1);
  assert.ok(searchMedia(records, 'earrings').every(record => record.product.assetId === 'ames-pear-drop-earrings'));
  assert.equal(searchMedia(records, 'pendant').length, 5);
  assert.ok(searchMedia(records, 'pendant').every(record => record.product.assetId === 'dev-test-pendant-001'));
  assert.equal(searchMedia(records, 'yellow gold').length, 0);
  assert.equal(searchMedia(records, 'round diamond').length, 0);
});

test('local interaction boundary persists toggles and comments', () => {
  const values = new Map();
  globalThis.window = { localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) } };
  const key = 'asset:media';
  assert.deepEqual(localMediaInteractionStore.read(key), { liked: false, saved: false, comments: [] });
  const next = { liked: true, saved: true, comments: [{ id: 'one', text: 'Beautiful', createdAt: '2026-09-22T00:00:00Z' }] };
  localMediaInteractionStore.write(key, next);
  assert.deepEqual(localMediaInteractionStore.read(key), next);
  delete globalThis.window;
});

test('current ring Media rejects metadata from the archived geometry revision', async () => {
  const altered = async url => {
    const response = await fetcher(url);
    const value = await response.json();
    if (url.endsWith('/dev-test-solitaire-mount/app/boutique.json')) value.revisionId = 'dev-test-solitaire-mount:0';
    return { ok: true, json: async () => value };
  };
  await assert.rejects(() => loadMediaContent(altered), /AMES Media metadata mismatch/);
});

test('ring presentation uses the current render and keeps old motion out of customer media', async () => {
  const [media, boutique, chat, archived] = await Promise.all(['media.json','boutique.json','chat.json','media-revision1.json'].map(path => readFile(new URL(`dev-test-candidate-ring/app/${path}`,root),'utf8').then(JSON.parse)));
  assert.equal(media.revisionId, boutique.revisionId);
  assert.equal(media.revisionId, chat.revisionId);
  assert.equal(media.items.length, 1);
  assert.equal(media.items[0].path, boutique.heroImage);
  assert.equal(chat.heroImage, boutique.heroImage);
  assert.ok(archived.items.some(item => item.mediaType === 'video'));
  assert.equal(media.visualApproval, 'pending');
  assert.equal(media.publicationStatus, 'review');
});
