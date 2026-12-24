'use client';
// Every section of the Boutique (24 Dec 2026; Accessories first): each piece photographed worn, with one line that says
// why and from how much, in the customer's own metal, and on Accessories with their initials; kept on this device.
// The piece most people have hearted leads its section.
import { useId, type ReactNode } from 'react';
import { PriceBubble } from './TodaysPrice';
import { useAtelierLanguage } from './AtelierLanguage';
import { WishHeart } from './Wishlist';
import { STORIES, TONES, toneOf, wornPhoto, type Tone } from '../lib/accessory-story';
import { cleanInitials, saveTaste, useTaste, withDots, type Taste } from '../lib/taste';
import { ENGRAVABLE, engravingKind, feeText, ENGRAVING_PLACE } from '../lib/engraving';
import { defaultChoice, designConfiguration, type CustomDesign } from '../lib/custom-designs';
import { startsFrom, startsIn } from '../lib/starting-price';
import type { BoutiquePiece } from '../lib/ames-boutique-content';
import { heroOf } from '../lib/hearts';
import { useHearts } from './useHearts';

export const SHINE: Record<Tone, string> = { gold: 'linear-gradient(145deg,#f3d58c,#c79a45 48%,#f0cf86 62%,#a87c2f)', 'rose-gold': 'linear-gradient(145deg,#f3cbb9,#cf8f78 48%,#f0c2ae 62%,#a96a55)', 'white-gold': 'linear-gradient(145deg,#f7f8fa,#bfc4cb 48%,#eef0f3 62%,#9298a1)' };
const CUT: Record<Tone, string> = { gold: '#5d3c0c', 'rose-gold': '#5e2c1c', 'white-gold': '#3b4048' };
/** Letters cut into metal: dark in the cut, with light on its lower edge. */
const cutInto = (tone: Tone): React.CSSProperties => ({ color: CUT[tone], textShadow: '0 .045em 0 rgba(255,255,255,.5), 0 -.02em 0 rgba(0,0,0,.35)', fontFamily: '"Cormorant Garamond", "Times New Roman", Georgia, serif', fontWeight: 600 });

/** The Watch Roll's letters: padded leather, darker than the roll. */
const PADDED: React.CSSProperties = { color: '#3a1c0e', fontFamily: '"Arial Black", "Helvetica Neue", Arial, sans-serif', fontWeight: 900, textShadow: '0 -.02em 0 rgba(255,220,190,.28), 0 .05em .06em rgba(0,0,0,.55)' };

/** The choices a piece opens with here: its own look, in the metal the customer likes. */
export const choiceFor = (design: CustomDesign, taste: Taste) => {
  const c = defaultChoice(design), metal = TONES.find(x => x.key === taste.tone)?.metal, o = design.options.find(x => x.key === 'metal');
  return metal && o?.choices.includes(metal) ? { ...c, metal } : c;
};

/** The piece as worn, with the customer's initials where they would be engraved. */
export function WornPicture({ design, metal, initials, eager }: { design: { code: string; category: string; engravable?: boolean }; metal?: string; initials?: string; eager?: boolean }) {
  const { t } = useAtelierLanguage();
  const story = STORIES[design.code], photo = wornPhoto(design.code, metal), tone = toneOf(metal); if (!story || !photo) return null;
  const kind = engravingKind(design), offered = design.engravable || ENGRAVABLE.has(design.category), face = story.face;
  return (
    <span className="relative block w-full overflow-hidden rounded-[22px]" style={{ aspectRatio: '4 / 5', containerType: 'inline-size', background: 'rgba(0,0,0,.22)' }} data-worn={design.code}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt={t(story.worn)} width={800} height={1000} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className="h-full w-full object-cover"
        onError={e => { const own = `/atelier/designs/${design.code}/tile-v5.webp`, i = e.currentTarget; if (!i.src.endsWith(own) && /^[A-Z]\d/.test(design.code)) { i.src = own; i.style.objectFit = 'contain'; } }} />
      {initials && offered && (face
        ? <span aria-hidden data-worn-initials className="absolute leading-none" style={{ left: `${face.x * 100}%`, top: `${face.y * 100}%`, transform: `translate(-50%,-50%) ${face.lie ? `matrix(${face.lie.join(',')},0,0)` : `rotate(${face.turn ?? 0}deg)`}`, fontSize: `${face.size * 100 * (initials.length > 2 ? 0.8 : 1)}cqw`, letterSpacing: '.04em', ...(kind === 'accessory' ? PADDED : cutInto(tone)) }}>{initials}</span>
        : <span data-worn-initials className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full py-1 pl-1 pr-3" style={{ background: 'rgba(3,24,21,.72)' }}>
            <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full leading-none" style={{ background: SHINE[tone], fontSize: initials.length > 2 ? 14 : 18, ...cutInto(tone) }}>{initials}</span>
            <span className="text-[12px] text-white">{withDots(initials)} {t(ENGRAVING_PLACE[kind])}</span>
          </span>)}
    </span>
  );
}

