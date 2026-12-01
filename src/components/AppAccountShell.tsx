'use client';
import {useSilk} from './SilkPreference';
import Link from 'next/link';
import type { ReactNode } from 'react';
import HouseNavigation from './HouseNavigation';

export default function AppAccountShell({ title, children }: { title: string; children: ReactNode }) {
  const silk=useSilk();
  return <div data-silk={silk.toLowerCase()} className="ames-app-shell ames-account-shell">
    <header className="ames-account-header"><HouseNavigation language={false}/></header>
    <div className="ames-account-content">
      <Link href="/app" className="ames-account-back">← Back to HOUSEofAMES</Link>
      <h1>{title}</h1>
      {children}
      <nav className="ames-account-links" aria-label="House information"><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/compliance">Compliance</Link><Link href="/trade" data-trade-link>Trade Enquiries</Link></nav>
    </div>
  </div>;
}
