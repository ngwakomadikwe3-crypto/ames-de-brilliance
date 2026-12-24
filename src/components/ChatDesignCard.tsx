'use client';
// The piece a customer is designing in the chat (Dec 2026): what SAME read from their words, as one of the house
// designs with those choices; "See it in 3D" opens it in the Boutique exactly so, and the heart saves this version.
// Each card can be customised further on the spot, engraved where the piece takes it, and sent for a price. A photo
// of any piece (from the internet, or their own) becomes a made-to-order request the same way.
import PiecePrice from './PiecePrice';
import { useState } from 'react';
import { WishHeart } from './Wishlist';
import { useAtelierLanguage } from './AtelierLanguage';
import SampleQuote from './SampleQuote';
import EngravingField from './EngravingField';
import { HOUSE_WHATSAPP, shortConfiguration } from '../lib/wishlist';
import { bespokeLine, type BespokeRing } from '../lib/bespoke-ring';
import type { ChatCustomisation } from '../lib/chat-customise';
import { CUSTOM_DESIGNS, METAL, designConfiguration, type CustomDesign } from '../lib/custom-designs';
import { RING_STONES, designLiveUrl } from '../lib/design-live';
import { ENGRAVABLE, engravingKind, withEngraving, type Engraving } from '../lib/engraving';
import { DesignStage } from './CustomDesigns';

const card = { background: 'rgba(3,24,21,0.62)', border: '1px solid rgba(235,247,243,0.22)', color: '#ffffff' } as const;
const bubble = { background: '#ffffff', color: '#0c3b2e' } as const;
/** The quote service's kind of piece for a design's category (cufflinks are priced as accessories). */
const settingFor = (category: string) => (category === 'cufflinks' ? 'accessory' : category);
const engravable = (category: string, design?: CustomDesign) => ENGRAVABLE.has(category) || !!design?.engravable;

/** The chat's stage while a piece is being designed: that design in 3D, with the chosen metal and stones on it. */
export function ChatDesignStage({ custom, closest = false }: { custom: ChatCustomisation; closest?: boolean }) {
  const { t } = useAtelierLanguage();
  const design = CUSTOM_DESIGNS.find(d => d.code === custom.code);
  if (!design) return null;
  return (
    <div className="mx-auto w-full shrink-0 text-center" style={{ maxWidth: 420, padding: '4px 16px 8px' }} data-chat-design-stage={custom.code}>
      <div style={{ height: 'clamp(230px, 32dvh, 300px)' }}><DesignStage key={design.code} design={design} wear="full" live={designLiveUrl(design, custom.choice)} /></div>
      <p className="mt-1 text-[13px]" style={{ fontFamily: 'var(--font-satoshi)', color: '#ffffff' }}>{t(custom.name)} <span className="text-[11px] opacity-80">· {t(closest ? 'the closest AMES ring to yours' : 'your design')}</span></p>
    </div>
  );
}

/** Choices as tap-to-pick chips, one row per option (the Make it yours sheet's way, inside the chat). */
function Chips({ label, choices, value, onPick }: { label: string; choices: string[]; value: string; onPick: (v: string) => void }) {
  const { t } = useAtelierLanguage();
  return (
    <fieldset className="min-w-0" data-chat-option={label}>
      <legend className="text-[11px] opacity-80">{t(label)}</legend>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {choices.map(c => <button key={c} type="button" aria-pressed={value === c} onClick={() => onPick(c)} className="min-h-9 rounded-full px-3 text-[12px]"
          style={value === c ? bubble : { border: '1px solid rgba(255,255,255,0.35)', color: '#ffffff' }}>{t(c)}</button>)}
      </div>
    </fieldset>
  );
}

