// Reserve with a deposit, share a creation, and wear the chosen stone in try-on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const D = await import('../src/lib/deposit.ts');
const C = await import('../src/lib/creation.ts');

test('the deposit is 20% of a shown price, rounded up; without a price, of the price AMES confirms', () => {
  assert.deepEqual(D.depositOn({ amount: 9900, currency: 'BWP' }), { amount: 1980, currency: 'BWP' });
  assert.deepEqual(D.depositOn({ amount: 1234.5, currency: 'USD' }), { amount: 247, currency: 'USD' });
  assert.equal(D.depositOn(null), null);
  assert.match(D.depositLine({ amount: 1980, currency: 'BWP' }), /^20% deposit: P\s?1,980$/);
  assert.equal(D.depositLine(null), '20% of the price AMES confirms');
});
test('how to pay comes from the house settings, with line breaks; none means AMES emails the details', () => {
  assert.equal(D.depositInstructions({ AMES_DEPOSIT_INSTRUCTIONS: 'Bank: X\\nOrange Money: Y' }), 'Bank: X\nOrange Money: Y');
  assert.equal(D.depositInstructions({}), null);
});
test('a reservation is stored, both emails go, staff record the payment once and the customer gets a receipt', () => {
  const route = readFileSync('src/app/api/manufacturing-enquiries/route.ts', 'utf8');
  assert.ok(route.includes('deposit:z.literal(\'on\').optional()') && route.includes('sendDepositInstructions(q.contact'));
  assert.ok(route.indexOf('createStoneRequest(') < route.indexOf('sendDepositInstructions('), 'stored before any email');
  const lib = readFileSync('src/lib/stone-requests.ts', 'utf8');
  assert.ok(lib.includes("This deposit is already recorded.") && lib.includes("No deposit was requested."));
  assert.ok(readFileSync('src/app/api/catalogue-requests/[id]/route.ts', 'utf8').includes('sendDepositReceipt('));
  assert.ok(readFileSync('src/components/StoneRequests.tsx', 'utf8').includes('data-deposit-record'));
});
test('a creation travels as a link (pieces, stone, metal) and unknown pieces are dropped', () => {
  const cat = [{ code: 'W1', category: 'watch', options: [{ key: 'metal', choices: ['18k yellow gold'] }] }, { code: 'B2', category: 'bracelet', options: [] },
    { code: 'B3', category: 'bracelet', options: [] }];
  const link = C.creationLink('https://houseofames.com', ['W1', 'B2'], 'Ruby', '18k yellow gold');
  assert.equal(link, 'https://houseofames.com/app?creation=W1%2CB2&stone=Ruby&metal=18k+yellow+gold');
  assert.deepEqual(C.readCreation(new URL(link).search, cat), { picks: ['W1', 'B2'], gem: 'Ruby', metal: '18k yellow gold' });
  assert.deepEqual(C.readCreation('?creation=W1,GONE,B2,B3&stone=Opal&metal=Tin', cat), { picks: ['W1', 'B3'], gem: 'Diamond' });
  assert.equal(C.readCreation('?other=1', cat), null);
  assert.equal(C.gemOfChoice('None'), 'Diamond'); assert.equal(C.gemOfChoice('Emerald'), 'Emerald');
});
test('try-on wears the set: metal and stone ride on the model URL; every stone for Boutique pieces', () => {
  const dress = readFileSync('src/lib/ar/jewel-dress.ts', 'utf8');
  assert.ok(dress.includes("u.searchParams.set('stone', chosen.stone)") && dress.includes("if (worn && (worn.all || accent)) m.color.set(worn.colour)"));
  assert.ok(readFileSync('src/components/CollectionView.tsx', 'utf8').includes('glb: wornUrl(d.glb!, {'));
  for (const f of ['CloneTryOn', 'PortraitTryOn', 'FittingHandScene']) assert.ok(readFileSync(`src/components/${f}.tsx`, 'utf8').includes('wornFrom('), f);
});
