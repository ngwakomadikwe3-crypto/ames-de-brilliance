// The HOUSEofAMES landing page (/): every call to action opens a real door into the app, every image it shows exists,
// the hero's rings and their stills are in place, the page carries its search and share metadata, and the site's own
// header and footer stand aside for the landing's glass navigation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { CUSTOM_DESIGNS } from '../src/lib/custom-designs.ts';
import { LANDING_BACKGROUNDS, heroRing } from '../src/lib/landing-backgrounds.ts';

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
  assert.ok(boutique.includes("get('category')") && boutique.includes('categoryKey(new URLSearchParams'), '/app?category= opens that Boutique category');
  for (const [, key] of landing.matchAll(/category=(\w+)/g))
    assert.ok(readFileSync('src/lib/ames-boutique-content.ts', 'utf8').includes(`key: '${key}'`), `category ${key} exists`);
  for (const code of ['W1', 'W2', 'B1', 'B2', 'N1', 'N2', 'E1', 'E2']) assert.ok(landing.includes(`code: '${code}'`), code);
  assert.ok(existsSync('src/app/designs/[code]/page.tsx'), 'each piece opens its design page');
  assert.match(landing, /href=\{WHATSAPP\}[^>]*rel="noopener noreferrer"/);
});

test('every image and film exists', () => {
  assert.ok(existsSync(pub('/landing/og.jpg')) && statSync(pub('/landing/og.jpg')).size > 10_000, 'the share picture');
  for (const [, code] of landing.matchAll(/code: '(\w+)'/g)) assert.ok(existsSync(pub(`/atelier/designs/${code}/tile-v3.webp`)), `${code} shows the app's own tile`);
  assert.ok(!landing.includes('/landing/pieces/'), 'no stale landing-only renders');
  for (const [, id] of readFileSync('src/components/landing/Landing.tsx', 'utf8').matchAll(/\['([a-z-]+)', '[^']+'\]/g)) assert.ok(existsSync(pub(`/ames-engine/stone-${id}/web/poster.webp`)), id);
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
  assert.ok(landing.includes('saveData') && landing.includes('canRun3D()'), 'the still stands in on data saver and where 3D cannot run');
  assert.ok(landing.includes('inert') && /\.lp-hero-ring \* \{ pointer-events: none !important; \}/.test(css), 'the hero ring never holds the page while scrolling');
  for (const k of ['metadataBase', "canonical: '/'", 'openGraph', 'twitter', "'@type': 'JewelryStore'"]) assert.ok(page.includes(k), k);
  assert.ok(!page.includes('redirect('), 'the root is the landing page now');
  assert.ok(!readFileSync('src/components/landing/Landing.tsx', 'utf8').includes("'use client'"), 'the page renders on the server; only the islands hydrate');
  assert.ok(landing.includes("preload(heroRing('emerald') + '.webp'"), 'the first ring is preloaded');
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

test('the background changes every 30 seconds through the app’s own silks, drawn exactly as the app draws them', () => {
  const bgs = readFileSync('src/lib/landing-backgrounds.ts', 'utf8');
  const silk = readFileSync('src/components/SilkPreference.tsx', 'utf8');
  const islands = readFileSync('src/components/landing/LandingIslands.tsx', 'utf8');
  const app = readFileSync('src/app/globals.css', 'utf8');
  assert.match(bgs, /BACKGROUND_SECONDS = 30;/);
  const names = silk.match(/backgrounds=\[([^\]]+)\]/)[1].match(/'(\w+)'/g).map(s => s.slice(1, -1));
  assert.deepEqual(LANDING_BACKGROUNDS.map(b => b.name).sort(), [...names].sort(), 'the same silks as the app');
  // fold for fold: the landing's gradients are the app's (the owner, 18 Dec 2026: the landing was "too white and blurry")
  const tidy = s => s.replace(/\s+/g, ' ').trim();
  const photo = from => { const i = app.indexOf('--ames-fabric-photo:', from) + 20; return tidy(app.slice(i, app.indexOf(';', i))); };
  for (const { id, name } of LANDING_BACKGROUNDS) {
    const want = photo(id === 'emerald' ? app.lastIndexOf('.ames-app-shell {\n  --ames-fabric-photo:') : app.lastIndexOf(`.ames-app-shell[data-silk=${id}] { --ames-fabric-photo:`));
    const rule = css.slice(css.indexOf(`.lp-backdrop i[data-bg=${id}] {`)).split('}')[0];
    assert.ok(want.startsWith('radial-gradient('), id);
    assert.equal(tidy(rule.slice(rule.indexOf('background-image:') + 17).replace(/;\s*$/, '')), want, `${name} is the app's silk`);
  }
  const sizes = 'background-size: 113% 114%, 118% 118%, 110% 114%;';
  assert.ok(app.includes(sizes) && css.includes(sizes) && css.includes('animation: ames-satin-light 16s'), 'the same folds, sizes and slow light');
  // nothing photographic or filmed behind the words
  assert.ok(!/satin-\w+\.webp|\.mp4/.test(css + landing));
  // the turn: a timer per silk, paused by a pick, never with reduced motion; a pick is saved for the app
  assert.ok(islands.includes('BACKGROUND_SECONDS * 1000') && islands.includes("prefers-reduced-motion: reduce"));
  assert.ok(islands.includes('chooseBackground(b.name)') && islands.includes('setAuto(false)'));
  assert.ok(islands.includes('aria-pressed={bg === b.id}'), 'the chooser says which silk is showing');
  // white silk takes the app's dark ink, as the app does; every other silk keeps white type
  assert.match(css, /\[data-bg=white\] \{ --lp-ink: #141414;/);
  assert.ok(!/\[data-bg=(?:sapphire|burgundy|dark|emerald)\][^{]*\{[^}]*--lp-ink/.test(css), 'only white changes the ink');
  // the list is shared data, not a client-module export, so the server page can render the backdrop
  assert.ok(!bgs.includes("'use client'") && landing.includes("from '@/lib/landing-backgrounds'"));
});

test('every background brings its own ring: another cut, another diamond colour, another metal', () => {
  const rings = LANDING_BACKGROUNDS.map(b => b.ring);
  for (const k of ['cut', 'stone']) assert.equal(new Set(rings.map(r => r[k])).size, rings.length, `six different: ${k}`);
  rings.forEach((r, i) => assert.notEqual(r.metal, rings[(i + 1) % rings.length].metal, 'every change brings another metal'));
  // only what a customer can order: the Boutique solitaire's metals and The Solitaire's own
  const solitaire = CUSTOM_DESIGNS.find(d => d.code === 'R1').options.find(o => o.key === 'metal').choices;
  for (const r of rings) assert.ok((r.model.includes('/R1/') ? solitaire : ['Silver', 'Gold', 'Rose gold']).some(m => m.toLowerCase().endsWith(r.metal.toLowerCase())), `${r.metal} is offered`);
  for (const { id, ring } of LANDING_BACKGROUNDS) {
    const glb = readFileSync(pub(heroRing(id) + '.glb')), doc = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
    assert.equal(glb.readUInt32LE(8), glb.length, `${id}: whole file`); assert.ok(glb.length < 1_750_000, `${id} stays light`);
    const centre = doc.nodes.filter(n => /^(Centre stone|Solitaire.diamond)/.test(n.name ?? ''));
    assert.equal(centre.length, 1, id);
    if (ring.gem) assert.equal(centre[0].extras.ames_gemstone_id, ring.gem, `${id}: ${ring.stone}`);
    assert.ok(doc.materials.some(m => m.name?.toLowerCase().endsWith(ring.metal.toLowerCase())), `${id}: ${ring.metal}`);
    const still = statSync(pub(heroRing(id) + '.webp')).size; assert.ok(still > 10_000 && still < 180_000, `${id} still`);
  }
  assert.ok(landing.includes('<HeroRing />') && landing.includes('<HeroRingName />'));
  assert.match(landing, /src=\{heroRing\(bg\) \+ '\.glb'\}/);
});
