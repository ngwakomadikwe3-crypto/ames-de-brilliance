import Link from 'next/link';
import { preload } from 'react-dom';
import HouseWordmark, { houseScript } from '../HouseWordmark';
import { BackgroundChooser, HeroFilm, LandingMotion, LivePiece } from './LandingIslands';
import { LANDING_BACKGROUNDS } from '@/lib/landing-backgrounds';
import { inWords, landingFacts } from '@/lib/landing-facts';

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
  trade: '/trade',
} as const;

const PIECES = [
  { code: 'W1', name: 'The Classic Pavé', kind: 'Watch' },
  { code: 'N1', name: 'The Rivière Drop', kind: 'Necklace' },
  { code: 'E1', name: 'The Cascade Drop', kind: 'Earrings' },
  { code: 'B2', name: 'The Pavé Bangle', kind: 'Bracelet' },
  { code: 'W2', name: 'The Square Boutique', kind: 'Watch' },
  { code: 'E2', name: 'The Convertible Stud', kind: 'Earrings' },
  { code: 'B1', name: 'The Tennis Line', kind: 'Bracelet' },
  { code: 'N2', name: 'The Solitaire Pendant', kind: 'Necklace' },
] as const;

const STONES = [
  ['diamond', 'Diamond'], ['sapphire', 'Sapphire'], ['ruby', 'Ruby'], ['emerald', 'Emerald'], ['pink-diamond', 'Pink diamond'],
  ['tanzanite', 'Tanzanite'], ['paraiba-tourmaline', 'Paraíba tourmaline'], ['morganite', 'Morganite'], ['amethyst', 'Amethyst'], ['aquamarine', 'Aquamarine'],
] as const;

const steps = (f: ReturnType<typeof landingFacts>) => [
  { n: '01', title: 'Choose', body: `Begin with one of ${f.customisable} house pieces in the Boutique, or with one of ${f.settable} gemstones and the setting it goes into.` },
  { n: '02', title: 'Make it yours', body: 'Metal, stone, cut, case and size: every choice changes the piece in front of you, live in 3D.' },
  { n: '03', title: 'Try it on', body: 'Your camera puts the ring on your finger and the watch around your wrist, before anything is made.' },
  { n: '04', title: 'Your personal price', body: 'Send us your piece. AMES emails your price and lead time to accept. Nothing to pay until you do.' },
];

function Bubble({ href, children, glass = false, ...rest }: { href: string; children: React.ReactNode; glass?: boolean } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <Link prefetch={false} href={href} className={glass ? 'lp-btn lp-btn-glass' : 'lp-btn'} {...rest}>{children}</Link>;
}