/** Customise further, engrave, ask for a price: the three folds under every card. */
function Finish({ customise, category, design, engraving, setEngraving, quote }: { customise?: React.ReactNode; category: string; design?: CustomDesign;
  engraving: Engraving | null; setEngraving: (e: Engraving | null) => void; quote: React.ReactNode }) {
  const { t } = useAtelierLanguage();
  return (
    <div className="grid gap-1 text-[13px]">
      {customise && <details className="border-t border-white/15" data-chat-customise>
        <summary className="cursor-pointer py-3">{t('Customise further')}</summary>
        <div className="grid gap-3 pb-3">{customise}</div>
      </details>}
      {engravable(category, design) && <details className="border-t border-white/15" data-chat-engrave>
        <summary className="cursor-pointer py-3">{engraving?.text ? `${t('Engraving')}: “${engraving.text}”` : t('Add an engraving')}</summary>
        <EngravingField category={category} value={engraving} onChange={setEngraving} />
      </details>}
      {quote}
    </div>
  );
}

/** A ring beyond the house's ten: the ring in the customer's words, what the bench builds beyond the closest house
 *  ring shown in 3D, a heart that keeps it, a price request, and a message to the house (for the customer to send). */
function BespokeCard({ bespoke, onOpen }: { bespoke: BespokeRing; onOpen: (c: ChatCustomisation) => void }) {
  const { t } = useAtelierLanguage();
  const [engraving, setEngraving] = useState<Engraving | null>(null);
  const custom = bespoke.closest, line = bespokeLine(bespoke);
  const configuration = withEngraving(`${line} · Order kit spec: ${JSON.stringify(bespoke.spec)}`, engraving, 'ring');
  const ask = `Hello AMES, I would like this ring made for me: ${line.replace(/^Bespoke ring: /, '')}.\n\n(For the workshop, the order kit spec: ${JSON.stringify(bespoke.spec)})`;
  const stone = bespoke.words.find(w => w.startsWith('Stone: '))?.slice(7) ?? 'diamond';
  return (
    <div data-chat-bespoke={custom.code} className="flex w-full max-w-[85%] flex-col gap-3 rounded-2xl p-3" style={card}>
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] opacity-80">{t('Your bespoke ring')}</p>
        <ul className="mt-1 space-y-0.5 text-[14px]" style={{ fontFamily: 'var(--font-satoshi)' }} data-chat-bespoke-words>
          {bespoke.words.map(w => <li key={w}>{w.slice(w.indexOf(': ') + 2)}</li>)}
        </ul>
      </div>
      {bespoke.beyond.length > 0 && <p className="text-[12px] opacity-90" data-chat-bespoke-beyond>
        {t('Shown in 3D: the closest AMES ring')}, {t(custom.name)}. {t('The bench makes yours exactly as written, with')} {bespoke.beyond.join(', ')}.
      </p>}
      {bespoke.notes.map(n => <p key={n} className="text-[11px] opacity-80">{n}</p>)}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onOpen(custom)} data-chat-design-open className="min-h-11 flex-1 rounded-full px-4 text-[13px] font-medium shadow-lg" style={bubble}>
          {t('See the closest in 3D')}
        </button>
        <WishHeart kind="design" code={custom.code} name={t('Bespoke ring')} image={`/atelier/designs/${custom.code}/tile-v5.webp`} setting="ring" options={line} choice={custom.choice} />
      </div>
      <Finish category="ring" engraving={engraving} setEngraving={setEngraving}
        quote={<SampleQuote stone={stone} setting="ring" cut={bespoke.spec.stone.cut.toLowerCase()} metal={bespoke.words.find(w => w.startsWith('Metal: '))?.slice(7) ?? bespoke.spec.metal}
          configuration={configuration} subject={t('Bespoke ring')} />} />
      <a href={`https://wa.me/${HOUSE_WHATSAPP}?text=${encodeURIComponent(ask)}`} target="_blank" rel="noopener noreferrer" data-chat-bespoke-send
        className="flex min-h-11 items-center justify-center rounded-full px-4 text-[13px] font-medium" style={{ border: '1px solid rgba(255,255,255,0.6)', color: '#ffffff' }}>
        {t('Ask the house to make it')}
      </a>
      <p className="text-[11px] opacity-80">{t('Opens WhatsApp with your ring written out, for you to send. Tell me what to change: stone, cut, claws, band, metal, size.')}</p>
    </div>
  );
}

