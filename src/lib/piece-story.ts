import type { CustomDesign } from './custom-designs';

/** A few spoken sentences about a piece exactly as it is being customised, for the owner's voice (/api/voice). Built from
 *  the design's own choices and nothing else: no free text ever reaches the voice, so it can only say what is on screen. */
const METAL_WORDS: [RegExp, string][] = [[/yellow gold/i, 'eighteen carat yellow gold, warm and bright'], [/rose gold/i, 'eighteen carat rose gold, with its soft blush'],
  [/white gold/i, 'eighteen carat white gold, cool and quiet'], [/platinum/i, 'platinum, the rarest of the white metals'], [/silver/i, 'sterling silver, finished in rhodium']];
const CUT_WORDS: Record<string, string> = { Round: 'a round stone, cut for the most light', Oval: 'an oval, which lengthens the hand', Cushion: 'a cushion cut, soft at the corners',
  Princess: 'a princess cut, square and sharp', Emerald: 'an emerald cut, with long, calm steps of light', Pear: 'a pear, round at one end and fine at the other', Marquise: 'a marquise, long and pointed like a leaf' };
const PIECE: Record<string, string> = { ring: 'ring', watch: 'watch', bracelet: 'bracelet', necklace: 'necklace', earrings: 'pair of earrings', cufflinks: 'pair of cufflinks', accessory: 'piece' };
const spoken = (v: string) => v.replace(/(\d(?:\.\d+)?) ?ct\b/g, '$1 carat').replace(/(\d(?:\.\d+)?) ?mm\b/g, '$1 millimetre').replace(/ each$/, ' in each');
const a = (w: string) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

export function pieceStory(design: Pick<CustomDesign, 'name' | 'category' | 'options'>, choice: Record<string, string>): string {
  // only what the design offers is ever said
  const pick = (key: string) => { const o = design.options.find(x => x.key === key); return o ? (o.choices.includes(choice[key]) ? choice[key] : o.choices[0]) : ''; };
  const metal = METAL_WORDS.find(([r]) => r.test(pick('metal')))?.[1], cut = CUT_WORDS[pick('cut')];
  const centre = pick('accent'), stones = pick('stones'), side = pick('side'), size = pick('centre'), out = [`This is ${design.name.replace(/^The /, 'the ')}.`];
  if (design.category === 'accessory') out.push(`It is made in ${pick('colour').toLowerCase()} leather, lined in suede, and holds ${pick('watches').toLowerCase()}.`);
  if (metal) out.push(`Yours is in ${metal}.`);
  if (cut) out.push(`At its centre, ${cut}.`);
  if (centre && centre !== 'None' && centre !== 'Diamond') out.push(`You have chosen ${centre.toLowerCase()}, so the colour is the first thing anyone will see.`);
  else if (stones) out.push(/moissanite/i.test(stones) ? 'It is set with moissanite.' : 'It is set with natural diamond.');
  if (size) out.push(/each$/.test(size) ? `The stones are ${spoken(size)}.` : `The centre stone is ${spoken(size)}${/ct|carat/.test(size) ? 's' : ''}.`.replace('1 carats', '1 carat'));
  if (side && side !== 'Diamond') out.push(`Around it, ${side.toLowerCase()}.`);
  if (/all the way round/i.test(pick('pave'))) out.push('The stones run all the way round, without a break.');
  out.push(`It is ${a(PIECE[design.category] ?? 'piece')} made for one person. Change anything you like, and when it feels right, ask us for your price.`.replace('a pair', 'a pair'));
  return out.join(' ');
}