const Arrow = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The landing page renders on the server; only the motion, the film and the live piece run in the browser. */
export default function Landing() {
  const facts = landingFacts();
  // the hero's first frame is the largest thing on screen: fetch it before anything else
  preload('/landing/hero-tall.webp', { as: 'image', media: '(max-aspect-ratio: 1/1)', fetchPriority: 'high' });
  preload('/landing/hero-wide.webp', { as: 'image', media: '(min-aspect-ratio: 1/1)', fetchPriority: 'high' });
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
        <Bubble href={LINKS.app} data-cta="nav">Enter the House</Bubble>
      </div>
    </header>

    <main id="main">
      <section className="lp-hero" aria-labelledby="lp-hero-title">
        <HeroFilm />
        <div className="lp-hero-scrim" aria-hidden="true" />
        <div className="lp-hero-copy">
          <p className="lp-eyebrow lp-rise" style={{ '--d': '80ms' } as React.CSSProperties}>Gaborone · Botswana · Made to order</p>
          <h1 id="lp-hero-title" className="lp-hero-title">
            <span className="lp-rise" style={{ '--d': '180ms' } as React.CSSProperties}>Fine jewellery,</span>{' '}
            <span className="lp-rise" style={{ '--d': '320ms' } as React.CSSProperties}>made {of}.</span>
          </h1>
          <p className="lp-lede lp-rise" style={{ '--d': '480ms' } as React.CSSProperties}>
            Turn every piece in live 3D, try it on with your camera, and choose the stone it carries. Then receive your personal price, with nothing to pay until you accept.
          </p>
          <div className="lp-cta-row lp-rise" style={{ '--d': '620ms' } as React.CSSProperties}>
            <Bubble href={LINKS.app} data-cta="hero-primary">Enter the House <Arrow /></Bubble>
            <Bubble href={LINKS.gemstones} glass data-cta="hero-secondary">Start with a gemstone</Bubble>
          </div>
        </div>
        <ul className="lp-hero-facts lp-rise" style={{ '--d': '780ms' } as React.CSSProperties} aria-label="The house in brief">
          <li><strong>{facts.customisable}</strong><span>pieces to make yours</span></li>
          <li><strong>{facts.gemstones}</strong><span>gemstones to explore</span></li>
          <li><strong>3D</strong><span>live, in your hand</span></li>
          <li><strong>AR</strong><span>camera try-on</span></li>
        </ul>
        <BackgroundChooser />
      </section>

      <section id="pieces" className="lp-band" aria-labelledby="lp-pieces-title">
        <div className="lp-wrap lp-head" data-reveal>
          <p className="lp-eyebrow">Made to customise</p>
          <h2 id="lp-pieces-title" className="lp-h2">{facts.customisable} pieces, each made for one person.</h2>
          <p className="lp-body">Every one of them is yours to customise: {facts.houseDesigns} house designs and {facts.customisable - facts.houseDesigns} Boutique pieces in diamonds or the stone you choose, your metal and your size, set by our manufacturing partners once your price is accepted.</p>
        </div>
        <div className="lp-marquee" data-reveal>
          <ul className="lp-marquee-track">
            {[...PIECES, ...PIECES].map((p, i) => <li key={p.code + i} aria-hidden={i >= PIECES.length ? 'true' : undefined}>
              <Link prefetch={false} href={`/designs/${p.code.toLowerCase()}`} tabIndex={i >= PIECES.length ? -1 : undefined} className="lp-piece">
                <span className="lp-piece-glow" aria-hidden="true" />
                <img src={`/landing/pieces/${p.code}.webp`} alt={`${p.name}, ${p.kind.toLowerCase()} by HOUSEofAMES`} width={640} height={640} loading="lazy" decoding="async" />
                <span className="lp-piece-name">{p.name}</span>
                <span className="lp-piece-kind">{p.code} · {p.kind}</span>
              </Link>
            </li>)}
          </ul>
        </div>
      </section>

      <section className="lp-split lp-wrap" aria-labelledby="lp-live-title">
        <div className="lp-split-media" data-reveal><LivePiece src="/atelier/designs/W1/W1-classic-pave-watch.glb" poster="/landing/pieces/W1.webp" alt="The Classic Pavé watch in live 3D: drag to turn it, pinch to zoom" /></div>
        <div className="lp-split-copy" data-reveal>
          <p className="lp-eyebrow">Live, not a photograph</p>
          <h2 id="lp-live-title" className="lp-h2">Turn it in your hand.</h2>
          <p className="lp-body">This is The Classic Pavé, live. Drag to turn it, pinch to zoom. Its hands show the time where you are and its date wheel shows today. In the app, open the menu to unclasp the bracelet and measure it flat.</p>
          <ul className="lp-ticks">
            <li>Every stone catches the light as you move it</li>
            <li>Metal bracelet or leather strap, six leathers</li>
            <li>Round, square, classic and slim cases</li>
          </ul>
          <Bubble href={LINKS.watches} data-cta="watches">See the watches <Arrow /></Bubble>
        </div>
      </section>

      <section className="lp-steps lp-wrap" aria-labelledby="lp-steps-title">
        <div className="lp-head" data-reveal>
          <p className="lp-eyebrow">How a piece becomes yours</p>
          <h2 id="lp-steps-title" className="lp-h2">From your screen to your hand.</h2>
        </div>
        <ol className="lp-step-grid">
          {steps(facts).map((s, i) => <li key={s.n} className="lp-step" data-reveal style={{ '--d': `${i * 90}ms` } as React.CSSProperties}>
            <span className="lp-step-n">{s.n}</span>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </li>)}
        </ol>
        <div className="lp-center" data-reveal><Bubble href={LINKS.app} data-cta="steps">Make your piece <Arrow /></Bubble></div>
      </section>

      <section className="lp-stones" aria-labelledby="lp-stones-title">
        <div className="lp-wrap lp-head" data-reveal>
          <p className="lp-eyebrow">Gemstones</p>
          <h2 id="lp-stones-title" className="lp-h2">Choose the stone first.</h2>
          <p className="lp-body">{inWords(facts.gemstones)[0].toUpperCase() + inWords(facts.gemstones).slice(1)} gemstones to turn in 3D, and {facts.settable} of them ready to be set: pick one and see it in a ring, earrings, a necklace, a bracelet or a watch, alone or with diamonds.</p>
        </div>
        <ul className="lp-stone-grid lp-wrap">
          {STONES.map(([id, name], i) => <li key={id} data-reveal style={{ '--d': `${(i % 5) * 70}ms` } as React.CSSProperties}>
            <Link prefetch={false} href={LINKS.gemstones} className="lp-stone">
              <img src={`/ames-engine/stone-${id}/web/poster.webp`} alt="" width={520} height={520} loading="lazy" decoding="async" />
              <span>{name}</span>
            </Link>
          </li>)}
        </ul>
        <div className="lp-center" data-reveal><Bubble href={LINKS.gemstones} data-cta="gemstones">See all {facts.gemstones} gemstones <Arrow /></Bubble></div>
      </section>

      <section className="lp-sets lp-wrap" aria-labelledby="lp-sets-title">
        <div className="lp-head" data-reveal>
          <p className="lp-eyebrow">The collections</p>
          <h2 id="lp-sets-title" className="lp-h2">{inWords(facts.collections.length)[0].toUpperCase() + inWords(facts.collections.length).slice(1)} suites, made to be worn together.</h2>
          <p className="lp-body">Each collection is a matching set of house pieces. Take it as it is, or change the metal, the stones and the sizes of every piece, and receive one price for the whole set.</p>
        </div>
        <ul className="lp-set-grid">
          {facts.collections.map((c, i) => <li key={c.id} data-reveal style={{ '--d': `${i * 120}ms` } as React.CSSProperties}>
            <Link prefetch={false} href={`/collections/${c.id}`} className="lp-set" data-cta={`collection-${c.id}`}>
              <ul className="lp-set-pieces" aria-label={`The pieces in ${c.name}`}>
                {c.pieces.map(p => <li key={p.code}>
                  <img src={`/landing/pieces/${p.code}.webp`} alt={p.name} width={640} height={640} loading="lazy" decoding="async" />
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

      <section className="lp-feature lp-wrap" aria-labelledby="lp-coll-title">
        <div className="lp-feature-copy" data-reveal>
          <p className="lp-eyebrow">Or build your own</p>
          <h2 id="lp-coll-title" className="lp-h2">A set that is entirely yours.</h2>
          <p className="lp-body">Scroll through the house pieces and gemstones, gather the ones you love into one creation, and share it. A collection is one request, with every piece priced together.</p>
          <div className="lp-cta-row">
            <Bubble href={LINKS.collections} data-cta="collections">Build a collection <Arrow /></Bubble>
            <Bubble href={LINKS.videos} glass data-cta="videos">Watch the films</Bubble>
          </div>
        </div>
        <div className="lp-fan" data-reveal aria-hidden="true">
          {(['N2', 'B1', 'E1', 'W2', 'W1'] as const).map((c, i) => <img key={c} src={`/landing/pieces/${c}.webp`} alt="" loading="lazy" decoding="async" style={{ '--i': i - 2 } as React.CSSProperties} />)}
        </div>
      </section>

      <section className="lp-cats lp-wrap" aria-labelledby="lp-cats-title">
        <h2 id="lp-cats-title" className="lp-h2 lp-center" data-reveal>Enter by what you love.</h2>
        <ul className="lp-cat-grid">
          {([['Rings', LINKS.rings, '/ames-engine/demo-pave-solitaire/web/poster-v3.webp'], ['Earrings', LINKS.earrings, '/ames-engine/ames-pear-drop-earrings/web/poster-v4.webp'],
            ['Necklaces', LINKS.necklaces, '/ames-engine/ames-pear-fringe-necklace/web/poster-v3.webp'], ['Bracelets', LINKS.bracelets, '/ames-engine/ames-tennis-bracelet/web/poster-v4.webp'],
            ['Watches', LINKS.watches, '/ames-engine/ames-iced-watch/web/poster-v4.webp'], ['Gemstones', LINKS.gemstones, '/ames-engine/stone-emerald/web/poster.webp']] as const).map(([name, href, img], i) =>
            <li key={name} data-reveal style={{ '--d': `${(i % 3) * 80}ms` } as React.CSSProperties}>
              <Link prefetch={false} href={href} className="lp-cat"><img src={img} alt="" loading="lazy" decoding="async" /><span>{name} <Arrow /></span></Link>
            </li>)}
        </ul>
      </section>

      <section className="lp-trade lp-wrap" aria-labelledby="lp-trade-title" data-reveal>
        <div>
          <p className="lp-eyebrow">AMES DE BRILLIANTE</p>
          <h2 id="lp-trade-title" className="lp-h3">Trading rough and polished stones?</h2>
          <p className="lp-body">Professional enquiries go to our trade desk, discreetly.</p>
        </div>
        <Bubble href={LINKS.trade} glass data-cta="trade">Trade enquiries <Arrow /></Bubble>
      </section>

      <section className="lp-final" aria-labelledby="lp-final-title">
        <div className="lp-wrap lp-center" data-reveal>
          <h2 id="lp-final-title" className="lp-final-title">Your piece is <span className={houseScript + ' lp-script'}>waiting</span>.</h2>
          <p className="lp-body lp-narrow">Open the House on your phone or computer. Ask SAME, our concierge, anything along the way.</p>
          <div className="lp-cta-row lp-cta-center">
            <Bubble href={LINKS.app} data-cta="final">Enter the House <Arrow /></Bubble>
            <a href={WHATSAPP} className="lp-btn lp-btn-glass" target="_blank" rel="noopener noreferrer" data-cta="whatsapp">WhatsApp the desk</a>
          </div>
        </div>
      </section>
    </main>

    <footer className="lp-footer">
      <div className="lp-wrap lp-footer-grid">
        <div>
          <HouseWordmark size={13} tone="light" />
          <p>AMES DE BRILLIANTE (Pty) Ltd · Gaborone, Botswana</p>
          <p><a href={WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp +267 72 839 152</a></p>
        </div>
        <nav aria-label="Legal" className="lp-footer-links">
          <Link prefetch={false} href="/terms">Terms of Use</Link>
          <Link prefetch={false} href="/privacy">Privacy</Link>
          <Link prefetch={false} href="/compliance">Compliance</Link>
          <Link prefetch={false} href={LINKS.trade}>Trade Enquiries</Link>
        </nav>
      </div>
      <p className="lp-wrap lp-copy">© 2026 AMES DE BRILLIANTE (Pty) Ltd</p>
    </footer>
  </div>;
}
