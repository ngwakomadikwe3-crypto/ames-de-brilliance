// The three white metals, each in its own tone (owner, 22 Dec 2026: "make it yours jewelry is not changing … rhodium,
// yellow gold and platinum?"). The engine drew rhodium, white gold and platinum within a few per cent of one grey, so a
// choice between them looked like no choice at all. As they are side by side on a jeweller's tray: rhodium the
// brightest and coolest, a mirror; palladium white gold warm, a touch of straw; platinum the deepest grey, softly
// polished. Yellow and rose gold are the engine's own.
import type { Color, Object3D } from 'three';

export type WhiteMetal = 'rhodium' | 'white-gold' | 'platinum';
/** Reflectance (linear RGB), how much softer than the piece's own polish, and how strongly it mirrors the room. */
export const WHITE_TONES: Record<WhiteMetal, { rgb: [number, number, number]; softer: number; env: number }> = {
  rhodium: { rgb: [0.93, 0.955, 1], softer: 0, env: 1.12 },
  'white-gold': { rgb: [0.86, 0.765, 0.615], softer: 0.015, env: 1.04 },
  platinum: { rgb: [0.5, 0.515, 0.54], softer: 0.075, env: 1.0 },
};

const WHITE = /white gold|platinum|silver|rhodium|palladium/i;
/** Which white metal a model address shows, or null when it is yellow, rose or black. */
export function whiteMetalOf(src: string): WhiteMetal | null {
  let m = ''; try { m = new URL(src, 'https://x.invalid').searchParams.get('metal') ?? ''; } catch { /* the path alone */ }
  if (/^(palladium|platinum)$/.test(m)) return 'platinum';
  if (m === 'white-gold') return 'white-gold';
  if (m && m !== 'silver') return null;
  return /wedding-bands/.test(src) ? 'platinum' : 'rhodium';          // the bands are made in platinum unless said otherwise
}

/** Give every white-metal part its tone. Safe to run again: each part's first finish is remembered. */
export function toneWhiteMetals(root: Object3D, src: string) {
  const asked = whiteMetalOf(src); let toned = 0;
  if (!asked) return toned;
  const seen = new Set<unknown>();
  root.traverse(o => {
    const list = (o as unknown as { material?: unknown }).material; if (!list) return;
    for (const one of Array.isArray(list) ? list : [list]) {
      const m = one as { name?: string; color?: Color; metalness?: number; roughness: number; envMapIntensity: number; transmission?: number; userData: Record<string, unknown> };
      if (seen.has(m) || !m.color || (m.metalness ?? 0) < 0.9 || m.transmission || !WHITE.test(m.name ?? '') || /nickel|blued|recess|zirconium/i.test(m.name ?? '')) continue;
      seen.add(m);
      // a model recoloured in the browser carries its metal in the part's name, not in its address
      const which: WhiteMetal = !src.startsWith('blob:') ? asked : /warm white gold/i.test(m.name!) ? 'white-gold' : /palladium/i.test(m.name!) ? 'platinum' : 'rhodium';
      const first = (m.userData.amesFinish ??= { r: m.roughness, e: m.envMapIntensity }) as { r: number; e: number }, t = WHITE_TONES[which];
      m.color.setRGB(...t.rgb); m.roughness = Math.min(0.5, first.r + t.softer); m.envMapIntensity = first.e * t.env; toned++;
    }
  });
  return toned;
}

/** The house's five metals as a Boutique piece's or a gemstone setting's choices: key (as the model takes it) and name. */
export const HOUSE_METALS: Record<string, string> = { silver: 'Silver, rhodium plated', 'white-gold': 'White gold', gold: 'Yellow gold', 'rose-gold': 'Rose gold', palladium: 'Platinum' };
