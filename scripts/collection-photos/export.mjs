// Export each house collection, arranged in its case, as a GLB from the running app (the scene's own dev export hook).
// Usage: node scripts/collection-photos/export.mjs <work dir> <base url> <ids comma-separated> <modes comma-separated>
import { chromium } from '../qa-browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const [work = '/tmp/ames-photo', base = 'http://127.0.0.1:3100', ids = 'the-house-suite,the-everyday-suite', modes = 'stands,open'] = process.argv.slice(2);
mkdirSync(work, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
for (const id of ids.split(',')) for (const mode of modes.split(',')) {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 200)));
  // plain stones: the export carries the engine's own stone materials, which Blender dresses as real diamonds
  await page.addInitScript(() => { sessionStorage.setItem('ames_intro_seen', '1'); localStorage.setItem('ames-qa-plain-stones', '1'); localStorage.setItem('ames-qa-plain-lid', '1'); localStorage.setItem('ames-case-colour', 'Ruby'); });
  page.setDefaultTimeout(120000);
  await page.goto(base + '/app'); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  await page.locator('[data-category-menu]').evaluate(b => b.click());
  await page.locator('[data-category-list] button', { hasText: /^Collections$/ }).evaluate(b => b.click());
  await page.locator('[data-collections-tab="house"]').evaluate(b => b.click());
  await page.locator(`[data-collection-card="${id}"]`).evaluate(b => b.click());
  await page.locator('[data-turn-3d]').waitFor({ state: 'attached', timeout: 60000 }).then(() => page.locator('[data-turn-3d]').evaluate(b => b.click())).catch(() => {});
  await page.locator('[data-collection-scene] canvas').waitFor({ state: 'attached', timeout: 180000 });
  if (mode === 'open') { await page.locator('[data-unclasp-toggle]').waitFor({ state: 'attached' }); await page.locator('[data-unclasp-toggle]').evaluate(b => b.click()); }
  await page.waitForFunction(() => !document.querySelector('[data-viewer-loading]') && typeof window.__amesExport === 'function', null, { timeout: 240000 });
  await page.waitForTimeout(8000);   // the chain settles and every stand is built
  const b64 = await page.evaluate(() => window.__amesExport());
  const out = `${work}/${id}-${mode}.glb`; writeFileSync(out, Buffer.from(b64, 'base64')); console.log('exported', out, Math.round(b64.length * 0.75 / 1024) + ' KB');
  await page.context().close();
}
await browser.close();
