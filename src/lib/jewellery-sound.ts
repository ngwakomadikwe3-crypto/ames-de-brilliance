// The jewellery's own quiet sounds, made in the browser with Web Audio: no recordings to download.
//   tink     a small struck piece of metal: a choice of metal, a piece set down. Each metal rings at its own pitch.
//   crystal  a stone's light glassy tic: a choice of stone, cut or colour.
//   chain    a necklace's or tennis bracelet's links settling as it is turned.
//   clasp    a clasp or watch case closing or opening.
//   tick     a mechanical watch's escapement, six beats a second, heard while the watch is held or its case is open.
// Nothing plays until the customer has touched the page (browsers allow sound only then), and never when they have
// turned the jewellery sounds off (Profile, or the viewer's menu). Every sound is kept well below speech level.

export type SoundMetal = 'yellow' | 'rose' | 'white' | 'platinum' | 'silver' | 'steel';
export type SoundKind = 'ring' | 'chain' | 'bangle' | 'earrings' | 'watch' | 'other';

const KEY = 'ames_sounds';
const CHANGED = 'ames:sounds-changed';

export function readSoundsOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function saveSoundsOn(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage refused: this visit only */ }
  window.dispatchEvent(new Event(CHANGED));
}
export function subscribeSounds(notify: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === KEY) notify(); };
  window.addEventListener(CHANGED, notify); window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener('storage', onStorage); };
}

/** The metal a model address shows: its ?metal= choice, else the words in its path. */
export function metalOf(src: string): SoundMetal {
  let m = '';
  try { m = new URL(src, 'https://x.invalid').searchParams.get('metal') ?? ''; } catch { /* keep the path */ }
  const s = (m || src).toLowerCase();
  if (/rose/.test(s)) return 'rose';
  if (/platinum|palladium/.test(s)) return 'platinum';
  if (/white/.test(s)) return 'white';
  if (/yellow|gold/.test(s)) return 'yellow';
  if (/steel/.test(s)) return 'steel';
  if (/silver/.test(s)) return 'silver';
  return 'white';
}

/** What kind of piece a model address is, for the sound it makes when handled. */
export function kindOf(src: string): SoundKind {
  const s = src.toLowerCase();
  if (/watch/.test(s)) return 'watch';
  if (/earring|stud|hoop|drop-ear/.test(s)) return 'earrings';
  if (/bangle|cuff/.test(s)) return 'bangle';
  if (/necklace|pendant|chain|fringe|tennis|bracelet|riviere|choker|anklet/.test(s)) return 'chain';
  if (/ring|solitaire|band|trilogy|halo/.test(s)) return 'ring';
  return 'other';
}

// Each metal's ring: the pitch of a small struck piece (Hz) and how long it sings. Denser metals ring higher and longer.
const VOICE: Record<SoundMetal, { f: number; sing: number }> = {
  platinum: { f: 2950, sing: 1.15 }, steel: { f: 3150, sing: 1.0 }, white: { f: 2750, sing: 1.0 },
  silver: { f: 2600, sing: 0.95 }, yellow: { f: 2350, sing: 0.9 }, rose: { f: 2250, sing: 0.88 },
};
// The partials of a small thin metal part (inharmonic, as a struck bar or band is), with their level and length.
const PARTIALS = [[1, 1, 0.32], [2.32, 0.5, 0.17], [4.25, 0.28, 0.09], [6.63, 0.14, 0.05]] as const;

let ctx: AudioContext | null = null, out: GainNode | null = null, noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !readSoundsOn() || document.hidden) return null;
  const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (!ctx && active && !active.hasBeenActive) return null;   // no touch yet: stay silent, as the browser would make us
  try {
    if (!ctx) {
      const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!A) return null;
      ctx = new A();
      out = ctx.createGain(); out.gain.value = 0.55;
      const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -24; soft.ratio.value = 4;
      out.connect(soft).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}

