// UX and accessibility audit of the customer pages: axe (WCAG 2.1 A/AA), one h1, landmarks, unlabelled controls,
// touch targets under 44 px on a phone, inputs under 16 px (iOS zoom), sideways scroll, console errors, reduced motion.
// Screenshots at 1440x900 (desktop) and 390x844 (phone, DPR 2) go to the output folder.
//   AMES_APP_URL=http://localhost:3100 node scripts/qa-ux-audit.mjs [out-dir]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, launchMobile, devices } from './qa-browser.mjs';

const base = process.env.AMES_APP_URL || 'http://localhost:3100';
const out = process.argv[2] || '/tmp/wb/ux';
mkdirSync(out, { recursive: true });
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const PAGES = [
  ['landing', '/'], ['boutique', '/app', 0], ['chat', '/app', 1], ['videos', '/app', 2], ['gemstones', '/app', 3],
  ['cart', '/cart'], ['login', '/login'], ['request', '/request'], ['partner', '/partner'], ['private', '/private'],
  ['legal', '/legal'], ['privacy', '/privacy'], ['terms', '/terms'],
];

async function probe(page, mobile) {
  return page.evaluate(async ({ mobile }) => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
    const vis = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && b.bottom > 0 && b.top < innerHeight * 3; };
    const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.getAttribute('data-testid') || el.className || el.tagName).toString().trim().replace(/\s+/g, ' ').slice(0, 50);
    const controls = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]')].filter(vis);
    const small = mobile ? controls.filter((el) => { const b = el.getBoundingClientRect(); return (b.width < 44 || b.height < 44) && !el.closest('p, li > a:only-child') ; })
      .map((el) => { const b = el.getBoundingClientRect(); return `${name(el)} (${Math.round(b.width)}x${Math.round(b.height)})`; }) : [];
    const tinyInputs = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea')].filter(vis)
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => `${el.name || el.id || el.placeholder || el.type} (${getComputedStyle(el).fontSize})`);
    const clickDivs = [...document.querySelectorAll('div[onclick], span[onclick]')].length;
    const noFocusStyle = [];
    return {
      axe: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, where: v.nodes.slice(0, 4).map((n) => n.target.join(' ')),
        summary: v.nodes[0]?.failureSummary?.split('\n').slice(0, 2).join(' ') })),
      h1: document.querySelectorAll('h1').length,
      landmarks: { main: document.querySelectorAll('main, [role=main]').length, nav: document.querySelectorAll('nav').length, header: document.querySelectorAll('header').length },
      small: [...new Set(small)].slice(0, 25), smallCount: small.length, tinyInputs,
      sideways: document.documentElement.scrollWidth > innerWidth + 1 ? document.documentElement.scrollWidth : 0,
      viewport: document.querySelector('meta[name=viewport]')?.content || null,
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
      live: document.querySelectorAll('[aria-live], [role=status], [role=alert]').length,
      canvasNoLabel: [...document.querySelectorAll('canvas')].filter((c) => !c.getAttribute('aria-label') && !c.closest('[aria-label],[role=img]')).length,
      clickDivs, noFocusStyle,
    };
  }, { mobile });
}

const report = {};
for (const [kind, size] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['phone', { ...devices['iPhone 13'] }]]) {
  const browser = kind === 'phone' ? await launchMobile() : await chromium.launch({ channel: 'chrome' });
  for (const [label, path, panel] of PAGES) {
    const ctx = await browser.newContext({ ...size, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
    try {
      await page.addInitScript(() => sessionStorage.setItem('ames_intro_seen', '1'));
      const res = await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
      if (panel) { await page.locator(`[data-page-tab="${panel}"]`).first().click(); await page.locator(`[data-panel="${panel}"]:not([hidden])`).waitFor({ timeout: 60000 }); }
      await page.waitForTimeout(6000);
      await page.addScriptTag({ content: axeSource });
      const p = await probe(page, kind === 'phone');
      await page.screenshot({ path: `${out}/${label}-${kind}.png` });
      report[`${label}/${kind}`] = { status: res?.status(), url: page.url().replace(base, ''), ...p, errors: [...new Set(errors)].slice(0, 8) };
      console.log(label, kind, res?.status(), 'axe', p.axe.map((v) => `${v.id}×${v.n}`).join(' ') || 'clean', '| h1', p.h1, '| small', p.smallCount, '| errors', errors.length);
    } catch (e) { report[`${label}/${kind}`] = { failed: String(e.message).slice(0, 300), errors }; console.log(label, kind, 'FAILED', String(e.message).slice(0, 120)); }
    await ctx.close();
  }
  await browser.close();
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
