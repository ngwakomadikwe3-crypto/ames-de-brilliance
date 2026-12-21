import { designTile } from '@/lib/design-tiles';
import Link from 'next/link';
import { preload } from 'react-dom';
import HouseWordmark, { houseScript } from '../HouseWordmark';
import { BackgroundChooser, HeroRing, HeroRingName, LandingMotion, LivePiece } from './LandingIslands';
import { LANDING_BACKGROUNDS, heroRing } from '@/lib/landing-backgrounds';
import { landingFacts } from '@/lib/landing-facts';
import { LanguageSetting } from '../AtelierLanguage';

const WHATSAPP = 'https://wa.me/26772839152';

/** The doors into the app; every call to action on the page goes through one of these. */
export const LINKS = {
  app: '/app',
  gemstones: '/app?catalogue',
  videos: '/app?media',
  watches: '/app?category=watch',
  collections: '/app?category=collections',
  rings: '/app?category=ring',
  earrings: '/app?category=earrings',
  necklaces: '/app?category=necklace',
  bracelets: '/app?category=bracelet',
} as const;

/** Every piece shows the same tile the app shows (public/atelier/designs/<code>/tile-v5.webp), so the landing never lags the House. */
const tile = (code: string, metal?: string) => designTile(code, metal);

const PIECES = [
  { code: 'R1', name: 'The Solitaire', kind: 'Ring' },
  { code: 'W1', name: 'The Classic Pavé', kind: 'Watch' },
  { code: 'N1', name: 'The Rivière Drop', kind: 'Necklace' },
  { code: 'E1', name: 'The Cascade Drop', kind: 'Earrings' },
  { code: 'B2', name: 'The Pavé Bangle', kind: 'Bracelet' },
  { code: 'W2', name: 'The Square Boutique', kind: 'Watch' },
  { code: 'R8', name: 'The Toi et Moi', kind: 'Ring' },
  { code: 'E2', name: 'The Convertible Stud', kind: 'Earrings' },
  { code: 'B1', name: 'The Tennis Line', kind: 'Bracelet' },
  { code: 'R7', name: 'The Trilogy', kind: 'Ring' },
  { code: 'N2', name: 'The Solitaire Pendant', kind: 'Necklace' },
  { code: 'R9', name: 'The Hidden Halo', kind: 'Ring' },
] as const;

const STONES = [
  ['diamond', 'Diamond'], ['sapphire', 'Sapphire'], ['ruby', 'Ruby'], ['emerald', 'Emerald'], ['pink-diamond', 'Pink diamond'],
  ['tanzanite', 'Tanzanite'], ['paraiba-tourmaline', 'Paraíba tourmaline'], ['morganite', 'Morganite'], ['amethyst', 'Amethyst'], ['aquamarine', 'Aquamarine'],
] as const;


function Bubble({ href, children, glass = false, ...rest }: { href: string; children: React.ReactNode; glass?: boolean } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <Link prefetch={false} href={href} className={glass ? 'lp-btn lp-btn-glass' : 'lp-btn'} {...rest}>{children}</Link>;
}