/** A house design with the customer's choices: changeable on the card (the stage follows), engraved, priced. */
function DesignCard({ custom: start, onOpen, onChange }: { custom: ChatCustomisation; onOpen: (c: ChatCustomisation) => void; onChange?: (c: ChatCustomisation) => void }) {
  const { t } = useAtelierLanguage();
  const design = CUSTOM_DESIGNS.find(d => d.code === start.code);
  const [choice, setChoice] = useState(start.choice);
  const [engraving, setEngraving] = useState<Engraving | null>(null);
  const custom: ChatCustomisation = design ? { ...start, choice, configuration: designConfiguration(design, choice) } : start;
  const short = shortConfiguration(custom.configuration, 12);
  const pick = (key: string, value: string) => { const next = { ...choice, [key]: value }; setChoice(next); if (design) onChange?.({ ...start, choice: next, configuration: designConfiguration(design, next) }); };
  return (
    <div data-chat-design={custom.code} className="flex w-full max-w-[85%] flex-col gap-3 rounded-2xl p-3" style={card}>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/atelier/designs/${custom.code}/tile-v5.webp`} alt="" className="h-16 w-16 shrink-0 rounded-xl object-contain" style={{ background: 'rgba(0,0,0,0.2)' }} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.16em] opacity-80">{t('Your design')}</p>
          <p className="text-[16px]" style={{ fontFamily: 'var(--font-satoshi)' }}>{t(custom.name)}</p>
          {short && <p className="text-[12px] opacity-90" data-chat-design-choices>{short}</p>}
        </div>
      </div>
      {start.changed.length > 0 && <p className="text-[11px] opacity-80">{t('From your message')}: {start.changed.map(l => t(l)).join(', ')}</p>}
      <PiecePrice code={custom.code} choice={custom.choice} size={18} />
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onOpen(custom)} data-chat-design-open className="min-h-11 flex-1 rounded-full px-5 text-[13px] font-medium shadow-lg" style={bubble}>
          {t('See it in 3D')}
        </button>
        <WishHeart kind="design" code={custom.code} name={custom.name} image={`/atelier/designs/${custom.code}/tile-v5.webp`} setting={custom.category} options={withEngraving(custom.configuration, engraving, engravingKind(custom))} choice={custom.choice} />
      </div>
      <Finish category={engravingKind(custom)} design={design} engraving={engraving} setEngraving={setEngraving}
        customise={design?.options.map(o => <Chips key={o.key} label={o.label} choices={o.choices} value={choice[o.key] ?? o.choices[0]} onPick={v => pick(o.key, v)} />)}
        quote={<SampleQuote stone={choice.accent ?? choice.stones ?? 'Diamond'} setting={settingFor(custom.category)} cut={choice.cut ?? ''} metal={choice.metal ?? ''}
          configuration={withEngraving(custom.configuration, engraving, engravingKind(custom))} subject={t(custom.name)} />} />
      <p className="text-[11px] opacity-80">{t('Or tell me what to change: metal, stone, cut, size.')}</p>
    </div>
  );
}

/** What kind of piece a photo shows, as the quote service knows them. */
const PHOTO_KINDS: [string, string][] = [['Ring', 'ring'], ['Earrings', 'earrings'], ['Necklace', 'necklace'], ['Pendant', 'pendant'], ['Bracelet', 'bracelet'], ['Watch', 'watch'], ['Something else', 'accessory']];
const RING_SIZES = ['Not sure yet', ...'HIJKLMNOPQRSTUVWXYZ'.split('')];
/** A guess at the kind of piece from the customer's words ("make this ring in gold"), ring when they say nothing. */
export function photoKind(text: string): string {
  const t = ' ' + text.toLowerCase() + ' ';
  return / (earrings?|studs?) /.test(t) ? 'earrings' : / (necklace|chain|choker) /.test(t) ? 'necklace' : / pendant /.test(t) ? 'pendant'
    : / (bracelet|bangle|cuff) /.test(t) ? 'bracelet' : / watch /.test(t) ? 'watch' : / (cufflinks?|brooch|anklet|tiara) /.test(t) ? 'accessory' : 'ring';
}

/** A photo of any piece, made to order: the picture, what it is, the choices that change it, engraving, a price. */
function PhotoCard({ photo, url, text }: { photo: File; url: string; text: string }) {
  const { t } = useAtelierLanguage();
  const [kind, setKind] = useState(() => photoKind(text));
  const [choice, setChoice] = useState<Record<string, string>>({ metal: 'As in the picture', stone: 'As in the picture', diamonds: 'As in the picture', size: 'Not sure yet' });
  const [notes, setNotes] = useState(text);
  const [engraving, setEngraving] = useState<Engraving | null>(null);
  const label = PHOTO_KINDS.find(([, k]) => k === kind)?.[0] ?? 'Piece';
  const pick = (key: string) => (v: string) => setChoice(c => ({ ...c, [key]: v }));
  const configuration = withEngraving([`Made to order from the customer's picture: ${label.toLowerCase()}`, `Metal: ${choice.metal}`, `Main stone: ${choice.stone}`,
    `Diamonds: ${choice.diamonds}`, kind === 'ring' && `Ring size (UK/SA): ${choice.size}`, notes.trim() && `Their words: ${notes.trim()}`].filter(Boolean).join(' · '), engraving, kind);
  return (
    <div data-chat-photo-order className="flex w-full max-w-[85%] flex-col gap-3 rounded-2xl p-3" style={card}>
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={t('Your picture')} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.16em] opacity-80">{t('Made to order from your picture')}</p>
          <p className="text-[13px]">{t('The house makes this piece for you, as in the picture or changed the way you choose below, and confirms the price and lead time before anything is made.')}</p>
        </div>
      </div>
      <Chips label="What is it?" choices={PHOTO_KINDS.map(([l]) => l)} value={label} onPick={l => setKind(PHOTO_KINDS.find(([x]) => x === l)?.[1] ?? 'ring')} />
      <Chips label="Metal" choices={['As in the picture', ...METAL.choices]} value={choice.metal} onPick={pick('metal')} />
      <details className="border-t border-white/15 text-[13px]" data-chat-customise>
        <summary className="cursor-pointer py-3">{t('Customise further')}</summary>
        <div className="grid gap-3 pb-3">
          <Chips label="Main stone" choices={['As in the picture', ...RING_STONES]} value={choice.stone} onPick={pick('stone')} />
          <Chips label="Diamonds" choices={['As in the picture', 'Moissanite', 'Natural diamond', 'Lab-grown diamond']} value={choice.diamonds} onPick={pick('diamonds')} />
          {kind === 'ring' && <Chips label="Ring size (UK/SA)" choices={RING_SIZES} value={choice.size} onPick={pick('size')} />}
          <label className="grid gap-1 text-[12px]">{t('Anything to change from the picture')}
            <textarea value={notes} onChange={e => setNotes(e.target.value.slice(0, 500))} rows={2} maxLength={500} data-chat-photo-notes
              className="rounded-lg bg-[#10372f] px-3 py-2 text-[16px] sm:text-[13px]" placeholder={t('A thinner band, a bigger stone, no halo...')} />
          </label>
        </div>
      </details>
      <Finish category={kind} engraving={engraving} setEngraving={setEngraving}
        quote={<SampleQuote stone={choice.stone} setting={kind} cut="" metal={choice.metal} configuration={configuration} subject={`${t(label)} ${t('from your picture')}`} photo={photo} />} />
    </div>
  );
}

export default function ChatDesignCard({ custom, bespoke, photo, onOpen, onChange }: { custom?: ChatCustomisation; bespoke?: BespokeRing;
  photo?: { file: File; url: string; text: string }; onOpen: (c: ChatCustomisation) => void; onChange?: (c: ChatCustomisation) => void }) {
  if (photo) return <PhotoCard photo={photo.file} url={photo.url} text={photo.text} />;
  if (bespoke) return <BespokeCard bespoke={bespoke} onOpen={onOpen} />;
  return custom ? <DesignCard custom={custom} onOpen={onOpen} onChange={onChange} /> : null;
}
