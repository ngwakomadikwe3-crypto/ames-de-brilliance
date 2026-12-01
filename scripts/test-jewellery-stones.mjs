// node --experimental-strip-types scripts/test-jewellery-stones.mjs
import assert from 'node:assert/strict';
import { availableStones, gemstonesAvailable, jewelleryStoneInput, lotForRequest, lotLabel, lotsFor, lotsForUse, quantityLabel, sizeLabel } from '../src/lib/jewellery-stones.ts';

const lot = (over) => ({ id: '0f3c9a11-0000-4000-8000-000000000001', updatedAt: '2026-12-01T08:00:00Z',
  ...jewelleryStoneInput.parse({ gemstone: 'stone-emerald', name: 'Colombian emerald', colour: 'vivid green', shapes: ['Oval', 'Pear'], sizeFrom: 0.5, sizeTo: 1.5, quantity: 12, uses: ['Centre stone'] }), ...over });

// posting: required fields, sensible sizes
assert.throws(() => jewelleryStoneInput.parse({ gemstone: 'stone-emerald', name: '', shapes: ['Oval'], uses: ['Centre stone'] }));
assert.throws(() => jewelleryStoneInput.parse({ gemstone: 'stone-emerald', name: 'Emerald', shapes: [], uses: ['Centre stone'] }));
assert.throws(() => jewelleryStoneInput.parse({ gemstone: 'stone-emerald', name: 'Emerald', shapes: ['Oval'], uses: [] }));
assert.throws(() => jewelleryStoneInput.parse({ gemstone: 'stone-emerald', name: 'Emerald', shapes: ['Oval'], uses: ['Pavé'], sizeFrom: 2, sizeTo: 1 }));
assert.throws(() => jewelleryStoneInput.parse({ gemstone: '../etc', name: 'Emerald', shapes: ['Oval'], uses: ['Pavé'] }));
const minimal = jewelleryStoneInput.parse({ gemstone: '', name: 'Moissanite', shapes: ['Round'], uses: ['Pavé', 'Accent stones'] });
assert.equal(minimal.quantity, null); assert.equal(minimal.visible, true); assert.equal(minimal.unit, 'ct');
console.log('ok a post needs a name, at least one shape and one use; sizes must make sense');

// labels
assert.equal(sizeLabel({ sizeFrom: 0.5, sizeTo: 1.5, unit: 'ct' }), '0.5–1.5 ct');
assert.equal(sizeLabel({ sizeFrom: 2, sizeTo: 2, unit: 'mm' }), '2 mm');
assert.equal(sizeLabel({ sizeFrom: 1, sizeTo: null, unit: 'ct' }), 'from 1 ct');
assert.equal(sizeLabel({ sizeFrom: null, sizeTo: null, unit: 'ct' }), '');
assert.equal(quantityLabel(null), 'Available'); assert.equal(quantityLabel(1), '1 available'); assert.equal(quantityLabel(12), '12 available');
assert.equal(lotLabel(lot()), 'Colombian emerald · vivid green · Oval, Pear · 0.5–1.5 ct · 12 available');
assert.match(lotForRequest(lot()), /^House stone: Colombian emerald, vivid green, Oval\/Pear, 0\.5–1\.5 ct \(lot 0f3c9a11\)$/);
console.log('ok sizes, quantities and the request line read naturally');

// what customers see
const all = [
  lot(),
  lot({ id: 'a', gemstone: 'stone-sapphire', name: 'Ceylon sapphire', uses: ['Accent stones', 'Pavé'], updatedAt: '2026-12-01T09:00:00Z' }),
  lot({ id: 'b', name: 'Hidden emerald', visible: false }),
  lot({ id: 'c', name: 'Sold-out emerald', quantity: 0 }),
  lot({ id: 'd', gemstone: '', name: 'Moissanite', quantity: null, uses: ['Pavé'] }),
];
assert.deepEqual(availableStones(all).map(s => s.name), ['Ceylon sapphire', 'Colombian emerald', 'Moissanite']);
assert.deepEqual(lotsFor(all, 'stone-emerald').map(s => s.name), ['Colombian emerald']);
assert.deepEqual(lotsForUse(all, 'Pavé').map(s => s.name), ['Ceylon sapphire', 'Moissanite']);
assert.deepEqual(gemstonesAvailable(all), ['stone-sapphire', 'stone-emerald']);
console.log('ok customers see visible lots with stones left (hidden and sold-out lots stay on the staff desk), newest first');
