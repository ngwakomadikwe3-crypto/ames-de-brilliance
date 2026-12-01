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
    <button type="button" onClick={onOpen} data-collection-card={entry.id} className="ames-piece-tile flex flex-col items-center text-center" aria-label={`Open ${entry.name}`}>
      <div className="grid w-full grid-cols-2 gap-1">
        {designs.map(d => (
          <div key={d.code} className="aspect-[4/5]">
            <DesignThumb design={d} sizes="(min-width: 760px) 180px, 25vw" />
          </div>))}
      </div>
      <p className="ames-piece-name mt-2" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 22, color: '#ffffff' }}>{t(entry.name)}</p>
      <p className="text-[11px]" style={{ color: '#ffffff' }}>{designs.map(d => t(d.name)).join(' · ')}</p>
      <p className="text-[11px]" style={{ color: '#ffffff' }}>{t('Made to order · make the set yours · set price')}</p>
    </button>
  );
}
