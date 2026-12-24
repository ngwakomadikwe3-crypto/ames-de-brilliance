// Customising through the chat (Dec 2026): a customer can describe the piece they want to SAME in their own words,
// "a halo ring in rose gold with an oval ruby, size 7", "make it platinum", "tennis bracelet with sapphires, 18 cm",
// and the app turns it into one of the house designs with those choices, ready to see in 3D and to save. Every choice
// is checked against the design's own options, so nothing is invented. A follow-up ("make it platinum", "and a pear
// cut") changes the piece the customer is already designing. Dependency-light (the tests import it directly).
import { CUSTOM_DESIGNS, designConfiguration, genders, type CustomDesign, type Gender, type DesignOption } from './custom-designs';

export interface ChatCustomisation {
  code: string;                      // the design's code
  name: string;
  category: CustomDesign['category'];
  choice: Record<string, string>;    // every option of the design, the customer's words applied
  changed: string[];                 // option labels the customer's message set, in the design's order
  configuration: string;             // the configuration line the house quotes from
}

const norm = (s: string) => ' ' + s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").replace(/[^a-z0-9.'&]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const has = (text: string, phrase: string) => text.includes(' ' + phrase + ' ');

// what customers call each design, longest first when matched (so "hidden halo" is not "halo", "gentleman's signet" not "signet")
const ALIASES: Record<string, string[]> = {
  W1: ['classic pave watch', 'classic pave', 'round watch', 'iced watch', 'diamond watch'], W2: ['square boutique', 'square watch'],
  B1: ['tennis line', 'tennis bracelet', 'diamond bracelet', 'line bracelet'], B2: ['pave bangle'],
  N1: ['riviere drop', 'riviere', 'pear drop necklace', 'diamond necklace'], N2: ['solitaire pendant', 'pendant', 'solitaire necklace'],
  E1: ['cascade drop', 'cascade', 'drop earrings', 'chandelier earrings'], E2: ['convertible stud', 'convertible earrings', 'convertible'],
  E3: ['solitaire stud', 'solitaire studs', 'stud earrings', 'studs', 'diamond studs'],
  R1: ['the solitaire', 'solitaire ring', 'solitaire', 'engagement ring'], R2: ['halo ring', 'halo'], R3: ['pave band', 'eternity ring', 'eternity band'],
  R4: ['wedding band', 'wedding ring', 'plain band'], R5: ['signet ring', 'signet'], R6: ['bezel ring', 'bezel'],
  R7: ['trilogy', 'three stone', 'three stone ring', 'trinity ring'], R8: ['toi et moi', 'two stone', 'two stone ring', 'you and me ring'],
  R9: ['hidden halo'], R10: ['split band', 'split shank'], A1: ['watch roll', 'watch case', 'leather roll'],
  R11: ['horizon ring', 'the horizon', 'east west', 'east west ring', 'sideways emerald', 'five stone', 'five stone ring'], R12: ['night sky', 'star ring', 'dome ring', 'bombe ring', 'chunky ring', 'bold ring'],
  R13: ['the cluster', 'cluster ring', 'cluster'], N3: ['horizon necklace', 'collar necklace', 'gemstone necklace', 'statement necklace', 'emerald necklace'],
  B3: ['river cuff', 'diamond cuff', 'cuff bracelet', 'gold cuff', 'cuff'], E4: ['graduated hoops', 'diamond hoops', 'hoops', 'hoop earrings', 'huggies'], E5: ['long drop', 'long drop earrings', 'long earrings'],
  W3: ['oval watch', 'the oval'], W4: ['emerald cushion', 'cushion watch', 'emerald cut watch', 'sapphire watch'], W5: ['the deco', 'deco watch', 'art deco watch', 'rectangle watch', 'rectangular watch'], W6: ['the snow', 'snow watch', 'pave watch', 'full diamond watch'],
  B4: ['collar line', 'bezel bracelet', 'bezel tennis bracelet'], B5: ['toi et moi bangle', 'open bangle'], B6: ['horizon bangle', 'emerald bangle', 'diamond bangle'], B7: ['oval stations', 'chain bracelet', 'station bracelet'],
  N4: ['golden riviere', 'bezel necklace', 'tennis necklace'], N5: ['the lariat', 'lariat', 'lariat necklace', 'y necklace'], N6: ['cluster pendant', 'cluster necklace'], N7: ['the stations', 'station necklace'],
  A2: ['starburst brooch', 'brooch', 'star brooch', 'lapel pin'], A3: ['tie bar', 'tie clip', 'tie pin'], A4: ['hair pin', 'hairpin', 'hair clip'], A5: ['night sky charm', 'bag charm', 'key ring', 'keyring', 'key charm'],
  K1: ['little star studs'], K2: ['first bangle', 'baby bangle'], K3: ['little heart', 'heart necklace', 'heart pendant'], K4: ['growing ring'],
  K5: ['first signet'], K6: ['explorer bangle'], K7: ['little shield', 'shield pendant'], K8: ['little dome studs', 'dome studs'],
  S1: ['comfort band'], S2: ['easy cuff'], S3: ['lever back drop', 'lever back earrings', 'leverback'], S4: ['family ring', "mother's ring", 'mothers ring'],
  S5: ["gentleman's signet", 'gentlemans signet', 'mens signet', "men's signet"], S6: ["gentleman's cuff", 'gentlemans cuff', 'mens cuff', "men's cuff"], S7: ['medallion'], S8: ['cufflinks', 'cuff links'], A6: ['monogram cufflinks', 'initial cufflinks for a man', 'octagon cufflinks'], S9: ['family pendant'],
  K9: ['daisy bangle', 'flower bangle'], K10: ['daisy studs', 'daisy earrings', 'flower studs'], K11: ['butterfly', 'butterfly necklace', 'butterfly pendant'], K12: ['flower ring', 'daisy ring'],
  K13: ['star bangle'], K14: ['lightning bolt', 'bolt necklace', 'lightning necklace'], K15: ['star studs', 'star earrings'], K16: ['hexagon ring'], K17: ['first watch', 'kids watch', 'childrens watch', "children's watch"],
  S10: ['marula drops', 'marula earrings'], S11: ['family tree', 'family tree necklace', 'tree of life'], S12: ['marula brooch', 'marula blossom brooch', 'flower brooch'], S13: ['jubilee ring', 'anniversary ring'],
  S14: ['the cross', 'cross necklace', 'cross pendant'], S15: ['crest pin', 'crest lapel pin'], S16: ['milestone band', 'retirement ring'], S17: ['initial cufflinks', 'monogram cufflinks'], S18: ['easy read watch', 'easy-read watch', 'large number watch'],
};
// a kind of jewellery named without a design: the house's first design of that kind (for a child or an older wearer when the message says so)
const KINDS: [RegExp, CustomDesign['category']][] = [[/ rings? /, 'ring'], [/ earrings? | studs? /, 'earrings'], [/ necklaces? | pendants? | chains? /, 'necklace'],
  [/ bracelets? | bangles? /, 'bracelet'], [/ watch(es)? /, 'watch'], [/ cufflinks? /, 'cufflinks']];
