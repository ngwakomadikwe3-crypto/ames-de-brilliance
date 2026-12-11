'use client';
// Share this look: the piece as it is configured on screen, as a branded AMES picture (the 3D view on the chosen silk,
// the house name, the piece and its choices, houseofames.com) with a link that opens the same configuration.
// The 3D picture is kept readable because the page carries [data-ring-photo] (the engine then preserves its buffer).
import { useState, type RefObject } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import { shortConfiguration } from '../lib/wishlist';

const W = 1080, H = 1350;
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(' '), lines: string[] = []; let line = '';
  for (const w of words) { const next = line ? `${line} ${w}` : w; if (ctx.measureText(next).width > max && line) { lines.push(line); line = w; } else line = next; }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}
/** The look as a PNG: silk, piece, house name, piece name and choices. */
export async function composeLook(stage: HTMLElement, name: string, configuration: string): Promise<Blob | null> {
  const gl = stage.querySelector('canvas');
  const shell = stage.closest('.ames-app-shell') as HTMLElement | null;
  const css = shell ? getComputedStyle(shell) : null;
  const white = shell?.dataset.silk === 'white';
  const surface = css?.getPropertyValue('--silk-surface').trim() || (white ? '#f1f0ee' : '#0b2f26');
  const ink = white ? '#141414' : '#ffffff';
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); if (!ctx) return null;
  // the silk: its surface, lit from the centre like the stage
  ctx.fillStyle = surface; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, W * 0.8);
  glow.addColorStop(0, white ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.16)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  // the piece, contained in the middle
  if (gl && gl.width && gl.height) {
    const box = { x: 60, y: 170, w: W - 120, h: 900 }, k = Math.min(box.w / gl.width, box.h / gl.height);
    const w = gl.width * k, h = gl.height * k;
    try { ctx.drawImage(gl, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h); } catch { /* a tainted or lost context: the card without the picture */ }
  }
  await document.fonts?.ready;
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // the house name, wide-set like the mark on the pieces
  ctx.font = '500 54px Satoshi, "Helvetica Neue", Arial, sans-serif';
  const letters = 'AMES'.split(''), gap = 34, widths = letters.map(l => ctx.measureText(l).width), total = widths.reduce((a, b) => a + b, 0) + gap * 3;
  let x = W / 2 - total / 2; ctx.textAlign = 'left';
  letters.forEach((l, i) => { ctx.fillText(l, x, 112); x += widths[i] + gap; });
  ctx.textAlign = 'center';
  ctx.font = '400 58px Satoshi, "Helvetica Neue", Arial, sans-serif'; ctx.fillText(name, W / 2, 1150);
  ctx.globalAlpha = 0.82; ctx.font = '400 30px Satoshi, "Helvetica Neue", Arial, sans-serif';
  wrap(ctx, shortConfiguration(configuration), W - 160).forEach((l, i) => ctx.fillText(l, W / 2, 1204 + i * 40));
  ctx.globalAlpha = 0.7; ctx.font = '500 26px Satoshi, "Helvetica Neue", Arial, sans-serif'; ctx.fillText('houseofames.com', W / 2, H - 46);
  ctx.globalAlpha = 1;
  return new Promise(res => c.toBlob(res, 'image/png'));
}

/** The button: the phone's share sheet with the picture and the link; elsewhere the picture downloads and the link is copied. */
export default function ShareLook({ stage, name, configuration, link }: { stage: RefObject<HTMLElement | null>; name: string; configuration: string; link: () => string }) {
  const { t } = useAtelierLanguage();
  const [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const share = async () => {
    if (!stage.current) return;
    setBusy(true); setNote('');
    try {
      const url = link(), text = `${name} · AMES`;
      const blob = await composeLook(stage.current, name, configuration);
      const file = blob ? new File([blob], `ames-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: text, text: `${text}\n${url}` }); setNote(t('Shared')); return; }
      if (file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
      try { await navigator.clipboard.writeText(url); setNote(t(file ? 'Picture saved, link copied' : 'Link copied')); } catch { setNote(file ? t('Picture saved') : url); }
    } catch (e) { if ((e as Error).name !== 'AbortError') setNote(t('Could not share right now')); }
    finally { setBusy(false); }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={share} disabled={busy} data-share-look className="ames-pill inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[12px] disabled:opacity-50">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
        {t('Share this look')}
      </button>
      <span role="status" aria-live="polite" className="text-[11px]">{note}</span>
    </span>
  );
}
