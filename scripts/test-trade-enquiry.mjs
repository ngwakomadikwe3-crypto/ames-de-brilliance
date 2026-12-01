// node --experimental-strip-types scripts/test-trade-enquiry.mjs
import assert from 'node:assert/strict';
import { TRADE_INTERESTS, tradeEnquiryInput } from '../src/lib/trade-enquiry.ts';
import { enquiryLabel } from '../src/lib/stone-requests.ts';

const ok = { name: 'A Buyer', company: 'Example Gem Trading', email: 'buyer@example.test', interest: 'Rough diamonds', message: 'We would like to talk.' };
assert.deepEqual([...TRADE_INTERESTS], ['Rough diamonds', 'Semi-precious stones', 'Other enquiry']);
assert.equal(tradeEnquiryInput.parse(ok).website, '');
for (const [key, bad] of [['name', ''], ['company', ' '], ['email', 'not-an-email'], ['interest', 'Polished diamonds'], ['message', '']])
  assert.throws(() => tradeEnquiryInput.parse({ ...ok, [key]: bad }), undefined, key);
assert.throws(() => tradeEnquiryInput.parse({ ...ok, price: 'USD 100' }));   // nothing else is accepted
console.log('ok a trade enquiry needs a name, company, valid email, one of the three interests and a message');

assert.equal(enquiryLabel('trade'), 'Stone trade enquiry');
assert.equal(enquiryLabel('jewelry'), 'Jewelry enquiry');
assert.equal(enquiryLabel(undefined), 'Jewelry enquiry');   // older Boutique and catalogue requests
console.log('ok staff see every request labelled: jewelry enquiry or stone trade enquiry');
