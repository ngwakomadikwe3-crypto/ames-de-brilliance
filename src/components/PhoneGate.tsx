'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import HouseWordmark from './HouseWordmark';
import { useDeviceLevel } from '../lib/device-level';
import { isShopPath } from '../lib/phone-gate';
import { HOUSE_WHATSAPP } from '@/lib/wishlist';

/** HOUSEofAMES opens on high-end phones only (owner, 22 Dec 2026). The shop is closed to any other phone, with a way to
 *  reach the House instead; a customer's own account, orders and quotes, the legal pages and the workspaces stay open. */
export default function PhoneGate({ children }: { children: ReactNode }) {
  const level = useDeviceLevel(), path = usePathname();
  if (!level || level === 'full' || !isShopPath(path)) return <>{children}</>;
  const ask = 'Hello HOUSEofAMES, my phone cannot open the app. Please help me choose a piece.';
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center gap-6 p-8 text-center text-white" data-phone-gate>
      <HouseWordmark size={22} />
      <h1 className="text-3xl">Made for high-end phones</h1>
      <p className="max-w-md text-sm leading-relaxed">Every AMES piece is shown in live 3D, light by light, and this phone cannot show it as it deserves. Please open HOUSEofAMES on one of these, or on a computer:</p>
      <ul className="max-w-md space-y-1 text-sm">
        <li>iPhone 11 or newer, with iOS 17 or later</li>
        <li>Samsung Galaxy S21 or newer, A55, A56, Z Flip3 or Z Fold3 and newer</li>
        <li>Google Pixel 6 or newer</li>
      </ul>
      <p className="max-w-md text-sm">Have one of these already? Update your phone and its browser, then try again.</p>
      <a href={`https://wa.me/${HOUSE_WHATSAPP}?text=${encodeURIComponent(ask)}`} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center rounded-full bg-white px-6 text-sm font-medium" style={{ color: '#0c3b2e' }}>WhatsApp the House</a>
    </div>
  );
}
