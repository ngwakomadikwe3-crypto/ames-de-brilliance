// Any ring, in words (Dec 2026): "a marquise ruby on a knife-edge band with six claws, rose gold, size N". Beyond the
// ten house rings, the chat writes the ring as an order spec for the house's order kit (scripts/blender/order:
// Blender + JewelCraft, built to casting rules), which makes the ring itself: the casting STL, the 3D model and the
// order sheet (order_build.py). The chat shows the closest house ring live in 3D meanwhile, and says plainly what the
// bench builds beyond it. Every value is one the kit accepts; nothing is promised that it cannot make.
import { customiseFromChat, type ChatCustomisation } from './chat-customise';

/** The order kit's spec (scripts/blender/order/ames_order/pieces.py DEFAULTS). */
export interface KitSpec {
  piece: 'solitaire' | 'bezel' | 'three_stone' | 'toi_et_moi' | 'hidden_halo' | 'split_solitaire' | 'halo' | 'pave_band' | 'band' | 'signet';
  size: string;                                   // UK letter
  metal: string;                                  // the kit's metal names (rules.py)
  stone: { cut: string; stone: string; size: number; width?: number };   // mm: diameter, or length and width
  prongs: { count: number; tip: 'claw' | 'round' };
  shank: { style: 'comfort' | 'd' | 'flat' | 'knife'; width: [number, number]; thickness: [number, number] };
  halo?: { melee: number };
  pave?: { melee: number; arc_deg: number };
}
export interface BespokeRing {
  spec: KitSpec;
  words: string[];          // the ring in the customer's terms, for the card, the wishlist and the house
  beyond: string[];         // what the closest house ring in 3D cannot show: the bench builds it
  notes: string[];          // what the kit sets from a stand-in (a stone it has no model for), said plainly
  closest: ChatCustomisation;
}

