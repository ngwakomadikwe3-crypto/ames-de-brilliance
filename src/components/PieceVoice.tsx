'use client';
import { useEffect, useRef, useState } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';

/** "Hear it described": the piece, as it is customised now, in the owner's voice. Shows nothing until his voice is
 *  connected (/api/voice). A new choice stops the old description, so the voice never speaks of another piece. */
export default function PieceVoice({ code, choice }: { code: string; choice: Record<string, string> }) {
  const { t } = useAtelierLanguage();
  const [ready, setReady] = useState(false), [state, setState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const audio = useRef<HTMLAudioElement | null>(null), url = `/api/voice?${new URLSearchParams({ design: code, ...choice })}`;
  useEffect(() => { let on = true; fetch('/api/voice?ready=1').then(r => r.json()).then(d => { if (on) setReady(!!d.ready); }).catch(() => {}); return () => { on = false; }; }, []);
  useEffect(() => () => { audio.current?.pause(); audio.current = null; setState('idle'); }, [url]);
  if (!ready) return null;
  const toggle = () => {
    if (audio.current) { audio.current.pause(); audio.current = null; setState('idle'); return; }
    const a = new Audio(url); audio.current = a; setState('loading');
    a.onplaying = () => setState('playing'); a.onended = () => { audio.current = null; setState('idle'); };
    const fail = () => { if (audio.current === a) { audio.current = null; setState('error'); } };
    a.onerror = fail; a.play().catch(fail);
  };
  return (
    <div className="mt-3" data-piece-voice>
      <button type="button" onClick={toggle} aria-pressed={state === 'playing'} className="ames-pill min-h-11 rounded-full px-5 text-[13px]">
        {t(state === 'playing' ? 'Stop' : state === 'loading' ? 'One moment' : 'Hear it described')}
      </button>
      <p className="mt-1 text-xs" style={{ color: '#ffffff' }} role="status">{t(state === 'error' ? 'The voice is resting. Please try again.' : 'Our owner’s voice, recreated by AI with his permission.')}</p>
    </div>
  );
}