/** Initials and metal, asked once. */
function MakeThemMine({ taste }: { taste: Taste }) {
  const { t } = useAtelierLanguage(), id = useId();
  return (
    <div className="mx-auto mb-9 w-full" style={{ maxWidth: 480 }} data-taste>
      <h2 className="text-center text-white" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 26, lineHeight: 1.15 }}>{taste.initials ? `${t('Made for')} ${withDots(taste.initials)}` : t('Put your initials on it')}</h2>
      <div className="mt-4 flex items-center justify-center gap-4">
        <label htmlFor={id} className="sr-only">{t('Your initials')}</label>
        <input id={id} value={taste.initials} placeholder="A.B." autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done" data-taste-initials onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          onChange={e => saveTaste({ ...taste, initials: cleanInitials(e.target.value) })} className="h-14 w-32 rounded-full px-4 text-center shadow-lg placeholder:text-[#0c3b2e]/45" style={{ background: '#ffffff', color: '#0c3b2e', fontSize: 22, letterSpacing: '.12em', fontFamily: 'var(--font-satoshi)' }} />
        <div role="radiogroup" aria-label={t('Your metal')} className="flex gap-2">
          {TONES.map(x => { const on = taste.tone === x.key;
            return <button key={x.key} type="button" role="radio" aria-checked={on} aria-label={t(x.label)} title={t(x.label)} data-taste-tone={x.key} onClick={() => saveTaste({ ...taste, tone: on ? null : x.key })}
              className="flex h-12 w-12 items-center justify-center rounded-full" style={{ border: on ? '2px solid #ffffff' : '2px solid transparent' }}><span className="block h-9 w-9 rounded-full shadow-lg" style={{ background: SHINE[x.key] }} /></button>; })}
        </div>
      </div>
      <p className="mx-auto mt-3 text-center text-[12px] leading-5 text-white" data-taste-fee>{t('Engraving adds')} {feeText('pin')} {t('a piece')}, {t('padded leather letters')} {feeText('accessory')}.</p>
    </div>
  );
}

/** The three metals, for the sections where initials are not the point. */
function YourMetal({ taste }: { taste: Taste }) {
  const { t } = useAtelierLanguage();
  return <div className="mb-6 flex justify-center gap-2" role="radiogroup" aria-label={t('Your metal')} data-taste>
    {TONES.map(x => { const on = taste.tone === x.key;
      return <button key={x.key} type="button" role="radio" aria-checked={on} aria-label={t(x.label)} title={t(x.label)} data-taste-tone={x.key} onClick={() => saveTaste({ ...taste, tone: on ? null : x.key })}
        className="flex h-11 w-11 items-center justify-center rounded-full" style={{ border: on ? '2px solid #ffffff' : '2px solid transparent' }}><span className="block h-8 w-8 rounded-full shadow-lg" style={{ background: SHINE[x.key] }} /></button>; })}
  </div>;
}

/** One line: the least the piece can cost, and the least in the metal shown. */
export function FromPrice({ code, metal, className = 'text-[14px]' }: { code: string; metal?: string; className?: string }) {
  const { t } = useAtelierLanguage(), least = startsFrom(code), here = startsIn(code, metal); if (!least) return null;
  return <span className={`block text-white ${className}`} data-from-price={code}>{t('From')} {least.price}{least.metal && ` ${t(least.metal)}`}{least.metal && here && here !== least.price && metal ? `, ${here} ${t('in')} ${t(/platinum/i.test(metal) ? 'platinum' : '18k gold')}` : ''}</span>;
}