const norm = (s: string) => ' ' + s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.']+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const PIECES: [RegExp, KitSpec['piece'], string, string][] = [   // pattern, kit piece, house design, words
  [/ hidden halo /, 'hidden_halo', 'R9', 'hidden halo'], [/ halo /, 'halo', 'R2', 'halo'],
  [/ (three stone|3 stone|trilogy|trinity) /, 'three_stone', 'R7', 'three stones'], [/ (toi et moi|two stone|2 stone|you and me) /, 'toi_et_moi', 'R8', 'toi et moi'],
  [/ bezel /, 'bezel', 'R6', 'bezel set'], [/ split (shank|band) /, 'split_solitaire', 'R10', 'split shank'],
  [/ (eternity|pave band|diamond band) /, 'pave_band', 'R3', 'pavé band'], [/ (wedding band|plain band|wedding ring) /, 'band', 'R4', 'plain band'],
  [/ signet /, 'signet', 'R5', 'signet'], [/ (solitaire|engagement ring|ring) /, 'solitaire', 'R1', 'solitaire'],
];
const CUTS: [RegExp, string, number][] = [   // pattern, kit cut, length:width
  [/ marquise /, 'MARQUISE', 2.0], [/ pear /, 'PEAR', 1.6], [/ oval /, 'OVAL', 1.4], [/ cushion /, 'CUSHION', 1.1], [/ princess /, 'PRINCESS', 1],
  [/ emerald (cut|shape|shaped) /, 'EMERALD', 1.4], [/ asscher /, 'ASSCHER', 1], [/ radiant /, 'RADIANT', 1.3], [/ heart /, 'HEART', 1],
  [/ (trillion|trilliant|triangle) /, 'TRILLION', 1], [/ baguette /, 'BAGUETTE', 2.5], [/ octagon /, 'OCTAGON', 1], [/ square /, 'SQUARE', 1], [/ round|brilliant /, 'ROUND', 1],
];
// the kit's stones (JewelCraft), and what a customer calls them; any other stone is set by the bench from the closest
const STONES: [RegExp, string, string][] = [
  [/ moissanite /, 'DIAMOND', 'moissanite'], [/ (lab|lab grown|lab created) diamond /, 'DIAMOND', 'lab-grown diamond'], [/ diamond /, 'DIAMOND', 'diamond'],
  [/ ruby /, 'RUBY', 'ruby'], [/ sapphire /, 'SAPPHIRE', 'sapphire'], [/ emerald(?! (cut|shape|shaped))/, 'EMERALD', 'emerald'], [/ tanzanite /, 'TANZANITE', 'tanzanite'],
  [/ morganite /, 'MORGANITE', 'morganite'], [/ aquamarine /, 'AQUAMARINE', 'aquamarine'], [/ amethyst /, 'AMETHYST', 'amethyst'], [/ citrine /, 'CITRINE', 'citrine'],
  [/ garnet /, 'GARNET', 'garnet'], [/ peridot /, 'PERIDOT', 'peridot'], [/ spinel /, 'SPINEL', 'spinel'], [/ topaz /, 'TOPAZ', 'topaz'],
  [/ tourmaline /, 'TOURMALINE', 'tourmaline'], [/ zircon /, 'ZIRCON', 'zircon'], [/ alexandrite /, 'ALEXANDRITE', 'alexandrite'], [/ (rose )?quartz /, 'QUARTZ', 'quartz'],
];
const OTHER_STONES = ['opal', 'onyx', 'pearl', 'moonstone', 'turquoise', 'jade', 'lapis', 'malachite', 'tigers eye', 'labradorite', 'coral'];
const METALS: [RegExp, string, string][] = [
  [/ platinum /, 'Platinum 950', 'platinum'], [/ palladium /, 'Palladium 950', 'palladium'],
  [/ (9 ?k|9 ?ct|9 carat) (yellow )?gold /, 'Yellow Gold 9K', '9k yellow gold'], [/ (14 ?k|14 ?ct) (yellow )?gold /, 'Yellow Gold 14K', '14k yellow gold'],
  [/ (14 ?k |14 ?ct )?white gold /, 'White Gold 18K Pd', '18k white gold'], [/ (14 ?k |14 ?ct )?(rose|pink|red) gold /, 'Rose Gold 18K', '18k rose gold'],
  [/ (yellow )?gold /, 'Yellow Gold 18K', '18k yellow gold'], [/ (sterling )?silver /, 'Silver Sterling', 'sterling silver'],
];
const US_TO_UK: Record<string, string> = { '4': 'H', '4.5': 'I', '5': 'J', '5.5': 'K', '6': 'L', '6.5': 'M', '7': 'N', '7.5': 'O', '8': 'P', '8.5': 'Q', '9': 'R', '9.5': 'S', '10': 'T', '10.5': 'U', '11': 'V', '11.5': 'W', '12': 'X' };
const round1 = (n: number) => Math.round(n * 10) / 10;
/** A round brilliant's diameter for its weight (6.5 mm ≈ 1 ct), and a fancy cut's length and width of the same spread. */
const mmFor = (ct: number, ratio: number) => { const d = 6.5 * Math.cbrt(ct); return ratio === 1 ? { size: round1(d) } : { size: round1(d * Math.sqrt(ratio)), width: round1(d / Math.sqrt(ratio)) }; };

/** Read a ring described in words as a bespoke order: null when the message is not about a ring. `previous` lets a
 *  follow-up ("make the band thinner", "six claws instead") change the ring being designed. */
