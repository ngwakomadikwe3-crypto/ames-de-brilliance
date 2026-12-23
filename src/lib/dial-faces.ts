// The faces a house watch can have (drawn by watch-dial.ts).
export type DialFace = 'numbers' | 'roman' | 'markers' | 'digital';
export const DIAL_FACES: Record<DialFace, string> = { numbers: 'Numbers', roman: 'Roman numerals', markers: 'Markers', digital: 'Digital' };
export const isDialFace = (v: unknown): v is DialFace => typeof v === 'string' && Object.hasOwn(DIAL_FACES, v);
/** The face a model address asks for (?dial=roman), or null for the dial as it was designed. */
export function dialFaceOf(src: string): DialFace | null {
  try { const v = new URL(src, 'https://x.invalid').searchParams.get('dial'); return isDialFace(v) ? v : null; } catch { return null; }
}
