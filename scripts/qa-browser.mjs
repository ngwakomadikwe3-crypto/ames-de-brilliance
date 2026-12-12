// Browsers for the QA suites. Playwright comes from this repo if installed, else from the sibling ames-engine-main
// checkout the suites were written against. Mobile runs use WebKit (Safari) when it is installed; where it is not (a CI
// box or sandbox that cannot download it), they fall back to Chrome with the same device profile and say so.
import { createRequire } from 'node:module';
const load = () => { for (const from of [import.meta.url, new URL('../../ames-engine-main/package.json', import.meta.url)]) {
  try { return createRequire(from)('playwright'); } catch {} } throw new Error('playwright is not installed'); };
export const { chromium, webkit, devices } = load();
export async function launchMobile() {
  try { return await webkit.launch(); }
  catch (e) { if (!/Executable doesn't exist|browserType\.launch/.test(String(e.message))) throw e;
    console.log('# WebKit is not installed here: the mobile run uses Chrome with the same device profile');
    return chromium.launch({ channel: 'chrome' }); }
}
export const launchDesktop = () => chromium.launch({ channel: 'chrome' });
/** Open the app as a returning visitor (the intro film already seen) and turn to a page: 0 Boutique, 1 Chat, 2 Videos,
 *  3 Gemstones. Each page mounts its 3D stage only when it is open. */
export async function openApp(page, base, panel = 0) {
  await page.addInitScript(() => sessionStorage.setItem('ames_intro_seen', '1'));
  await page.goto(base + '/app');
  // the development server's own badge (Next's "Insight" pill) floats over the page on a phone: it is not part of the
  // app and is never in production; hide it so taps reach the app (error overlays are checked for separately)
  if (!process.env.AMES_KEEP_DEV_OVERLAY) await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  if (panel) { await page.locator(`[data-page-tab="${panel}"]`).first().click(); await page.locator(`[data-panel="${panel}"]:not([hidden])`).waitFor({ timeout: 60000 }); }
}
