'use client';
import { DesignThumb } from './CustomDesigns';
import { useAtelierLanguage } from './AtelierLanguage';
import { collectionDesigns } from '../lib/collections';
import type { CollectionEntry } from '../lib/collection-logic';

/** A collection in the Boutique, laid out like a piece tile: the set's pieces floating, its name and what is in it. */
export default function CollectionCard({ entry, onOpen }: { entry: CollectionEntry; onOpen: () => void }) {
  const { t } = useAtelierLanguage();
  const designs = collectionDesigns(entry);
  return (
    // Name first, then the pieces in one row, inside one frame: each set reads as its own card (Dec 2026 audit: the
    // name under a 2 × 2 grid sat between two sets' pictures and read as the next set's title)
    <button type="button" onClick={onOpen} data-collection-card={entry.id} className="flex w-full flex-col items-center rounded-2xl px-3 pb-4 pt-3 text-center transition-transform hover:-translate-y-1" aria-label={`${t('View')} ${t(entry.name)}`}
      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.14)' }}>
      <p className="ames-piece-name" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 20, color: '#ffffff' }}>{t(entry.name)}</p>
      <p className="mt-0.5 text-[11px]" style={{ color: '#ffffff' }}>{designs.map(d => t(d.name)).join(' · ')}</p>
      <div className="mt-2 grid w-full gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(2, designs.length)}, minmax(0, 1fr))` }}>
        {designs.map(d => (
          <div key={d.code} className="aspect-[4/5]">
            <DesignThumb design={d} metal={entry.defaults?.metal} sizes="(min-width: 760px) 120px, 25vw" />
          </div>))}
      </div>
      <p className="mt-2 text-[11px]" style={{ color: '#ffffff' }} data-collection-finish>{[entry.defaults?.metal, entry.defaults?.stones === 'Natural diamond' ? 'natural diamonds' : entry.defaults?.stones].filter((v): v is string => !!v).map(v => t(v)).join(' · ')}{entry.defaults?.metal ? ` · ${t('change anything')}` : ''}</p>
      <span className="mt-2 inline-flex min-h-10 items-center rounded-full px-5 text-[13px] font-medium" style={{ background: '#ffffff', color: '#0c3b2e' }}>{t('View the collection')}</span>
    </button>
  );
}
