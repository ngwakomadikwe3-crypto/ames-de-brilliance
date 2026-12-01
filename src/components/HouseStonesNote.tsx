'use client';
// Inside Make it yours: the stones the house has posted as available right now (staff desk → Gemstones for
// jewellery), so a customer choosing stones and accents sees what is on hand. Nothing shows until something is posted.
import { useAtelierLanguage } from './AtelierLanguage';
import { useJewelleryStones } from './useJewelleryStones';
import { availableStones, quantityLabel, sizeLabel } from '../lib/jewellery-stones';

export default function HouseStonesNote() {
  const { t } = useAtelierLanguage();
  const lots = availableStones(useJewelleryStones());
  if (!lots.length) return null;
  return <div className="mt-4 border-t border-white/15 pt-3 text-[11px] leading-5 text-white" data-house-stones-note>
    <p className="text-xs text-white/80">{t('Stones on hand at the house')}</p>
    <ul className="mt-1 space-y-0.5">
      {lots.map(l => <li key={l.id}>{[l.name, l.colour, l.shapes.join('/'), sizeLabel(l), quantityLabel(l.quantity).toLowerCase()].filter(Boolean).join(' · ')} <span className="text-white/70">({l.uses.map(u => t(u).toLowerCase()).join(', ')})</span></li>)}
    </ul>
    <p className="mt-1 text-white/75">{t('Name the one you would like in your quote request, or ask SAME.')}</p>
  </div>;
}
