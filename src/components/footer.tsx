"use client";

import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  // the landing page carries its own footer
  if (isHome) return null;
  // the footer wears the chosen silk's surface and ink, like the bar above (Dec 2026 audit: a grey band, grey text)
  const bg = "var(--site-surface, #0b2f26)";
  const text = "color-mix(in srgb, var(--site-ink, #f5f5f5) 78%, transparent)";
  const strong = "var(--site-ink, #f5f5f5)";
  const border = "color-mix(in srgb, var(--site-ink, #f5f5f5) 12%, transparent)";

  return (
    <footer
      className="shrink-0 px-4 md:px-6 py-6 text-[10px] leading-relaxed"
      style={{ background: bg, borderTop: `1px solid ${border}`, color: text }}
    >
      <div className="max-w-5xl mx-auto space-y-2">
        <div>
          <strong style={{ color: strong, fontWeight: 500 }}>HOUSEofAMES</strong>{" "}
          <span style={{ color: text }}>· Botswana</span>
        </div>
        <div>Gaborone, Botswana · WhatsApp: +267 72 839 152</div>
        <div className="flex gap-3 pt-1">
          <a href="/terms" className="underline" style={{ color: text }}>Terms of Use</a>
          <a href="/privacy" className="underline" style={{ color: text }}>Privacy</a>
          <a href="/compliance" className="underline" style={{ color: text }}>Compliance</a>
        </div>
        <div>Contact the HOUSEofAMES desk for transaction documentation and compliance enquiries.</div>
        <div>© 2026 HOUSEofAMES</div>
      </div>
    </footer>
  );
}