const Arrow = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The landing page renders on the server; only the motion, the hero ring and the live piece run in the browser. */
export default function Landing() {
  const facts = landingFacts();
  // the hero's first ring is the largest thing on screen: fetch it before anything else
  preload(heroRing('emerald') + '.webp', { as: 'image', fetchPriority: 'high' });
  const of = <span className={houseScript + ' lp-script'}>yours</span>;

  return <div className="ames-landing" data-landing data-bg="emerald">
    <a href="#main" className="lp-skip">Skip to content</a>
    <div className="lp-backdrop" aria-hidden="true">{LANDING_BACKGROUNDS.map(b => <i key={b.id} data-bg={b.id} />)}</div>

    <LandingMotion />
    <header className="lp-nav">
      <div className="lp-nav-pill">
        <Link prefetch={false} href="/" aria-label="HOUSEofAMES home" className="lp-nav-mark"><HouseWordmark size={13} tone="light" /></Link>
        <nav aria-label="House" className="lp-nav-links">
          <Link prefetch={false} href={LINKS.app}>Boutique</Link>
          <Link prefetch={false} href={LINKS.gemstones}>Gemstones</Link>
          <Link prefetch={false} href={LINKS.watches}>Watches</Link>
          <Link prefetch={false} href={LINKS.collections}>Collections</Link>
          <Link prefetch={false} href={LINKS.videos}>Videos</Link>
        </nav>
        {/* no "Enter the House" here: the hero's is the one way in on the first screen (the owner, 21 Dec 2026: it appeared twice) */}
      </div>
    </header>

    <main id="main">
      <section className="lp-hero" aria-labelledby="lp-hero-title">
        <HeroRing />
        <div className="lp-hero-scrim" aria-hidden="true" />
        <div className="lp-hero-copy">
          <p className="lp-eyebrow lp-rise" style={{ '--d': '80ms' } as React.CSSProperties}>Gaborone · Botswana · Made to order</p>
          <h1 id="lp-hero-title" className="lp-hero-title" data-translate-block>
            <span className="lp-rise" style={{ '--d': '180ms' } as React.CSSProperties}>Fine jewellery,</span>{' '}
            <span className="lp-rise" style={{ '--d': '320ms' } as React.CSSProperties}>made {of}.</span>
          </h1>
          <p className="lp-lede lp-rise" style={{ '--d': '480ms' } as React.CSSProperties}>
            Turn it in 3D. Make it yours.
          </p>
          <div className="lp-cta-row lp-rise" style={{ '--d': '620ms' } as React.CSSProperties}>
            <Bubble href={LINKS.app} data-cta="hero-primary">Enter the House <Arrow /></Bubble>
            <Bubble href={LINKS.gemstones} glass data-cta="hero-secondary">Start with a gemstone</Bubble>
          </div>
        </div>
        <HeroRingName />
        <BackgroundChooser />
      </section>

      <section id="pieces" className="lp-band" aria-labelledby="lp-pieces-title">
        <div className="lp-wrap lp-head" data-reveal>
          <h2 id="lp-pieces-title" className="lp-h2">Made for one person.</h2>
        </div>
        <div className="lp-marquee" data-reveal>
          <ul className="lp-marquee-track">
            {[...PIECES, ...PIECES].map((p, i) => <li key={p.code + i} aria-hidden={i >= PIECES.length ? 'true' : undefined}>
              <Link prefetch={false} href={`/designs/${p.code.toLowerCase()}`} tabIndex={i >= PIECES.length ? -1 : undefined} className="lp-piece">
                <span className="lp-piece-glow" aria-hidden="true" />
                <img src={tile(p.code)} alt={`${p.name}, ${p.kind.toLowerCase()} by AMES`} width={900} height={900} loading="lazy" decoding="async" />
                <span className="lp-piece-name">{p.name}</span>
                <span className="lp-piece-kind">{p.code} · {p.kind}</span>
              </Link>
            </li>)}
          </ul>
        </div>
      </section>

      <section className="lp-split lp-wrap" aria-labelledby="lp-live-title">
        <div className="lp-split-media" data-reveal><LivePiece src="/atelier/designs/W1/W1-classic-pave-watch.glb" poster={tile('W1')} alt="The Classic Pavé watch in live 3D: drag to turn it, pinch to zoom" /></div>
        <div className="lp-split-copy" data-reveal>
          <h2 id="lp-live-title" className="lp-h2">Turn it in your hand.</h2>
          <Bubble href={LINKS.watches} data-cta="watches">See the watches <Arrow /></Bubble>
        </div>
      </section>

      <section className="lp-stones" aria-labelledby="lp-stones-title">
        <div className="lp-wrap lp-head" data-reveal>
          <h2 id="lp-stones-title" className="lp-h2">Choose the stone first.</h2>
        </div>
        <ul className="lp-stone-grid lp-wrap">
          {STONES.map(([id, name], i) => <li key={id} data-reveal style={{ '--d': `${(i % 5) * 70}ms` } as React.CSSProperties}>
            <Link prefetch={false} href={LINKS.gemstones} className="lp-stone">
              <img src={`/ames-engine/stone-${id}/web/poster.webp?v=14`} alt="" width={520} height={520} loading="lazy" decoding="async" />
              <span>{name}</span>
            </Link>
          </li>)}
        </ul>
        <div className="lp-center" data-reveal><Bubble href={LINKS.gemstones} data-cta="gemstones">See all {facts.gemstones} gemstones <Arrow /></Bubble></div>
      </section>

      <section className="lp-sets lp-wrap" aria-labelledby="lp-sets-title">
        <div className="lp-head" data-reveal>
          <h2 id="lp-sets-title" className="lp-h2">Worn together.</h2>
        </div>
        <ul className="lp-set-grid">
          {facts.collections.map((c, i) => <li key={c.id} data-reveal style={{ '--d': `${i * 120}ms` } as React.CSSProperties}>
            <Link prefetch={false} href={`/collections/${c.id}`} className="lp-set" data-cta={`collection-${c.id}`}>
              <ul className="lp-set-pieces" aria-label={`The pieces in ${c.name}`}>
                {c.pieces.map(p => <li key={p.code}>
                  <img src={tile(p.code, c.metal)} alt={p.name} width={900} height={900} loading="lazy" decoding="async" />
                </li>)}
              </ul>
              <span className="lp-set-count">{c.pieces.length} pieces</span>
              <h3>{c.name}</h3>
              <p>{c.pieces.map(p => p.name.replace(/^The /, '')).join(' · ')}</p>
              <span className="lp-set-go">See the collection <Arrow /></span>
            </Link>
          </li>)}
        </ul>
      </section>

      <section className="lp-cats lp-wrap" aria-labelledby="lp-cats-title">
        <h2 id="lp-cats-title" className="lp-h2 lp-center" data-reveal>Enter by what you love.</h2>
        <ul className="lp-cat-grid">
          {([['Rings', LINKS.rings, '/ames-engine/demo-pave-solitaire/web/poster-v7.webp'], ['Earrings', LINKS.earrings, '/ames-engine/ames-pear-drop-earrings/web/poster-v7.webp'],
            ['Necklaces', LINKS.necklaces, '/ames-engine/ames-pear-fringe-necklace/web/poster-v7.webp'], ['Bracelets', LINKS.bracelets, '/ames-engine/ames-tennis-bracelet/web/poster-v7.webp'],
            ['Watches', LINKS.watches, '/ames-engine/ames-iced-watch/web/poster-v7.webp'], ['Gemstones', LINKS.gemstones, '/ames-engine/stone-emerald/web/poster.webp']] as const).map(([name, href, img], i) =>
            <li key={name} data-reveal style={{ '--d': `${(i % 3) * 80}ms` } as React.CSSProperties}>
              <Link prefetch={false} href={href} className="lp-cat"><img src={img} alt="" loading="lazy" decoding="async" /><span>{name} <Arrow /></span></Link>
            </li>)}
        </ul>
      </section>


      <section className="lp-final" aria-labelledby="lp-final-title">
        <div className="lp-wrap lp-center" data-reveal>
          <h2 id="lp-final-title" className="lp-final-title" data-translate-block>Your piece is <span className={houseScript + ' lp-script'}>waiting</span>.</h2>
          <div className="lp-cta-row lp-cta-center">
            <Bubble href={LINKS.app} data-cta="final">Start your piece <Arrow /></Bubble>
            <a href={WHATSAPP} className="lp-btn lp-btn-glass" target="_blank" rel="noopener noreferrer" data-cta="whatsapp">WhatsApp the desk</a>
          </div>
        </div>
      </section>
    </main>

    <footer className="lp-footer">
      <div className="lp-wrap lp-footer-grid">
        <div>
          <HouseWordmark size={13} tone="light" />
          <p>Gaborone, Botswana</p>
          <p><a href={WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp +267 72 839 152</a></p>
        </div>
        <nav aria-label="Legal" className="lp-footer-links">
          <Link prefetch={false} href="/terms">Terms of Use</Link>
          <Link prefetch={false} href="/privacy">Privacy</Link>
          <Link prefetch={false} href="/compliance">Our standards</Link>
          <span className="lp-language" data-landing-language><LanguageSetting menu /></span>
        </nav>
      </div>
      <p className="lp-wrap lp-copy">© 2026 HOUSEofAMES</p>
    </footer>
  </div>;
}
