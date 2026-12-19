// Every design's tile in the look it opens in: prints the list for retake.py (dev server on port 3100).
//   python3 scripts/design-tiles/retake.py $(node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/design-tiles/retake-all.mjs)
import { CUSTOM_DESIGNS, defaultChoice } from '../../src/lib/custom-designs.ts';
import { designLiveUrl } from '../../src/lib/design-live.ts';
const preset = d => ({ watch: 'front', necklace: 'front', accessory: 'front', earrings: 'front', cufflinks: 'front' })[d.category] ?? 'three_quarter';
console.log(CUSTOM_DESIGNS.filter(d => !process.argv[2] || process.argv[2].split(',').includes(d.code)).map(d => `${d.code}=${designLiveUrl(d, defaultChoice(d)) || d.glb}@${preset(d)}`).join(' '));
