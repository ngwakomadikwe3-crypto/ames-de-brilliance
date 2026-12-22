'use client';
// The Chat's opening stage (owner, 21 Dec 2026): a loose diamond floating in the studio light instead of a ring,
// changing with the customer's silk as the landing page's hero stone does: white round on emerald, blue oval on
// sapphire, orange pear on burgundy, pink heart on pink, yellow emerald cut on dark, green princess on white.
// No still before it: the Gemstones page's stills are framed for that page, and the stone simply appears once drawn.
import EngineJewelryViewer from './EngineJewelryViewer';
import type { CameraPreset } from 'ames-engine';
import { useEffect, useRef, useState } from 'react';
import { useSilk, type Background } from './SilkPreference';
import { CUT_STORY, CUT_VOICES, DIAMOND_CUTS, type DiamondCut } from '../lib/diamond-cuts';

export const FLOATING_DIAMOND: Record<Background, { cut: string; stone: string; id: string }> = {
  Emerald: { cut: 'Round', stone: 'White diamond', id: 'stone-diamond' },
  Sapphire: { cut: 'Oval', stone: 'Blue diamond', id: 'stone-blue-diamond' },
  Burgundy: { cut: 'Pear', stone: 'Orange diamond', id: 'stone-orange-diamond' },
  Pink: { cut: 'Heart', stone: 'Pink diamond', id: 'stone-pink-diamond' },
  Dark: { cut: 'Emerald', stone: 'Yellow diamond', id: 'stone-fancy-color-diamond' },
  White: { cut: 'Princess', stone: 'Green diamond', id: 'stone-green-diamond' },
};
/** The loose stone model for a silk: the Gemstones page's own cut models (build-gallery-cuts.py). */
export const floatingDiamondModel = (silk: Background, cut?: DiamondCut | null) => { const d = FLOATING_DIAMOND[silk]; return `/ames-engine/gallery-cuts/${cut ?? d.cut}/${d.id}.glb?v=11`; };
export const floatingDiamondName = (silk: Background, cut?: DiamondCut | null) => { const d = FLOATING_DIAMOND[silk], c = cut ?? d.cut; return `${c === 'Emerald' ? 'Emerald-cut' : c} ${d.stone.toLowerCase()}`; };

export default function FloatingDiamond({ zoom, turntable, resetToken, paused, camera = 'gemstone', cut }: { zoom: number; turntable: boolean; resetToken: number; paused: boolean; camera?: CameraPreset; cut?: DiamondCut | null }) {
  const silk = useSilk();
  return (
    <div className="ames-floating-diamond" data-floating-diamond={silk.toLowerCase()} style={{ width: '100%', height: '100%' }}>
      <EngineJewelryViewer key={silk} src={floatingDiamondModel(silk, cut)} alt={floatingDiamondName(silk, cut)}
        autoLoad opticsProfile="gemstone-studio" cameraPreset={camera} zoom={zoom} turntableEnabled={turntable} resetToken={resetToken} paused={paused}
        style={{ width: '100%', height: '100%', borderRadius: 14 }} />
    </div>
  );
}

const bubble = (on: boolean) => ({ background: on ? '#ffffff' : 'rgba(0,0,0,0.22)', color: on ? '#0c3b2e' : '#ffffff', border: '1px solid rgba(255,255,255,0.45)' });

/** The cuts the floating diamond can take, and four voices to hear the chosen cut described. */
export function CutChooser({ silk, cut, onCut }: { silk: Background; cut: DiamondCut | null; onCut: (c: DiamondCut) => void }) {
  const shown = cut ?? (FLOATING_DIAMOND[silk].cut as DiamondCut);
  const [studio, setStudio] = useState<string[]>([]), [speaking, setSpeaking] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => { fetch('/api/cut-voice?ready=1').then(r => r.ok ? r.json() : null).then(j => { if (j?.ready && j.voices?.length) setStudio(j.voices); }).catch(() => {}); }, []);
  const stop = () => { audio.current?.pause(); audio.current = null; try { speechSynthesis.cancel(); } catch {} setSpeaking(null); };
  useEffect(() => stop, []);
  const hear = (i: number) => {
    const key = String(i); if (speaking === key) { stop(); return; }
    stop(); setSpeaking(key);
    if (studio.length) {   // the studio voices (cut-voice route): the colleagues' own, the same recording for everyone
      const a = new Audio(`/api/cut-voice?cut=${shown}&voice=${i}`); audio.current = a;
      a.onended = () => setSpeaking(null); a.onerror = () => { setStudio([]); setSpeaking(null); };
      void a.play().catch(() => setSpeaking(null)); return;
    }
    try {   // the customer's own device reads, in the four most different voices it has
      const all = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)), local = all.filter(v => v.localService);
      const pool = (local.length >= 2 ? local : all);
      const u = new SpeechSynthesisUtterance(CUT_STORY[shown]);
      if (pool.length) u.voice = pool[i % pool.length];
      u.pitch = [1, 1.2, 0.7, 0.95][i]; u.rate = [0.95, 1.02, 0.9, 0.85][i]; u.lang = u.voice?.lang ?? 'en-GB';
      u.onend = u.onerror = () => setSpeaking(null);
      speechSynthesis.speak(u);
    } catch { setSpeaking(null); }
  };
  return (
    <div className="mt-2 flex flex-col items-center gap-2" data-cut-chooser>
      {/* one row each, scrolled sideways on a narrow screen, so the chat box below always has room (22 Dec 2026) */}
      <div className="ames-no-scrollbar mx-auto flex w-fit max-w-full justify-start gap-1.5 overflow-x-auto px-2" style={{ scrollbarWidth: 'none' }} role="radiogroup" aria-label="Cut of the diamond">
        {DIAMOND_CUTS.map(c => <button key={c} type="button" role="radio" aria-checked={c === shown} data-cut={c} onClick={() => { stop(); onCut(c); }}
          className="min-h-9 shrink-0 rounded-full px-3 text-[12px]" style={bubble(c === shown)}>{c}</button>)}
      </div>
      <div className="mx-auto flex w-fit max-w-full items-center justify-start gap-1.5 overflow-x-auto px-2" style={{ scrollbarWidth: 'none' }} aria-label="Hear this cut described" data-cut-voices={studio.length ? 'studio' : 'device'}>
        <span className="shrink-0 text-[11px] text-white opacity-85">Hear it:</span>
        {(studio.length ? studio : CUT_VOICES.map(v => v.label)).map((label, i) => <button key={label + i} type="button" aria-pressed={speaking === String(i)} data-cut-voice={i} onClick={() => hear(i)}
          className="flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[12px]" style={bubble(speaking === String(i))}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{speaking === String(i) ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />}</svg>{label}</button>)}
      </div>
    </div>
  );
}
