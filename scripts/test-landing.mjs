// The HOUSEofAMES landing page (/): every call to action opens a real door into the app, every image it shows exists,
// the hero film and its posters are in place, the page carries its search and share metadata, and the site's own
// header and footer stand aside for the landing's glass navigation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const landing = readFileSync('src/components/landing/Landing.tsx', 'utf8') + readFileSync('src/components/landing/LandingIslands.tsx', 'utf8');
const page = readFileSync('src/app/page.tsx', 'utf8');
const css = readFileSync('src/app/landing.css', 'utf8');
const pub = p => 'public' + p;

test('every link goes somewhere real', () => {
  const hrefs = [...landing.matchAll(/^\s+(\w+): '(\/[^']*)',$/gm)].map(m => m[2]);
  assert.ok(hrefs.length >= 9, 'the LINKS map');   // nine since the trade link went (Dec 2026)
  for (const href of hrefs) {
    const path = href.split('?')[0];
    const route = path === '/app' ? 'src/app/app/page.tsx' : `src/app${path}/page.tsx`;
    assert.ok(existsSync(route), `${href} has a page (${route})`);
  }
  for (const q of ['catalogue', 'media']) assert.ok(readFileSync('src/app/app/page.tsx', 'utf8').includes(`has("${q}")`), `/app?${q} opens its tab`);
  const boutique = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8');
  assert.ok(boutique.includes("get('category')") && boutique.includes('BOUTIQUE_CATEGORIES.some(c => c.key === asked)'), '/app?category= opens that Boutique category');
  for (const [, key] of landing.matchAll(/category=(\w+)/g))
    assert.ok(readFileSync('src/lib/ames-boutique-content.ts', 'utf8').includes(`key: '${key}'`), `category ${key} exists`);
  for (const code of ['W1', 'W2', 'B1', 'B2', 'N1', 'N2', 'E1', 'E2']) assert.ok(landing.includes(`code: '${code}'`), code);
  assert.ok(existsSync('src/app/designs/[code]/page.tsx'), 'each piece opens its design page');
  assert.match(landing, /href=\{WHATSAPP\}[^>]*rel="noopener noreferrer"/);
});

