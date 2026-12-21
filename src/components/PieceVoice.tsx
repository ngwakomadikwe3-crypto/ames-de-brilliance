'use client';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import { designByCode } from '../lib/custom-designs';
import { pieceStory } from '../lib/piece-story';
import { CUT_VOICES } from '../lib/diamond-cuts';

type Voice = { label: string; kind: 'owner' | 'house' | 'device'; n: number };

/** "Hear it described": the piece as it is customised now, read aloud. In the colleagues' own voices once they are on
 *  (/api/voice, AMES_PIECE_VOICES: a button each, by name), in the owner's when his is on, and until then by the
 *  customer's own device in four voices. A new choice stops the old description, so no voice speaks of another piece.
 *  `speakRef` is filled with "describe the finished piece": the page calls it from the Done tap of Make it yours. It reads
 *  the piece once, in the voice the customer last chose (else the first), and stays quiet when nothing changed since. */
export default function PieceVoice({ code, choice, speakRef }: { code: string; choice: Record<string, string>; speakRef?: RefObject<(() => void) | null> }) {
  const { t } = useAtelierLanguage();
  const [voices, setVoices] = useState<Voice[]>([]), [playing, setPlaying] = useState<number | null>(null), [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const audio = useRef<HTMLAudioElement | null>(null), chosen = useRef(0), told = useRef(''), query = new URLSearchParams({ design: code, ...choice }).toString();
  useEffect(() => {
    let on = true;
    const device: Voice[] = typeof window !== 'undefined' && 'speechSynthesis' in window ? CUT_VOICES.map((v, n) => ({ label: v.label, kind: 'device', n })) : [];
    fetch('/api/voice?ready=1').then(r => r.json()).then((d: { ready?: boolean; voices?: string[] }) => {
      if (!on) return;
      const house: Voice[] = (d.voices ?? []).map((label, n) => ({ label, kind: 'house', n }));
      setVoices(house.length ? [...house, ...(d.ready ? [{ label: 'The owner', kind: 'owner' as const, n: -1 }] : [])] : d.ready ? [{ label: 'The owner', kind: 'owner', n: -1 }] : device);
    }).catch(() => { if (on) setVoices(device); });
    return () => { on = false; };
  }, []);
  const stop = () => { audio.current?.pause(); audio.current = null; try { speechSynthesis.cancel(); } catch {} setPlaying(null); setState('idle'); };
  useEffect(() => stop, [query]);
  const hear = (i: number, tapped = true) => {
    if (tapped && playing === i) { stop(); return; }
    const v = voices[i]; if (!v) return;
    stop(); setPlaying(i); told.current = query;
    if (tapped) chosen.current = i;
    if (v.kind === 'device') {
      const design = designByCode(code); if (!design) return;
      try {
        const all = speechSynthesis.getVoices().filter(x => /^en/i.test(x.lang)), local = all.filter(x => x.localService), pool = local.length >= 2 ? local : all;
        const u = new SpeechSynthesisUtterance(pieceStory(design, choice));
        if (pool.length) u.voice = pool[v.n % pool.length];
        u.pitch = [1, 1.2, 0.7, 0.95][v.n]; u.rate = [0.95, 1.02, 0.9, 0.85][v.n];
        u.onend = u.onerror = () => setPlaying(null);
        speechSynthesis.speak(u);
      } catch { setPlaying(null); }
      return;
    }
    const a = new Audio(`/api/voice?${query}${v.kind === 'house' ? `&voice=${v.n}` : ''}`); audio.current = a; setState('loading');
    a.onplaying = () => setState('idle'); a.onended = () => { audio.current = null; setPlaying(null); };
    const fail = () => { if (audio.current === a) { audio.current = null; setPlaying(null); setState('error'); } };
    a.onerror = fail; a.play().catch(fail);
  };
  useEffect(() => {
    if (!speakRef) return;
    speakRef.current = () => { if (told.current !== query) hear(Math.min(chosen.current, voices.length - 1), false); };
    return () => { speakRef.current = null; };
  });
  if (!voices.length) return null;
  const kinds = new Set(voices.map(v => v.kind));
  return (
    <div className="mt-3" data-piece-voice data-piece-voices={[...kinds].join(' ')}>
      <p className="text-xs" style={{ color: '#ffffff' }}>{t('Hear it described')}</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {voices.map((v, i) => <button key={v.label + i} type="button" onClick={() => hear(i)} aria-pressed={playing === i} data-piece-voice-button={v.kind}
          className="ames-pill flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[13px]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{playing === i ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />}</svg>
          {playing === i && state === 'loading' ? t('One moment') : t(v.label)}</button>)}
      </div>
      <p className="mt-1 text-xs" style={{ color: '#ffffff' }} role="status">{t(state === 'error' ? 'The voice is resting. Please try again.'
        : kinds.has('house') ? 'Our colleagues’ own voices, recreated by AI with their permission.'
        : kinds.has('owner') ? 'Our owner’s voice, recreated by AI with his permission.' : 'Read by your device’s own voices.')}</p>
    </div>
  );
}
