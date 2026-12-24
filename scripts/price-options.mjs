// Every made-to-order design's choices, for scripts/value-catalogue.py --options.
import { CUSTOM_DESIGNS } from '../src/lib/custom-designs.ts';
console.log(JSON.stringify(Object.fromEntries(CUSTOM_DESIGNS.map(d => [d.code, d.options.map(o => ({ key: o.key, choices: o.choices }))]))));
