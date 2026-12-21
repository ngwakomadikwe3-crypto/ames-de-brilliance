// A choice as it reads on its own, in the short line under a piece's name, on a chat card and in a wishlist:
// "Emerald cut" (not "Emerald", which reads as the stone), "Four claws", "Five stones", "Sapphire centre", "Size N".
// A colourless (Diamond) stone colour is left out where the line already says which white stones they are
// (Moissanite or Natural diamond), so it never reads "Moissanite · Diamond".

const COUNT = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)$/i;
const WHITE_STONES = /^(Moissanite|Natural diamond)$/;

/** label and value are as a design option has them; whiteStones: the line also names Moissanite or Natural diamond. */
export function choiceWords(label: string, value: string, whiteStones = false): string | null {
  const v = value.trim();
  if (!v || /^(None|Not sure yet)$/i.test(v)) return null;
  const l = label.trim();
  if (!l) return v;
  if (/^Ring size/i.test(l)) return /^[A-Z](\+\d)?$/.test(v) ? `Size ${v}` : v;
  if (/^(Centre stone|Side stone colour|Stone colour|Stones?)$/i.test(l) && !WHITE_STONES.test(v)) {
    if (v === 'Diamond' && whiteStones) return null;
    return /^Centre/i.test(l) ? `${v} centre` : /^Side/i.test(l) ? `${v} side stones` : /^Stone$/i.test(l) ? `${v} stone` : `${v} stones`;
  }
  if (/cut$/i.test(l) && !/cut\b/i.test(v)) return `${v} cut`;
  if (/^Face$/i.test(l)) return `${v} face`;
  if (COUNT.test(v)) return `${v} ${l.replace(/^Number of /i, '').toLowerCase()}`;
  return v;
}

/** A "Label: value · Label: value" configuration, as one short line. */
export function configurationWords(parts: [label: string, value: string][], max = 99): string[] {
  const white = parts.some(([, v]) => WHITE_STONES.test(v.trim()));
  // a plain piece (the Wedding Band with no stones) does not say which stones or what colour
  const plain = parts.some(([l, v]) => /^Number of stones$/i.test(l.trim()) && /^None$/i.test(v.trim()));
  const kept = plain ? parts.filter(([l, v]) => !WHITE_STONES.test(v.trim()) && !/^(Centre stone|Side stone colour|Stone colour)$/i.test(l.trim())) : parts;
  return [...new Set(kept.map(([l, v]) => choiceWords(l, v, white)).filter((x): x is string => !!x))].slice(0, max);
}