export function bespokeRingFromChat(message: string, earlier?: BespokeRing | null): BespokeRing | null {
  const t = norm(message);
  const ringWords = / (ring|band|solitaire|halo|trilogy|signet|eternity|toi et moi|engagement|claws?|prongs?|shank) /.test(t);
  // a follow-up changes the ring being designed ("make the band thinner", "and six claws"); a new description starts afresh
  const followUp = !!earlier && (/^ (make|change|and|with|now|instead|also|but|then|can you make|could you make|let s|lets|try|use|give it|put) /.test(t) || !/ (ring|solitaire|halo|trilogy|signet|eternity|toi et moi|engagement) /.test(t));
  const previous = followUp ? earlier : null;
  if (!ringWords && !previous) return null;
  if (!ringWords && previous && !/ (make|change|instead|with|in|and|thinner|wider|thicker|bigger|smaller|claws?|prongs?|cut|carat|ct|gold|platinum|silver) /.test(t)) return null;
  const base: KitSpec = previous ? structuredClone(previous.spec) : { piece: 'solitaire', size: 'N', metal: 'Yellow Gold 18K', stone: { cut: 'ROUND', stone: 'DIAMOND', size: 6.5 },
    prongs: { count: 4, tip: 'claw' }, shank: { style: 'comfort', width: [2.0, 2.4], thickness: [1.5, 1.8] } };
  const said = new Set<string>(previous ? previous.words.map(w => w.slice(0, w.indexOf(': '))) : []);
  const notes: string[] = previous ? [...previous.notes] : [];
  let words = previous ? [...previous.words] : [];
  const set = (key: string, word: string) => { words = words.filter(w => !w.startsWith(key + ':')); words.push(`${key}: ${word}`); said.add(key); };

  const piece = PIECES.find(([re]) => re.test(t));
  if (piece && (piece[1] !== 'solitaire' || !previous || / solitaire /.test(t))) { base.piece = piece[1]; set('Style', `${piece[3]} ring`); }
  const cut = CUTS.find(([re]) => re.test(t));
  const stone = STONES.find(([re]) => re.test(t)), other = OTHER_STONES.find(s => t.includes(' ' + s));
  const carat = / (\d(?:\.\d{1,2})?) ?(?:ct|carats?|cts) /.exec(t)?.[1] ?? (/ half a carat /.test(t) ? '0.5' : / (a|one) carat /.test(t) ? '1' : undefined);
  const mm = / (\d{1,2}(?:\.\d)?) ?mm (stone|centre|center|diamond|gem|ruby|sapphire|emerald)/.exec(t)?.[1];
  if (cut || carat || mm) {
    const ratio = cut?.[2] ?? (CUTS.find(([, c]) => c === base.stone.cut)?.[2] ?? 1);
    if (cut) base.stone.cut = cut[1];
    const ct = carat ? Number(carat) : undefined;
    if (mm) { base.stone.size = Number(mm); delete base.stone.width; if (ratio !== 1) base.stone.width = round1(Number(mm) / ratio); }
    else { const was = Math.pow((base.stone.width ? Math.sqrt(base.stone.size * base.stone.width) : base.stone.size) / 6.5, 3); const s = mmFor(ct ?? was, ratio); base.stone.size = s.size; if (s.width) base.stone.width = s.width; else delete base.stone.width; }
    set('Centre', `${(cut?.[1] ?? base.stone.cut).toLowerCase()} cut${ct ? `, about ${ct} ct` : ''} (${base.stone.width ? `${base.stone.size} × ${base.stone.width}` : base.stone.size} mm)`);
  }
  if (stone) { base.stone.stone = stone[1]; set('Stone', stone[2]); if (stone[2] === 'moissanite' || stone[2] === 'lab-grown diamond') notes.push(`${stone[2]}: modelled as a diamond, set as ${stone[2]}`); }
  else if (other) { set('Stone', other); notes.push(`${other}: the bench sources and sets it; the model shows a stone of the same size`); }
  const claws = / (four|4|six|6|eight|8) (claws?|prongs?) /.exec(t)?.[1];
  if (claws) { base.prongs.count = { four: 4, '4': 4, six: 6, '6': 6, eight: 8, '8': 8 }[claws] ?? 4; set('Claws', `${base.prongs.count} claws`); }
  if (/ (round|ball|bead) (claws?|prongs?|tips?) /.test(t)) { base.prongs.tip = 'round'; set('Claw tips', 'round claw tips'); }
  else if (/ (claw|pointed|eagle) (tips?|claws?) /.test(t)) { base.prongs.tip = 'claw'; set('Claw tips', 'pointed claw tips'); }
  const style = / knife ?edge /.test(t) ? 'knife' : / flat (band|shank) /.test(t) ? 'flat' : / (d shape|d shaped|half round) /.test(t) ? 'd' : / (comfort|court) /.test(t) ? 'comfort' : null;
  if (style) { base.shank.style = style; set('Band', { knife: 'knife-edge band', flat: 'flat band', d: 'D-shaped band', comfort: 'comfort-fit band' }[style]); }
  const width = / (\d(?:\.\d)?) ?mm (band|shank|wide)/.exec(t)?.[1] ?? / (band|shank) of (\d(?:\.\d)?) ?mm /.exec(t)?.[2];
  const thin = / (thin|thinner|dainty|delicate|slim|skinny) /.test(t), wide = / (wide|wider|chunky|bold|thick|thicker|heavy) /.test(t);
  if (width || thin || wide) {
    const w = width ? Math.min(6, Math.max(1.5, Number(width))) : thin ? Math.max(1.6, base.shank.width[0] - 0.4) : Math.min(6, base.shank.width[1] + 0.8);
    base.shank.width = [round1(w), round1(w * 1.15)]; set('Band width', `${base.shank.width[0]} mm wide band`);
  }
  const pave = / (pave|diamonds?|stones?) (on|down|along|around|on the) (the )?(band|shank|shoulders) | (pave|diamond) (band|shoulders) /.test(t) && base.piece !== 'pave_band';
  if (pave) { base.pave = { melee: 1.3, arc_deg: / (all the way|full|eternity|360) /.test(t) ? 360 : 120 }; set('Band stones', base.pave.arc_deg === 360 ? 'all the way round' : 'pavé shoulders'); }
  if (base.piece === 'halo' || base.piece === 'hidden_halo') base.halo = base.halo ?? { melee: 1.3 };
  const metal = METALS.find(([re]) => re.test(t));
  if (metal) { base.metal = metal[1]; set('Metal', metal[2]); }
  const letter = / (?:size|uk) ([h-z]) /.exec(t)?.[1]?.toUpperCase(), us = / (?:size|us) (\d{1,2}(?:\.5)?) /.exec(t)?.[1];
  const size = letter ?? (us ? US_TO_UK[us] : undefined);
  if (size) { base.size = size; set('Size', `size UK ${size}`); }
  if (!said.size) return null;

  // the closest house ring, live in 3D, with the choices it has
  const design = PIECES.find(([, p]) => p === base.piece)?.[2] ?? 'R1';
  const closest = customiseFromChat(`${message} ${({ R1: 'solitaire ring', R2: 'halo ring', R3: 'pave band', R4: 'wedding band', R5: 'signet ring', R6: 'bezel ring', R7: 'trilogy', R8: 'toi et moi', R9: 'hidden halo', R10: 'split band' } as Record<string, string>)[design]}`, previous?.closest)
    ?? customiseFromChat(({ R1: 'solitaire ring' } as Record<string, string>)[design] ?? 'solitaire ring');
  if (!closest) return null;
  // what that house ring cannot show: the bench builds it
  const beyond: string[] = [];
  const cutChoice = closest.choice.cut, kitCut = base.stone.cut.toLowerCase();
  if (cutChoice && kitCut !== cutChoice.toLowerCase()) beyond.push(`the ${kitCut} cut`);
  const stoneWord = words.find(w => w.startsWith('Stone:'))?.slice(7);
  if (stoneWord && !Object.values(closest.choice).some(v => v.toLowerCase() === stoneWord)) beyond.push(`the ${stoneWord}`);
  if (base.prongs.count !== 4) beyond.push(`${base.prongs.count} claws`);
  if (base.prongs.tip === 'round') beyond.push('round claw tips');
  if (base.shank.style !== 'comfort') beyond.push(`the ${({ knife: 'knife-edge', flat: 'flat', d: 'D-shaped' } as Record<string, string>)[base.shank.style]} band`);
  if (said.has('Band width')) beyond.push(`a ${base.shank.width[0]} mm band`);
  if (base.pave && !['R1', 'R2', 'R6', 'R7', 'R8', 'R9'].includes(closest.code)) beyond.push('the stones along the band');
  if (base.pave?.arc_deg === 360) beyond.push('stones all the way round');
  const ctWord = /about ([\d.]+) ct/.exec(words.find(w => w.startsWith('Centre:')) ?? '')?.[1];
  if (ctWord && !Object.values(closest.choice).some(v => v.startsWith(ctWord + ' ct'))) beyond.push(`a ${ctWord} ct centre`);
  if (/9K|14K|Palladium/.test(base.metal)) beyond.push(words.find(w => w.startsWith('Metal:'))?.slice(7) ?? base.metal);
  return { spec: base, words, beyond: [...new Set(beyond)], notes: [...new Set(notes)], closest };
}

/** The bespoke ring in one line, for the wishlist, SAME and the house. */
export const bespokeLine = (b: Pick<BespokeRing, 'words'>) => 'Bespoke ring: ' + b.words.map(w => w.slice(w.indexOf(': ') + 2)).join(', ');