const vary = (x: number, by = 0.03) => x * (1 + (Math.random() * 2 - 1) * by);

function tone(c: AudioContext, at: number, f: number, level: number, length: number) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(out!); o.start(at); o.stop(at + length + 0.02);
}

function click(c: AudioContext, at: number, centre: number, level: number, length: number, q = 2.5) {
  const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = centre; b.Q.value = q;
  g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  s.connect(b).connect(g).connect(out!); s.start(at, Math.random() * 0.9); s.stop(at + length + 0.01);
}

/** A small struck piece of metal. strength 0..1. */
export function tink(metal: SoundMetal = 'white', strength = 1, delay = 0) {
  const c = audio(); if (!c) return;
  const at = c.currentTime + 0.005 + delay, v = VOICE[metal], f = vary(v.f), level = 0.05 * strength;
  for (const [ratio, amp, len] of PARTIALS) tone(c, at, f * ratio, level * amp, len * v.sing);
  click(c, at, 6000, level * 0.5, 0.004, 1.2);
}

/** A stone's light, glassy tic. */
export function crystal(strength = 1) {
  const c = audio(); if (!c) return;
  const at = c.currentTime + 0.005, level = 0.032 * strength;
  tone(c, at, vary(5200), level, 0.07); tone(c, at, vary(8150), level * 0.55, 0.035);
  click(c, at, 7500, level * 0.6, 0.003, 1.5);
}

let lastChain = -1e9;   // page time (ms) of the last chain or jingle: the audio clock stands still until sound starts
/** Links settling: a scatter of tiny clicks, some ringing faintly. strength 0..1 (how fast the piece moved). */
export function chain(metal: SoundMetal = 'white', strength = 0.5) {
  const c = audio(), now = performance.now(); if (!c || now - lastChain < 140) return;
  lastChain = now;
  const n = 4 + Math.round(9 * strength), span = 0.16 + 0.16 * strength, base = VOICE[metal].f;
  for (let i = 0; i < n; i++) {
    const at = c.currentTime + 0.005 + Math.random() * span, level = 0.04 + 0.06 * strength * Math.random();
    click(c, at, vary(4200, 0.35), level, vary(0.012, 0.4), 3);
    if (Math.random() < 0.3) tone(c, at, vary(base * 1.6, 0.12), level * 0.35, 0.03);
  }
}

/** Earrings touching: two or three light rings, a hair apart. */
export function jingle(metal: SoundMetal = 'white', strength = 0.6) {
  const c = audio(), now = performance.now(); if (!c || now - lastChain < 250) return;
  lastChain = now;
  const n = 2 + (Math.random() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) tink(metal, strength * (0.5 + Math.random() * 0.3), i * vary(0.045, 0.4));
}

/** A clasp or a watch case: a firm small click and the metal answering. */
export function clasp(metal: SoundMetal = 'white') {
  const c = audio(); if (!c) return;
  const at = c.currentTime + 0.005;
  click(c, at, 2600, 0.05, 0.006, 4); click(c, at + 0.018, 3800, 0.03, 0.004, 4);
  tink(metal, 0.35, 0.02);
}

/** A watch's escapement: six beats a second while running() says so. Returns a stop function. */
export function ticking(running: () => boolean): () => void {
  let beat = 0;
  const timer = setInterval(() => {
    if (!running()) return;
    const c = audio(); if (!c) return;
    beat++;
    click(c, c.currentTime + 0.003, beat % 2 ? 4300 : 3900, 0.12, 0.004, 6);   // tick, tock
  }, 1000 / 6);
  return () => clearInterval(timer);
}

// Development only: the browser checks reach the sounds and why one stays silent.
if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
  (window as unknown as { __amesSound?: object }).__amesSound = {
    chain, tink, why: () => ({ on: readSoundsOn(), hidden: document.hidden, context: ctx?.state ?? 'none',
      active: (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive }),
  };
}