test('every image and film exists', () => {
  for (const f of ['/landing/hero-wide.webp', '/landing/hero-tall.webp', '/landing/hero-wide.mp4', '/landing/hero-tall.mp4', '/landing/og.jpg'])
    assert.ok(existsSync(pub(f)) && statSync(pub(f)).size > 10_000, f);
  assert.ok(statSync(pub('/landing/hero-wide.mp4')).size < 9_000_000 && statSync(pub('/landing/hero-tall.mp4')).size < 9_000_000, 'the films stay light');
  for (const [, code] of landing.matchAll(/code: '(\w+)'/g)) assert.ok(existsSync(pub(`/atelier/designs/${code}/tile-v3.webp`)), `${code} shows the app's own tile`);
  assert.ok(!landing.includes('/landing/pieces/'), 'no stale landing-only renders');
  for (const [, id] of landing.matchAll(/\['([a-z-]+)', '[^']+'\]/g)) assert.ok(existsSync(pub(`/ames-engine/stone-${id}/web/poster.webp`)), id);
  for (const [, src] of landing.matchAll(/'(\/ames-engine\/[^']+\.webp)'/g)) assert.ok(existsSync(pub(src)), src);
  assert.ok(existsSync(pub('/atelier/designs/W1/W1-classic-pave-watch.glb')), 'the live piece');
});

test('the house look: white type, white bubbles with dark green, the house fonts', () => {
  assert.match(css, /\.lp-btn \{[^}]*background: #ffffff; color: var\(--lp-green\)/s);
  assert.match(css, /--lp-green: #0c3b2e/);
  assert.ok(!/#(c9a|d4af|b8860b|ffd700|e6c)/i.test(css), 'no gold');
  // white type everywhere; only the White silk's own rules take the app's dark ink
  const outsideWhite = css.replace(/[^{}]*\[data-bg=white\][^{]*\{[^}]*\}/g, '');
  for (const m of outsideWhite.matchAll(/(?<![-\w])color: (#[0-9a-f]{3,6}|rgba?\([^)]*\))/gi)) {
    const c = m[1].toLowerCase();
    assert.ok(['#ffffff', '#fff'].includes(c) || c.startsWith('rgba(255, 255, 255'), `text colour ${c} is white`);
  }
  assert.match(css, /font-family: var\(--font-satoshi\)/);
  assert.ok(landing.includes('houseScript') && landing.includes('<HouseWordmark'), 'Satoshi with the script of the wordmark');
});

test('standards: landmarks, headings, motion, search and share', () => {
  assert.ok(landing.includes('href="#main"') && landing.includes('<main id="main">'), 'skip link');
  assert.equal((landing.match(/<h1 /g) ?? []).length, 1, 'one h1');
  assert.ok((landing.match(/aria-labelledby=/g) ?? []).length >= 7, 'named sections');
  for (const [, tag] of landing.matchAll(/<img ([^>]*)>/g)) assert.match(tag, /alt=/, 'every image has alt');
  assert.ok(css.includes('prefers-reduced-motion: no-preference') && landing.includes("prefers-reduced-motion: reduce"), 'motion is optional');
  assert.ok(landing.includes('saveData'), 'no film on data saver');
  assert.ok(landing.includes('playsInline') && landing.includes('muted'), 'the film plays inline on phones');
  for (const k of ['metadataBase', "canonical: '/'", 'openGraph', 'twitter', "'@type': 'JewelryStore'"]) assert.ok(page.includes(k), k);
  assert.ok(!page.includes('redirect('), 'the root is the landing page now');
  assert.ok(!readFileSync('src/components/landing/Landing.tsx', 'utf8').includes("'use client'"), 'the page renders on the server; only the islands hydrate');
  assert.ok(landing.includes("preload('/landing/hero-tall.webp'"), 'the hero poster is preloaded');
  const page_ = readFileSync('src/components/landing/Landing.tsx', 'utf8');
  assert.equal((page_.match(/<Link /g) ?? []).length, (page_.match(/<Link prefetch=\{false\} /g) ?? []).length, 'the app is not prefetched until someone enters');
  for (const f of ['src/components/header.tsx', 'src/components/footer.tsx']) assert.match(readFileSync(f, 'utf8'), /if \(isHome\) return null;/, f);
});

test('the numbers on the page are the app’s own: pieces to customise, collections, gemstones', () => {
  const facts = readFileSync('src/lib/landing-facts.ts', 'utf8');
  const boutique = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8');
  const gems = readFileSync('src/components/EngineCataloguePanel.tsx', 'utf8');
  // the Boutique's "Make it yours" list matches the pieces counted here
  const listed = boutique.match(/const customizable = ring \|\| \[([^\]]+)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  const counted = facts.match(/CUSTOMISABLE_HOUSE_PIECES = \[([^\]]+)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  assert.deepEqual(counted.filter(id => id !== 'demo-pave-solitaire').sort(), listed.sort(), 'the same house pieces open Make it yours');
  const house = JSON.parse(readFileSync('src/lib/boutique-house-pieces.json', 'utf8'));
  assert.ok(house.some(p => p.assetId === 'demo-pave-solitaire' && p.category === 'ring'), 'the ring counted is the Boutique ring');
  // the loose-only house stones match the Gemstones tab
  const loose = gems.match(/existingLooseIds = new Set\(\[([^\]]+)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  assert.deepEqual(facts.match(/LOOSE_ONLY_HOUSE = \[([^\]]+)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1)).sort(), loose.sort());
  // the page states counts from the data, never a fixed number
  assert.ok(!/\b56\b|Fifty-six/.test(landing), 'no stale gemstone count');
  // a minimal page: the numbers left on it (the gemstones button, the collections) still come from the data
  for (const k of ['facts.gemstones', 'facts.collections.map']) assert.ok(landing.includes(k), k);
  assert.ok(landing.includes('href={`/collections/${c.id}`}'), 'each collection opens its page');
  assert.ok(existsSync('src/app/collections/[id]/page.tsx'));
});

test('the background changes every 30 seconds through the app’s own silks, the film following it', () => {
  const bgs = readFileSync('src/lib/landing-backgrounds.ts', 'utf8');
  const silk = readFileSync('src/components/SilkPreference.tsx', 'utf8');
  const islands = readFileSync('src/components/landing/LandingIslands.tsx', 'utf8');
  assert.match(bgs, /BACKGROUND_SECONDS = 30;/);
  const ids = [...bgs.matchAll(/\{ id: '(\w+)', name: '(\w+)'/g)].map(m => m[2]);
  const app = silk.match(/backgrounds=\[([^\]]+)\]/)[1].match(/'(\w+)'/g).map(s => s.slice(1, -1));
  assert.deepEqual([...ids].sort(), [...app].sort(), 'the same silks as the app');
  for (const id of ids.map(n => n.toLowerCase())) {
    const base = id === 'emerald' ? '/landing/hero-' : `/landing/hero-${id}-`;
    for (const f of ['wide.mp4', 'tall.mp4', 'wide.webp', 'tall.webp']) {
      const path = pub(base + f);
      assert.ok(existsSync(path), path);
      if (f.endsWith('.mp4')) assert.ok(statSync(path).size < 6_000_000, `${path} stays light`);
    }
    // drawn as the app draws its silks (crisp gradients); sapphire alone keeps its full-size satin photograph, since
    // the small satin photos blurred when stretched across a screen (Dec 2026)
    const rule = css.slice(css.indexOf(`.lp-backdrop i[data-bg=${id}]`)).split('}')[0];
    assert.ok(id === 'sapphire' ? rule.includes(`url('/satin-sapphire.webp')`) : rule.includes('radial-gradient('), `${id} backdrop`);
    assert.ok(id === 'emerald' || css.includes(`.ames-landing[data-bg-ready] .lp-backdrop i[data-bg=${id}]`), `${id} waits for the first paint`);
  }
  // the turn: a timer per silk, paused by a pick, never with reduced motion; a pick is saved for the app
  assert.ok(islands.includes('BACKGROUND_SECONDS * 1000') && islands.includes("prefers-reduced-motion: reduce"));
  assert.ok(islands.includes('chooseBackground(b.name)') && islands.includes('setAuto(false)'));
  assert.ok(islands.includes('aria-pressed={bg === b.id}'), 'the chooser says which silk is showing');
  // the incoming film starts at the same moment of the turn as the outgoing one
  assert.ok(islands.includes('incoming.currentTime = outgoing.currentTime'));
  // white silk takes the app's dark ink, as the app does; every other silk keeps white type
  assert.match(css, /\[data-bg=white\] \{ --lp-ink: #141414;/);
  assert.ok(!/\[data-bg=(?:sapphire|burgundy|dark|emerald)\][^{]*\{[^}]*--lp-ink/.test(css), 'only white changes the ink');
  // the list is shared data, not a client-module export, so the server page can render the backdrop
  assert.ok(!bgs.includes("'use client'") && landing.includes("from '@/lib/landing-backgrounds'"));
});
