// A short upright film of the customer's own piece, for TikTok, Reels and WhatsApp Status (24 Dec 2026): it opens on the
// piece as worn, then the live piece turns once on the silk with its name. Made on the phone; nothing is uploaded.
import { STORIES, toneOf, wornPhoto } from './accessory-story';
import { swing, viewOf } from './view-turn';

export const FILM = { w: 1080, h: 1920, worn: 2400, fade: 450, turn: 4300 } as const;
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
export const filmType = () => (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? null : TYPES.find(t => MediaRecorder.isTypeSupported(t)) ?? null);
const FACE = 'Satoshi, "Helvetica Neue", Arial, sans-serif', SERIF = '"Cormorant Garamond", "Times New Roman", Georgia, serif';
const CUT = { gold: ['#5d3c0c', '#ffeec2'], 'rose-gold': ['#5e2c1c', '#ffe2d6'], 'white-gold': ['#3b4048', '#ffffff'] } as const;
const picture = (src: string) => new Promise<HTMLImageElement | null>(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

export interface FilmOf { code: string; name: string; metal?: string; initials: string; hook: string; madeFor: string }
export async function filmPiece(stage: HTMLElement, of: FilmOf, onStep: (part: number) => void): Promise<File | null> {
  const type = filmType(), { w: W, h: H } = FILM; if (!type) return null;
  const view = await viewOf(stage), gl = stage.querySelector('canvas'), photo = wornPhoto(of.code, of.metal), [still] = await Promise.all([photo ? picture(photo) : null, document.fonts?.ready]);
  if (!view || !gl) return null;
  const shell = stage.closest('.ames-app-shell') as HTMLElement | null, white = shell?.dataset.silk === 'white', surface = (shell && getComputedStyle(shell).getPropertyValue('--silk-surface').trim()) || (white ? '#f1f0ee' : '#0b2f26'), ink = white ? '#141414' : '#ffffff';
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.textAlign = 'center';
  const fit = (text: string, size: number, weight = 400) => { let px = size; do { g.font = `${weight} ${px}px ${FACE}`; px -= 2; } while (g.measureText(text).width > W - 140 && px > 24); };
  const mark = (y: number, colour: string) => { g.fillStyle = colour; g.font = `500 50px ${FACE}`; const l = 'AMES'.split(''), gap = 32, ws = l.map(x => g.measureText(x).width); let x = W / 2 - (ws.reduce((a, b) => a + b, 0) + gap * 3) / 2; g.textAlign = 'left'; l.forEach((k, i) => { g.fillText(k, x, y); x += ws[i] + gap; }); g.textAlign = 'center'; };
  const worn = (t: number) => {
    if (!still) return; const k = Math.max(W / still.width, H / still.height) * (1.02 + 0.07 * t), w = still.width * k, h = still.height * k, x = (W - w) / 2, y = (H - h) / 2; g.drawImage(still, x, y, w, h);
    const face = STORIES[of.code]?.face;
    if (face && of.initials) { const leather = of.code === 'A1', [dark, light] = leather ? ['#3a1c0e', 'rgba(255,220,190,.5)'] : CUT[toneOf(of.metal)], px = face.size * w * (of.initials.length > 2 ? 0.8 : 1); g.save(); g.translate(x + face.x * w, y + face.y * h); if (face.lie) g.transform(...face.lie, 0, 0); else g.rotate((face.turn ?? 0) * Math.PI / 180); g.textBaseline = 'middle'; g.font = leather ? `900 ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif` : `600 ${px}px ${SERIF}`; g.globalAlpha *= 0.55; g.fillStyle = light; g.fillText(of.initials, 0, px * 0.045); g.globalAlpha /= 0.55; g.fillStyle = dark; g.fillText(of.initials, 0, 0); g.restore(); }
    const shade = g.createLinearGradient(0, H * 0.6, 0, H); shade.addColorStop(0, 'rgba(2,14,11,0)'); shade.addColorStop(1, 'rgba(2,14,11,.86)'); g.fillStyle = shade; g.fillRect(0, H * 0.6, W, H * 0.4);
    const top = g.createLinearGradient(0, 0, 0, 380); top.addColorStop(0, 'rgba(2,14,11,.6)'); top.addColorStop(1, 'rgba(2,14,11,0)'); g.fillStyle = top; g.fillRect(0, 0, W, 380);
    mark(210, '#ffffff'); g.fillStyle = '#ffffff'; fit(of.hook, 64, 500); g.fillText(of.hook, W / 2, H - 300);   // clear of the piece, and above where TikTok lays its buttons
  };
  const live = () => {
    g.fillStyle = surface; g.fillRect(0, 0, W, H); const glow = g.createRadialGradient(W / 2, H * 0.44, 60, W / 2, H * 0.44, H * 0.55); glow.addColorStop(0, white ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.17)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const k = Math.min((W * 1.06) / gl.width, 1240 / gl.height), w = gl.width * k, h = gl.height * k; g.drawImage(gl, (W - w) / 2, H * 0.44 - h / 2, w, h);
    mark(210, ink); g.fillStyle = ink; if (of.madeFor) { fit(of.madeFor, 40); g.fillText(of.madeFor, W / 2, H - 480); } fit(of.name, 68, 500); g.fillText(of.name, W / 2, H - 400); g.font = `500 34px ${FACE}`; g.fillText('houseofames.com', W / 2, H - 330);
  };
  const first = still ? FILM.worn : 0, total = first + FILM.turn, bits: Blob[] = [];
  live(); worn(0);
  const stream = c.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12_000_000 }); rec.ondataavailable = e => { if (e.data.size) bits.push(e.data); };
  const stopped = new Promise<void>(done => { rec.onstop = () => done(); });
  rec.start(500); let turned: Promise<void> | null = null;
  await new Promise<void>(done => { const t0 = performance.now(); const draw = (now: number) => {
    const at = Math.max(0, now - t0); if (!turned && at > first - FILM.fade) turned = swing(view, Math.PI * 2, FILM.turn + FILM.fade - 250);
    if (at > first - FILM.fade || !still) { live(); if (still && at < first) { g.globalAlpha = 1 - ease((at - first + FILM.fade) / FILM.fade); worn(at / first); g.globalAlpha = 1; } } else worn(at / first);
    onStep(Math.min(1, at / total)); if (at < total) requestAnimationFrame(draw); else done(); }; requestAnimationFrame(draw); });
  rec.stop(); await stopped; stream.getTracks().forEach(t => t.stop());
  const kind = type.split(';')[0]; return new File(bits, `ames-${of.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${kind === 'video/mp4' ? 'mp4' : 'webm'}`, { type: kind });
}
