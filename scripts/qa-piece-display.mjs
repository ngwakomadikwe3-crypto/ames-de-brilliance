// How every piece shows in the app (Dec 2026 audit): each Boutique category on a phone and a desktop (the featured
// piece's size, every tile's picture loaded, nothing overlapping the category bar), then every piece's own page: its
// 3D reaches "ready" (or falls back to its picture, never a broken viewer), its name shows, no page errors.
//   AMES_APP_URL=http://localhost:3100 node scripts/qa-piece-display.mjs [out-dir] [--quick]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL || 'http://localhost:3100';
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '/tmp/wb/pieces';
const quick = process.argv.includes('--quick');
const from = process.argv.find(a => a.startsWith('--from='))?.slice(7);   // resume the piece pages from a category
const phone = process.argv.includes('--phone');   // the piece pages as a customer's phone shows them
const settle = Number(process.argv.find(a => a.startsWith('--wait='))?.slice(7) || 40);   // seconds to wait for each 3D (a machine without a graphics card needs ~150)
mkdirSync(out, { recursive: true });
const CATEGORIES = ['Rings', 'Earrings', 'Necklaces', 'Bracelets', 'Watches', 'Accessories', 'Kids', 'Seniors'];
const report = { categories: {}, pieces: {} };
const browser = await chromium.launch({ channel: 'chrome' });

async function open(ctxOptions) {
  const page = await (await browser.newContext(ctxOptions)).newPage();
  page.setDefaultTimeout(30000);
  const errors = []; page.on('pageerror', e => errors.push(e.message.slice(0, 160)));
  await page.addInitScript(() => { sessionStorage.setItem('ames_intro_seen', '1'); localStorage.setItem('ames-week-seen', 'x'); });
  await page.goto(base + '/app'); await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  await page.locator('[data-category-menu]').waitFor({ timeout: 90000 });
  return { page, errors };
}
const pickCategory = (page, name) => page.evaluate(n => { document.querySelector('[data-category-menu]').click(); [...document.querySelectorAll('[data-category-list] button')].find(b => b.textContent === n)?.click(); }, name);

// 1. the categories, phone and desktop
if (!from) for (const [kind, ctx] of [['phone', devices['iPhone 13']], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
  const { page, errors } = await open(ctx);
  for (const name of CATEGORIES) {
    await pickCategory(page, name); await page.waitForTimeout(3500);
    const r = await page.evaluate(() => {
      const panel = document.querySelector('[data-panel="0"]'), bar = panel.querySelector('[aria-label="Boutique categories"]').getBoundingClientRect();
      const featured = panel.querySelector('[data-featured-piece] [data-boutique-tile] .ames-piece-image');
      const imgs = [...panel.querySelectorAll('[data-boutique-scroll] img')].filter(i => i.getBoundingClientRect().width > 0);
      const name = panel.querySelector('[data-featured-piece] [data-boutique-tile] .ames-piece-name')?.getBoundingClientRect();
      const week = panel.querySelector('[data-piece-of-week]')?.getBoundingClientRect();
      return {
        featuredHeight: featured ? Math.round(featured.getBoundingClientRect().height) : null,
        tiles: panel.querySelectorAll('[data-boutique-tile], [data-design-tile]').length,
        brokenImages: imgs.filter(i => i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src')),
        nameHidden: !!(name && week && name.bottom > week.top && name.top < week.bottom),
        sideways: document.documentElement.scrollWidth > innerWidth + 1,
        barTop: Math.round(bar.top),
      };
    });
    await page.screenshot({ path: `${out}/${name.toLowerCase()}-${kind}.png` });
    report.categories[`${name}/${kind}`] = r;
    console.log(kind, name.padEnd(12), JSON.stringify(r));
  }
  report.categories[`errors/${kind}`] = errors;
  await page.context().close();
}

// 2. every piece's own page (desktop): Boutique pieces and made-to-order designs
if (!quick) {
  const { page, errors } = await open(phone ? devices['iPhone 13'] : { viewport: { width: 1280, height: 860 } });
  for (const name of from ? CATEGORIES.slice(CATEGORIES.indexOf(from)) : CATEGORIES) {
    await pickCategory(page, name); await page.waitForTimeout(1500);
    const ids = await page.evaluate(() => [...document.querySelectorAll('[data-panel="0"] [data-boutique-tile], [data-panel="0"] [data-design-tile]')]
      .map(t => t.dataset.boutiqueTile ? ['boutique', t.dataset.boutiqueTile] : ['design', t.dataset.designTile]));
    // Kids and Seniors show one wearer at a time: switch through each
    const wearers = await page.evaluate(() => [...document.querySelectorAll('[data-wearer-option]')].map(b => b.dataset.wearerOption));
    const sets = wearers.length ? wearers : [null];
    for (const wearer of sets) {
      if (wearer) { await page.evaluate(w => document.querySelector(`[data-wearer-option="${w}"]`)?.click(), wearer); await page.waitForTimeout(800); }
      const list = wearer ? await page.evaluate(() => [...document.querySelectorAll('[data-panel="0"] [data-design-tile]')].map(t => ['design', t.dataset.designTile])) : ids;
      for (const [type, id] of list) {
        if (report.pieces[id]) continue;
        const sel = type === 'boutique' ? `[data-boutique-tile="${id}"]` : `[data-design-tile="${id}"]`;
        await page.evaluate(s => document.querySelector(`[data-panel="0"] ${s}`)?.click(), sel);
        const detail = type === 'boutique' ? `[data-boutique-detail="${id}"]` : `[data-design-detail="${id}"]`;
        const t0 = Date.now(); let state = 'none';
        try {
          await page.locator(detail).waitFor({ timeout: 15000 });
          for (let i = 0; i < settle; i++) {
            state = await page.evaluate(d => { const el = document.querySelector(d); if (!el) return 'gone';
              if (el.querySelector('[data-viewer-state="ready"]')) return 'ready'; if (el.querySelector('[data-viewer-state="fallback"]') || el.querySelector('[data-design-fallback]')) return 'fallback';
              return el.querySelector('[data-viewer-state]')?.getAttribute('data-viewer-state') ?? 'no-viewer'; }, detail);
            if (state === 'ready' || state === 'fallback') break;
            await page.waitForTimeout(1000);
          }
        } catch { state = 'did-not-open'; }
        const shape = await page.evaluate(d => { const el = document.querySelector(d); const c = el?.querySelector('canvas')?.getBoundingClientRect();
          const title = el?.querySelector('h1, h2, [data-piece-title]')?.textContent?.trim();
          return { canvas: c ? `${Math.round(c.width)}x${Math.round(c.height)}` : null, title }; }, detail);
        if (state === 'ready') await page.waitForTimeout(3000);   // the first frames after ready still sharpen
        await page.screenshot({ path: `${out}/piece-${id}.png`, timeout: 60000 }).catch(() => console.log('# screenshot timed out:', id));   // a headless browser can be slow to draw
        report.pieces[id] = { type, state, seconds: Math.round((Date.now() - t0) / 1000), ...shape };
        console.log('piece', id.padEnd(26), state.padEnd(10), JSON.stringify(shape), Math.round((Date.now() - t0) / 1000) + 's');
        await pickCategory(page, name); await page.waitForTimeout(600);
        if (wearer) { await page.evaluate(w => document.querySelector(`[data-wearer-option="${w}"]`)?.click(), wearer); await page.waitForTimeout(500); }
      }
    }
  }
  report.pieceErrors = [...new Set(errors)];
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
await browser.close();
