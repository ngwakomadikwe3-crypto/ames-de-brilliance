"use client";

import HouseNavigation from "./HouseNavigation";
import { usePathname } from "next/navigation";

const NAV = [
  { label: "App", href: "/app" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Compliance", href: "/compliance" },
];

export default function Header() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  // the landing page carries its own glass navigation
  if (isHome) return null;

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  // One menu (HouseNavigation) on every page, the staff links inside it: the old second menu button and the grey
  // staff links in the bar repeated it (Dec 2026 audit). The bar wears the chosen silk (globals.css).
  return (
    <header className="shrink-0 relative z-50" style={{ background: 'var(--site-surface, #0b2f26)', color: 'var(--site-ink, #f5f5f5)', borderBottom: '1px solid color-mix(in srgb, var(--site-ink, #f5f5f5) 12%, transparent)' }}>
      <div className="max-w-5xl mx-auto flex items-center justify-between px-4 md:px-6 py-3">
        <HouseNavigation staff={NAV.filter(l => l.href !== '/app').map(l => ({ ...l, active: isActive(l.href) })).concat({ label: 'Staff sign in', href: '/login', active: isActive('/login') })} />
      </div>
    </header>
  );
}
