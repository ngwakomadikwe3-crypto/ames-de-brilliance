// Every piece, the way a customer uses it (Dec 2026 audit, the owner: "the added jewellery freezes and does not give
// Make it yours"): open each made-to-order design and Boutique piece, find Make it yours, open it, check its options
// are all there, change the metal, and measure how long the page locks up (long main-thread tasks) while it opens and
// while the new metal is drawn; engraving and the price request where they belong. Phone or desktop.
//   AMES_APP_URL=http://localhost:3100 node scripts/qa-make-it-yours.mjs [phone|desktop] [CODE...]
import { writeFileSync } from 'node:fs';
import { chromium, devices } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL || 'http://localhost:3100';
const kind = process.argv[2] === 'phone' ? 'phone' : 'desktop';
// --fast: check the customer's controls only (Make it yours, its options, engraving, the price request) without
// waiting for the 3D or measuring lock-ups (a machine without a graphics card draws 3D slowly)
const fast = process.argv.includes('--fast');
const only = process.argv.slice(3).filter(a => a !== '--fast');
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext(kind === 'phone' ? devices['iPhone 13'] : { viewport: { width: 1280, height: 860 } });
const page = await context.newPage();
page.setDefaultTimeout(150000); // shader compiling on a machine without a graphics card takes up to a minute
const errors = []; page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
await page.addInitScript(() => {
  sessionStorage.setItem('ames_intro_seen', '1');
  window.__long = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push(e.duration); }).observe({ type: 'longtask', buffered: true });
});
await page.goto(base + '/app'); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
await page.locator('[data-category-menu]').waitFor({ timeout: 90000 });
const longest = () => page.evaluate(() => { const l = window.__long; window.__long = []; return { worst: Math.round(Math.max(0, ...l)), total: Math.round(l.reduce((a, b) => a + b, 0)) }; });

const targets = only.length ? only : ['demo-pave-solitaire', 'ames-pear-drop-earrings', 'ames-pear-fringe-necklace', 'ames-tennis-bracelet', 'ames-iced-watch',
  'W1', 'W2', 'B1', 'B2', 'N1', 'N2', 'E1', 'E2', 'E3', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'A1', 'R11', 'R12', 'R13', 'N3', 'B3', 'E4', 'E5', 'W3', 'W4', 'W5', 'W6', 'B4', 'B5', 'B6', 'B7', 'N4', 'N5', 'N6', 'N7', 'A2', 'A3', 'A4', 'A5', 'A6',
  'K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9'];
const report = {};
for (const id of targets) {
  const boutique = !/^[A-Z]\d+$/.test(id);
  const r = { id };
  try {
    await page.goto(base + '/app?' + (boutique ? `piece=${id}` : `design=${id}`)); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    const detail = page.locator(boutique ? `[data-boutique-detail="${id}"]` : `[data-design-detail="${id}"]`);
    await detail.waitFor({ timeout: 60000 }); await longest();
    const t0 = Date.now();
    let state = 'none';
    for (let i = 0; i < (fast ? 1 : 60) && !['ready', 'fallback'].includes(state); i++) {
      state = await detail.evaluate(el => el.querySelector('[data-viewer-state="ready"]') ? 'ready' : el.querySelector('[data-viewer-state="fallback"], [data-design-fallback]') ? 'fallback' : el.querySelector('[data-viewer-state]')?.getAttribute('data-viewer-state') ?? 'no-viewer');
      if (!['ready', 'fallback'].includes(state)) await page.waitForTimeout(1000);
    }
    r.viewer = state; r.loadSeconds = Math.round((Date.now() - t0) / 1000); r.openLock = await longest();
    const show = detail.getByRole('button', { name: 'Show details' }); if (await show.count()) await show.first().evaluate(b => b.click());
    const miy = detail.getByRole('button', { name: 'Make it yours' });
    r.makeItYours = await miy.count();
    if (r.makeItYours) {
      await miy.first().evaluate(b => b.click());
      const sheet = page.locator('[data-make-it-yours-sheet]:not([hidden])');
      await sheet.waitFor({ timeout: 120000 });
      r.sheetOptions = await sheet.locator('fieldset, details').count();
      r.engraving = await sheet.locator('[data-engraving]').count() + await detail.locator('[data-engraving]').count();
      // change the metal (designs: a chip; Boutique pieces: the Metal fold) and watch the page while it is redrawn
      await longest();
      const t1 = Date.now();
      const metal = sheet.locator('fieldset', { has: page.locator('legend', { hasText: /^Metal$/ }) }).locator('button[aria-pressed="false"]');
      if (await metal.count()) await metal.nth(Math.min(1, (await metal.count()) - 1)).evaluate(b => b.click());
      else { const fold = sheet.locator('details', { hasText: 'Metal' }).first(); if (await fold.count()) { await fold.locator('summary').evaluate(s => s.click()); await fold.locator('button[aria-pressed="false"]').first().evaluate(b => b.click()); } else r.noMetal = true; }
      // responsive again? a click must be answered within 2 s
      const answered = await page.evaluate(() => new Promise(res => { const t = performance.now(); requestAnimationFrame(() => setTimeout(() => res(Math.round(performance.now() - t)), 0)); }));
      if (!fast) await page.waitForTimeout(6000);
      r.changeLock = await longest(); r.firstFrameAfterChangeMs = answered; r.changeSeconds = Math.round((Date.now() - t1) / 1000);
      r.stillReady = await detail.evaluate(el => !!el.querySelector('[data-viewer-state="ready"]') || !!el.querySelector('[data-design-fallback]'));
      await sheet.getByRole('button', { name: 'Done' }).evaluate(b => b.click());
    }
    r.quote = await detail.locator('[data-sample-quote], [data-quote-submit]').count() + await page.locator('[data-make-it-yours-sheet] [data-sample-quote]').count();
  } catch (e) { r.failed = String(e.message).split('\n')[0].slice(0, 160); }
  report[id] = r;
  console.log(JSON.stringify(r));
}
report.errors = [...new Set(errors)];
writeFileSync(`/tmp/wb/miy-${kind}${fast ? '-fast' : ''}.json`, JSON.stringify(report, null, 1));
console.log('errors', report.errors);
await browser.close();
