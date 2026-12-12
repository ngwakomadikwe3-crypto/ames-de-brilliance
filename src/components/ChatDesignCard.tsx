'use client';
// The piece a customer is designing in the chat (Dec 2026): what SAME read from their words, as one of the house
// designs with those choices; "See it in 3D" opens it in the Boutique exactly so, and the heart saves this version.
import { WishHeart } from './Wishlist';
import { useAtelierLanguage } from './AtelierLanguage';
import { HOUSE_WHATSAPP, shortConfiguration } from '../lib/wishlist';
import { bespokeLine, type BespokeRing } from '../lib/bespoke-ring';
import type { ChatCustomisation } from '../lib/chat-customise';
import { CUSTOM_DESIGNS } from '../lib/custom-designs';
import { designLiveUrl } from '../lib/design-live';
import { DesignStage } from './CustomDesigns';

/** The chat's stage while a piece is being designed: that design in 3D, with the chosen metal and stones on it. */
export function ChatDesignStage({ custom, closest = false }: { custom: ChatCustomisation; closest?: boolean }) {
  const { t } = useAtelierLanguage();
  const design = CUSTOM_DESIGNS.find(d => d.code === custom.code);
  if (!design) return null;
  return (
    <div className="mx-auto w-full shrink-0 text-center" style={{ maxWidth: 420, padding: '4px 16px 8px' }} data-chat-design-stage={custom.code}>
      <div style={{ height: 'clamp(230px, 32dvh, 300px)' }}><DesignStage key={design.code} design={design} wear="full" live={designLiveUrl(design, custom.choice)} /></div>
      <p className="mt-1 text-[13px]" style={{ fontFamily: 'var(--font-satoshi)', color: '#ffffff' }}>{t(custom.name)} <span className="text-[11px] opacity-80">· {t(closest ? 'the closest house ring to yours' : 'your design')}</span></p>
    </div>
  );
}

/** A ring beyond the house's ten: the ring in the customer's words, what the bench builds beyond the closest house
 *  ring shown in 3D, a heart that keeps it, and a message to the house (for the customer to send) to have it made. */
function BespokeCard({ bespoke, onOpen }: { bespoke: BespokeRing; onOpen: (c: ChatCustomisation) => void }) {
  const { t } = useAtelierLanguage();
  const custom = bespoke.closest, line = bespokeLine(bespoke);
  const ask = `Hello AMES, I would like this ring made for me: ${line.replace(/^Bespoke ring: /, '')}.\n\n(For the workshop, the order kit spec: ${JSON.stringify(bespoke.spec)})`;
  return (
    <div data-chat-bespoke={custom.code} className="flex w-full max-w-[85%] flex-col gap-3 rounded-2xl p-3"
      style={{ background: 'rgba(3,24,21,0.62)', border: '1px solid rgba(235,247,243,0.22)', color: '#ffffff' }}>
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] opacity-80">{t('Your bespoke ring')}</p>
        <ul className="mt-1 space-y-0.5 text-[14px]" style={{ fontFamily: 'var(--font-satoshi)' }} data-chat-bespoke-words>
          {bespoke.words.map(w => <li key={w}>{w.slice(w.indexOf(': ') + 2)}</li>)}
        </ul>
      </div>
      {bespoke.beyond.length > 0 && <p className="text-[12px] opacity-90" data-chat-bespoke-beyond>
        {t('Shown in 3D: the closest house ring')}, {t(custom.name)}. {t('The bench makes yours exactly as written, with')} {bespoke.beyond.join(', ')}.
      </p>}
      {bespoke.notes.map(n => <p key={n} className="text-[11px] opacity-80">{n}</p>)}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onOpen(custom)} data-chat-design-open className="min-h-11 flex-1 rounded-full px-4 text-[13px] font-medium shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e' }}>
          {t('See the closest in 3D')}
        </button>
        <WishHeart kind="design" code={custom.code} name={t('Bespoke ring')} image={`/atelier/designs/${custom.code}/tile-v3.webp`} setting="ring" options={line} choice={custom.choice} />
      </div>
      <a href={`https://wa.me/${HOUSE_WHATSAPP}?text=${encodeURIComponent(ask)}`} target="_blank" rel="noopener noreferrer" data-chat-bespoke-send
        className="flex min-h-11 items-center justify-center rounded-full px-4 text-[13px] font-medium" style={{ border: '1px solid rgba(255,255,255,0.6)', color: '#ffffff' }}>
        {t('Ask the house to make it')}
      </a>
      <p className="text-[11px] opacity-80">{t('Opens WhatsApp with your ring written out, for you to send. Tell me what to change: stone, cut, claws, band, metal, size.')}</p>
    </div>
  );
}

export default function ChatDesignCard({ custom, bespoke, onOpen }: { custom: ChatCustomisation; bespoke?: BespokeRing; onOpen: (c: ChatCustomisation) => void }) {
  const { t } = useAtelierLanguage();
  if (bespoke) return <BespokeCard bespoke={bespoke} onOpen={onOpen} />;
  const short = shortConfiguration(custom.configuration, 12);
  return (
    <div data-chat-design={custom.code} className="flex w-full max-w-[85%] flex-col gap-3 rounded-2xl p-3"
      style={{ background: 'rgba(3,24,21,0.62)', border: '1px solid rgba(235,247,243,0.22)', color: '#ffffff' }}>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/atelier/designs/${custom.code}/tile-v3.webp`} alt="" className="h-16 w-16 shrink-0 rounded-xl object-contain" style={{ background: 'rgba(0,0,0,0.2)' }} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.16em] opacity-80">{t('Your design')}</p>
          <p className="text-[16px]" style={{ fontFamily: 'var(--font-satoshi)' }}>{t(custom.name)}</p>
          {short && <p className="text-[12px] opacity-90" data-chat-design-choices>{short}</p>}
        </div>
      </div>
      {custom.changed.length > 0 && <p className="text-[11px] opacity-80">{t('From your message')}: {custom.changed.map(l => t(l)).join(', ')}</p>}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onOpen(custom)} data-chat-design-open className="min-h-11 flex-1 rounded-full px-5 text-[13px] font-medium shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e' }}>
          {t('See it in 3D')}
        </button>
        <WishHeart kind="design" code={custom.code} name={custom.name} image={`/atelier/designs/${custom.code}/tile-v3.webp`} setting={custom.category} options={custom.configuration} choice={custom.choice} />
      </div>
      <p className="text-[11px] opacity-80">{t('Tell me what to change: metal, stone, cut, size. Price on request: the house confirms every quote.')}</p>
    </div>
  );
}
