import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
// Reuse the canonical Engine's installed browser test runtime; no download/install.
import { webkit, devices, launchMobile, launchDesktop, openApp } from './qa-browser.mjs';
const browser = await launchMobile();
try {
  const page = await browser.newPage(devices['iPhone 13']);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/chats', route => route.fulfill({ json: [] }));
  // the house's own pieces (the development pieces are hidden from customers): the earrings' metadata arrives late
  // and their model fails; the necklace's metadata fails outright
  const EARRINGS = 'ames-pear-drop-earrings', NECKLACE = 'ames-pear-fringe-necklace';
  const chatDefault = JSON.parse(await readFile(new URL('../src/lib/chat-default.json', import.meta.url), 'utf8'));
  const earrings = JSON.parse(await readFile(new URL(`../public/ames-engine/${EARRINGS}/app/chat.json`, import.meta.url), 'utf8'));
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route(`**/${EARRINGS}/app/chat.json`, async route => { await held; await route.continue(); });
  await page.route(`**/${NECKLACE}/app/chat.json`, route => route.fulfill({ status: 503, body: 'Test unavailable' }));
  await openApp(page, process.env.AMES_APP_URL ?? 'http://127.0.0.1:3000', 1);
  await page.waitForSelector(`[data-panel="1"] [data-chat-asset-id="${chatDefault.assetId}"]`, { state: 'attached' });
  async function select(category, id) {
    await page.locator('[aria-label="Boutique categories"] button').filter({ hasText: category }).first().evaluate(button => button.click());
    await page.locator(`[data-boutique-tile="${id}"]`).first().evaluate(button => button.click());
    await page.locator('[data-boutique-detail] button').filter({ hasText: 'Ask SAME' }).first().evaluate(button => button.click());
  }
  await select('Earrings', EARRINGS);
  const stage = page.locator('[data-panel="1"]');
  await stage.locator('[data-chat-stage-placeholder]').waitFor();
  assert.equal(await stage.locator('[data-ames-engine-host]').count(), 0, 'The old piece must unmount while the new one loads');
  assert.equal(await stage.locator('model-viewer').count(), 0);
  await page.evaluate(id => {
    window.__oldAssetFrames = [];
    window.__watchChat = true;
    const sample = () => {
      const stage = document.querySelector('[data-panel="1"]');
      if (stage?.querySelector(`[data-chat-asset-id="${id}"]`)) window.__oldAssetFrames.push(performance.now());
      if (window.__watchChat) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }, chatDefault.assetId);
  await page.route(`**/${EARRINGS}/${earrings.stageAsset}`, route => route.abort());
  release();
  await page.waitForSelector(`[data-panel="1"] [data-chat-asset-id="${EARRINGS}"]`, { state: 'attached' });
  // their model was refused: the stage falls back to the earrings' still, with a way to retry
  await page.waitForSelector('[data-panel="1"] [data-viewer-state="fallback"]', { state: 'attached', timeout: 60000 });
  assert.ok(await stage.locator(`img[src="/ames-engine/${EARRINGS}/${earrings.poster}"]`).count(), 'the earrings still shows while 3D is unavailable');
  assert.ok(await stage.getByText('Retry 3D').count());
  console.log('The selected earrings take the stage after their delayed metadata, their still shown when 3D fails');
  await page.locator('[data-boutique-detail] button').first().evaluate(button => button.click());
  await select('Necklaces', NECKLACE);
  await page.waitForFunction(() => document.querySelector('[data-panel="1"] [data-chat-stage-placeholder]')?.textContent.includes('Preview unavailable'));
  assert.equal(await stage.locator('model-viewer').count(), 0, 'A failed selection must not restore the previous viewer');
  assert.equal(await stage.locator(`[data-chat-asset-id="${EARRINGS}"]`).count(), 0, 'A failed selection must not keep the previous piece');
  assert.deepEqual(await page.evaluate(() => { window.__watchChat = false; return window.__oldAssetFrames; }), []);
  // the one error is the model this test refused on purpose (the stage handled it: still preview, Retry 3D)
  assert.deepEqual(errors.filter(m => !m.includes(`${EARRINGS}/${earrings.stageAsset}`)), []);
  console.log('PASS: a delayed switch removes the old piece; a failed switch stays neutral; no stale frames or page errors.');
} finally { await browser.close(); }