type Open = (design: CustomDesign, choice: Record<string, string>) => void;
type Shelf = { label: string; note: string; designs: CustomDesign[] };
/** What a tile needs: a made-to-order design, or one of the house's ready-made pieces. */
interface Worn { code: string; name: string; category: string; engravable?: boolean; metal?: string; open: () => void; heart: ReactNode }
/** A piece worn: the photograph, its name, why, and from how much. The section's hero is larger and says so. */
function WornTile({ piece: p, taste, eager, hero, shelf }: { piece: Worn; taste: Taste; eager?: boolean; hero?: { loved: number }; /** the shelf a hero was lifted from: a child's age must still be said */ shelf?: string }) {
  const { t } = useAtelierLanguage();
  return <div className="relative w-full" style={{ maxWidth: hero ? 'max(300px, min(560px, (100dvh - 340px) * .8))' : 480 }} data-hero={hero ? p.code : undefined}>
    <button type="button" onClick={p.open} data-design-tile={p.code} aria-label={`Open ${p.name}`} className="block w-full text-center">
      <WornPicture design={p} metal={p.metal} initials={taste.initials} eager={eager} />
      <span className="block pt-3" />
      {shelf && <span className="block text-[14px] text-white">{t(shelf)}</span>}
      {hero && hero.loved > 0 && <span className="block text-[14px] text-white" data-most-loved={hero.loved}>{t('Most loved')} · {hero.loved} {t('hearts')}</span>}
      <span className="block" style={{ fontFamily: 'var(--font-satoshi)', fontSize: hero ? 28 : 22, lineHeight: 1.25, color: '#ffffff' }}>{t(p.name)}</span>
      <span className="mt-0.5 block text-[14px] text-white">{t(STORIES[p.code]?.hook ?? '')}</span>
      {hero && <span className="mt-3 inline-flex min-h-11 items-center rounded-full px-6 text-[14px] font-medium shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e' }}>{t('Make it yours')}</span>}
    </button>
    <PriceBubble code={p.code} metal={p.metal} onOpen={p.open} />
    <span className="absolute right-3 top-3 z-10">{p.heart}</span>
  </div>;
}

/** Any section of the Boutique (24 Dec 2026): the most loved piece leads, then the rest, each photographed worn.
 *  `shelves` keep a section's own headings (Accessories, Kids, Seniors); `ready` are the house's ready-made pieces. */
export default function AccessoryFeed({ section, designs, shelves, ready = [], onOpen, onOpenReady }: { section: string; designs: CustomDesign[]; shelves?: Shelf[]; ready?: BoutiquePiece[]; onOpen: Open; onOpenReady?: (piece: BoutiquePiece, tone: Tone | null) => void }) {
  const { t } = useAtelierLanguage(), taste = useTaste(), hearts = useHearts();
  const own = (d: CustomDesign): Worn => { const choice = choiceFor(d, taste); return { code: d.code, name: d.name, category: d.category, engravable: d.engravable, metal: choice.metal, open: () => onOpen(d, choice),
    heart: <WishHeart size="tile" whole kind="design" code={d.code} name={d.name} image={`/atelier/designs/${d.code}/tile-v5.webp`} setting={d.category} options={designConfiguration(d, choice)} /> }; };
  const house = (p: BoutiquePiece): Worn => { const metal = TONES.find(x => x.key === taste.tone)?.metal ?? '925 silver'; return { code: p.assetId, name: p.name, category: p.category ?? '', metal, open: () => onOpenReady?.(p, taste.tone),
    heart: <WishHeart size="tile" whole kind="piece" code={p.assetId} name={p.name} image={p.thumbnail || p.heroImage || p.poster} setting={p.category ?? ''} /> }; };
  const all = [...designs.map(own), ...ready.map(house)], lead = heroOf(all.map(p => p.code), hearts), first = lead && all.find(p => p.code === lead.code);
  const rest = (shelves ? shelves.map(x => ({ label: x.label, note: x.note, pieces: x.designs.map(own) })) : [{ label: '', note: '', pieces: all }]).map(x => ({ ...x, pieces: x.pieces.filter(p => p.code !== lead?.code) })).filter(x => x.pieces.length);
  return (
    <div data-shelf={section}>
      {section === 'accessory' ? <MakeThemMine taste={taste} /> : <YourMetal taste={taste} />}
      {first && <section className="mb-14 flex justify-center" aria-label={t(first.name)}><WornTile piece={first} taste={taste} eager hero={lead} shelf={section === 'accessory' ? undefined : shelves?.find(x => x.designs.some(d => d.code === first.code))?.label} /></section>}
      {rest.map((shelf, i) => (
        <section key={shelf.label || i} data-accessory-shelf={shelf.label || undefined} className="mb-12">
          {shelf.label && <><h3 className="text-center" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 20, color: '#ffffff' }}>{t(shelf.label)}</h3>
            <p className="mx-auto mb-4 mt-1 max-w-sm text-center text-[13px] leading-5 text-white">{t(shelf.note)}</p></>}
          <div className="grid grid-cols-1 items-start justify-items-center gap-y-9" data-one-per-row>
            {shelf.pieces.map(p => <WornTile key={p.code} piece={p} taste={taste} />)}
          </div>
        </section>))}
    </div>
  );
}