const WEARER: [RegExp, 'girls' | 'boys' | 'women' | 'men'][] = [[/ (daughter|girl|niece|granddaughter|little girl)(?:'s|s)? /, 'girls'], [/ (son|boy|nephew|grandson|little boy)(?:'s|s)? /, 'boys'],
  [/ (grandmother|grandma|granny|nkuku|mme mogolo)(?:'s|s)? /, 'women'], [/ (grandfather|grandpa|rremogolo)(?:'s|s)? /, 'men']];

const GROWN: [RegExp, Gender][] = [[/ (husband|boyfriend|fianc[eé]|father|dad|brother|uncle|man|men|mens|him|gentleman|groom)(?:'s|s)? /, 'men'],
  [/ (wife|girlfriend|fianc[eé]e|mother|mum|mom|sister|aunt|woman|women|womens|her|lady|ladies|bride)(?:'s|s)? /, 'women']];

const METALS: [RegExp, string][] = [[/ platinum /, 'Platinum'], [/ white gold /, '18k white gold'], [/ (rose|pink|red) gold /, '18k rose gold'],
  [/ (yellow )?gold /, '18k yellow gold'], [/ (sterling )?silver /, '925 silver, rhodium plated']];
const CUTS = ['round', 'oval', 'cushion', 'princess', 'emerald', 'pear', 'marquise', 'asscher', 'radiant', 'heart'];
const US_TO_UK: Record<string, string> = { '4': 'H', '4.5': 'I', '5': 'J', '5.5': 'K', '6': 'L', '6.5': 'M', '7': 'N', '7.5': 'O', '8': 'P', '8.5': 'Q', '9': 'R', '9.5': 'S', '10': 'T', '10.5': 'U', '11': 'V', '11.5': 'W', '12': 'X' };
const FOLLOW_UP = / (make|change|switch|swap|turn|instead|rather|with|in|and|also|try|now|then|it|that|this) /;

function findDesign(text: string): CustomDesign | null {
  const named = Object.entries(ALIASES).flatMap(([code, names]) => names.map(n => ({ code, n: norm(n).trim() }))).sort((a, b) => b.n.length - a.n.length)
    .find(({ n }) => has(text, n) || has(text, n + 's'));
  const wearer = WEARER.find(([re]) => re.test(text))?.[1];
  if (named) {
    const design = CUSTOM_DESIGNS.find(d => d.code === named.code) ?? null;
    // "a signet ring for my son": the boys' signet, when the wearer has their own version of that piece
    const words = named.n.split(' ').filter(w => w.length > 3 && !['ring', 'rings', 'the'].includes(w));
    const theirs = wearer && design && !design.audience && CUSTOM_DESIGNS.find(d => d.wearer === wearer && d.category === design.category && words.some(w => norm(d.name).includes(' ' + w)));
    return theirs || design;
  }
  const kind = KINDS.find(([re]) => re.test(text))?.[1];
  if (!kind) return null;
  // a grown man or woman: the general design usually made for them ("a watch for my husband", "a ring for her")
  const adult = wearer ? null : GROWN.find(([re]) => re.test(text))?.[1];
  if (adult) { const general = CUSTOM_DESIGNS.filter(d => d.category === kind && !d.audience && genders(d).includes(adult)); const d = general.find(x => genders(x).length === 1) ?? general[0]; if (d) return d; }
  return (wearer && CUSTOM_DESIGNS.find(d => d.category === kind && d.wearer === wearer)) || CUSTOM_DESIGNS.find(d => d.category === kind && !d.audience) || null;
}

/** The stones the message names, each with where it sits in the text, and whether it is the cut word ("emerald cut", "oval ruby"). */
function stonesIn(text: string, stones: string[]): { stone: string; at: number }[] {
  const found: { stone: string; at: number }[] = [];
  for (const stone of [...stones].sort((a, b) => b.length - a.length)) {
    const n = norm(stone).trim();
    for (const m of text.matchAll(new RegExp(` ${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s? `, 'g'))) {
      const at = m.index ?? 0;
      if (found.some(f => at >= f.at && at < f.at + 1 + norm(f.stone).trim().length)) continue;   // inside a longer name ("pink sapphire" holds "sapphire")
      const after = text.slice(at + n.length + 1, at + n.length + 12);
      if (CUTS.includes(n) && / ?(cut|shape|shaped)\b/.test(after)) continue;   // "emerald cut": a cut, not the stone
      found.push({ stone, at });
    }
  }
  return found.sort((a, b) => a.at - b.at);
}

function choose(design: CustomDesign, text: string): Record<string, string> {
  const set: Record<string, string> = {};
  const option = (key: string) => design.options.find(o => o.key === key);
  const offer = (o: DesignOption | undefined, value: string | undefined) => { if (o && value && o.choices.includes(value)) set[o.key] = value; };
  // metal
  offer(option('metal'), METALS.find(([re]) => re.test(text))?.[1]);
  // moissanite or natural diamond
  if (/ moissanite /.test(text)) offer(option('stones'), 'Moissanite');
  else if (/ (natural|real|mined|earth mined) diamonds? /.test(text)) offer(option('stones'), 'Natural diamond');
  // cut: "oval", "pear-shaped", "an oval ruby", "emerald cut"
  const cutOption = option('cut');
  if (cutOption) for (const cut of CUTS) {
    const choice = cutOption.choices.find(c => c.toLowerCase() === cut); if (!choice) continue;
    if (cut === 'emerald' ? / emerald (cut|shape|shaped) /.test(text) : new RegExp(` ${cut} `).test(text)) { set.cut = choice; break; }
  }
  // stones: the centre stone and the stones around it (or one accent colour for the whole piece)
  const centre = design.options.find(o => o.key === 'accent'), side = option('side');
  const stoneChoices = [...new Set([...(centre?.choices ?? []), ...(side?.choices ?? [])])].filter(s => s !== 'None');
  const stones = stonesIn(text, stoneChoices).filter(s => !(s.stone === 'Emerald' && set.cut === 'Emerald' && / emerald (cut|shape|shaped) /.test(text) && !/ emerald (stone|centre|center|gem)/.test(text) && (text.match(/ emerald /g) ?? []).length < 2));
  // a stone for the stones around the centre: "a sapphire halo", "side stones in ruby", "sapphires around it", "with ruby accents"
  const AROUND = /(side|halo|pave|around|surround|surrounding|surrounded|shoulders?|band|accents?|smaller)/;
  const aroundAt = (at: number, stone: string) => new RegExp(` ${AROUND.source} [a-z ]{0,18}$`).test(text.slice(Math.max(0, at - 30), at + 1))
    || new RegExp(`^ ?[a-z]{0,2}s? (?:[a-z]+ ){0,2}${AROUND.source} `).test(text.slice(at + 1 + norm(stone).trim().length));
  for (const { stone, at } of stones) {
    const target = side && (aroundAt(at, stone) || (centre && set[centre.key])) ? side : centre ?? side;
    if (target && !set[target.key] && target.choices.includes(stone)) set[target.key] = stone;
    else if (side && !set[side.key] && side.choices.includes(stone)) set[side.key] = stone;
  }
  // "diamond" alone on a coloured-stone choice: back to diamonds
  if (centre && !set[centre.key] && / (white |colourless |colorless |plain )?diamond (centre|center|stone) /.test(text) && centre.choices.includes('Diamond')) set[centre.key] = 'Diamond';
  // ring size: "size L", "size 7", "US 6.5", "UK N"
  const size = option('size');
  if (size && design.category === 'ring') {
    const letter = / (?:size|uk) ([h-z]) /.exec(text)?.[1]?.toUpperCase(), us = / (?:size|us) (\d{1,2}(?:\.5)?) /.exec(text)?.[1];
    offer(size, letter ?? (us ? US_TO_UK[us] : undefined));
  }
  // carats: "1.5 carat", "2ct", "half a carat"
  const carat = / (\d(?:\.\d{1,2})?) ?(?:ct|carats?|cts) /.exec(text)?.[1] ?? (/ half a carat /.test(text) ? '0.5' : / (a|one) carat /.test(text) ? '1' : undefined);
  if (carat) for (const o of design.options) { const hit = o.choices.find(c => new RegExp(`^${carat.replace('.', '\\.')} ct`).test(c)); if (hit) { set[o.key] = hit; break; } }
  // every other option: its choice named word for word ("44 mm", "leather strap", "18 cm", "baguette markers")
  for (const o of design.options) {
    if (set[o.key] || o === centre || o === side) continue;   // stones were read above, where they sit
    const hit = [...o.choices].filter(c => c.length >= 3 && c !== 'None' && c !== 'Not sure yet').sort((a, b) => b.length - a.length)
      .find(c => has(text, norm(c).trim()) || (c.includes(',') && has(text, norm(c.split(',')[1]).trim())));
    if (hit && !/^\d+(\.\d+)? ct/.test(hit)) set[o.key] = hit;
  }
  return set;
}

/** Read a chat message as a customisation: the design it names (or the one being designed, for a follow-up) and the
 *  choices it asks for, each checked against that design's options. Null when the message is not about designing a piece. */
export function customiseFromChat(message: string, current?: { code: string; choice: Record<string, string> } | null): ChatCustomisation | null {
  const text = norm(message);
  if (text.trim().length < 3 || text.length > 600) return null;
  const named = findDesign(text);
  const design = named ?? (current ? CUSTOM_DESIGNS.find(d => d.code === current.code) ?? null : null);
  if (!design) return null;
  const set = choose(design, text);
  // a follow-up must ask for something ("make it platinum"); naming nothing new about the piece is just conversation
  if (!named && (!Object.keys(set).length || !FOLLOW_UP.test(text))) return null;
  const start = current && current.code === design.code ? current.choice : {};
  const choice = Object.fromEntries(design.options.map(o => [o.key, set[o.key] ?? (start[o.key] && o.choices.includes(start[o.key]) ? start[o.key] : o.choices[0])]));
  return { code: design.code, name: design.name, category: design.category, choice, changed: design.options.filter(o => set[o.key]).map(o => o.label),
    configuration: designConfiguration(design, choice) };
}

/** The customisation in words, for SAME and for the card: "The Halo · 18k rose gold · Ruby · Oval". */
export function customisationLine(c: Pick<ChatCustomisation, 'name' | 'configuration'>): string {
  const parts = c.configuration.split(' · ').slice(1).map(p => p.includes(': ') ? p.slice(p.indexOf(': ') + 2) : p).filter(v => v && !/^(Not sure yet|None)$/.test(v));
  return [c.name, ...parts].join(' · ');
}
