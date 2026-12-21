// The wishlist and Share this look (Dec 2026): hearts kept on the device, price news, links back to the look.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './ts-resolve.mjs';
const W = await import('../src/lib/wishlist.ts');
const ring = { kind: 'design', code: 'R7', name: 'The Trilogy', setting: 'ring', options: '18k rose gold · Oval', choice: { metal: '18k rose gold', cut: 'Oval' } };
ring.id = W.wishId('design', 'R7', ring.options);
const RID = ring.id;

test('heart and un-heart, newest first, capped', () => {
  let list = W.toggleWish([], ring, new Date('2026-12-12T10:00:00Z'));
  assert.equal(list.length, 1); assert.equal(list[0].price, null);
  list = W.toggleWish(list, { ...ring, id: 'piece:ames-tennis-bracelet', kind: 'piece', code: 'ames-tennis-bracelet', name: 'Tennis bracelet', setting: 'bracelet', options: '' });
  assert.deepEqual(list.map(w => w.code), ['ames-tennis-bracelet', 'R7']);
  assert.deepEqual(W.toggleWish(list, ring).map(w => w.code), ['ames-tennis-bracelet']);
  let many = []; for (let i = 0; i < 80; i++) many = W.toggleWish(many, { ...ring, id: 'design:X' + i, code: 'X' + i });
  assert.equal(many.length, W.WISH_MAX);
});
test('price news: newly priced, lowered in the same currency; a rise or a vanished price is quiet', () => {
  let list = W.toggleWish([], ring);
  let r = W.foldPrices(list, { [RID]: { currency: 'BWP', amount: 42000 } });
  assert.equal(r.news.length, 1); assert.equal(r.list[0].news, 'priced');
  list = W.clearNews(r.list); assert.equal(list[0].news, undefined); assert.equal(list[0].price.amount, 42000);
  r = W.foldPrices(list, { [RID]: { currency: 'BWP', amount: 39000 } }); assert.equal(r.list[0].news, 'lowered');
  r = W.foldPrices(W.clearNews(r.list), { [RID]: { currency: 'BWP', amount: 45000 } }); assert.equal(r.news.length, 0); assert.equal(r.list[0].price.amount, 45000);
  r = W.foldPrices(r.list, { [RID]: { currency: 'USD', amount: 2000 } }); assert.equal(r.news.length, 0);   // another currency is not "down"
  r = W.foldPrices(r.list, { [RID]: null }); assert.equal(r.news.length, 0); assert.equal(r.list[0].price, null);
  r = W.foldPrices(r.list, {}); assert.equal(r.list[0].price, null);   // nothing fetched: nothing changes
});
test('every customised version is its own item; changing choices never rewrites a saved one; the tile heart removes them all', () => {
  const white = { ...ring, options: '18k white gold · Oval', choice: { metal: '18k white gold', cut: 'Oval' } }; white.id = W.wishId('design', 'R7', white.options);
  assert.notEqual(white.id, RID); assert.equal(W.wishId('design', 'R7'), 'design:R7'); assert.match(RID, /^design:R7#[0-9a-f]{8}$/);
  assert.equal(W.wishId('design', 'R7', ring.options), RID);   // stable
  let list = W.toggleWish(W.toggleWish([], ring), white);
  assert.deepEqual(list.map(w => w.options), ['18k white gold · Oval', '18k rose gold · Oval']);
  assert.equal(W.versionsOf(list, 'design', 'R7').length, 2);
  assert.deepEqual(W.toggleWish(list, white).map(w => w.id), [RID]);   // un-heart one version
  const piece = { id: W.wishId('piece', 'demo-pave-solitaire', 'Gold · Oval cut'), kind: 'piece', code: 'demo-pave-solitaire', name: 'Pavé solitaire', setting: 'ring', options: 'Gold · Oval cut', choice: { metal: 'gold', cut: 'Oval' } };
  list = W.toggleWish(list, piece);
  assert.deepEqual(W.removePiece(list, 'design', 'R7').map(w => w.code), ['demo-pave-solitaire']);
  // a Boutique piece keeps its choices through storage and links
  const back = W.readWishlist(JSON.stringify(list)); assert.deepEqual(back.find(w => w.kind === 'piece').choice, { metal: 'gold', cut: 'Oval' });
  assert.equal(back.find(w => w.kind === 'piece').id, piece.id);
  const url = new URL(W.wishLink('https://x', piece)); assert.equal(url.searchParams.get('piece'), 'demo-pave-solitaire');
  assert.deepEqual(W.readPieceChoice(url.searchParams.get('choice')), { metal: 'gold', cut: 'Oval' });
  assert.deepEqual(W.readPieceChoice('{"metal":7,"cut":"Oval"}'), { cut: 'Oval' }); assert.deepEqual(W.readPieceChoice('{bad'), {});
});
test('storage: only well-formed items survive', () => {
  const ok = JSON.stringify([...W.toggleWish([], ring), { kind: 'nope', code: 'x', name: 'y' }, 'junk', { kind: 'piece', code: 'p', name: 'P', price: { currency: 'BWP', amount: -5 }, news: 'free' }]);
  const back = W.readWishlist(ok);
  assert.deepEqual(back.map(w => w.id), [RID, 'piece:p']); assert.equal(back[1].price, null); assert.equal(back[1].news, undefined);
  assert.deepEqual(W.readWishlist('not json'), []); assert.deepEqual(W.readWishlist(null), []);
});
test('links open the look as it was hearted; choices from a link are checked against the design', () => {
  const url = new URL(W.wishLink('https://houseofames.com', ring));
  assert.equal(url.searchParams.get('design'), 'R7');
  const options = [{ key: 'metal', choices: ['925 silver', '18k rose gold'] }, { key: 'cut', choices: ['Round', 'Oval'] }];
  assert.deepEqual(W.readChoice(url.searchParams.get('choice'), options), { metal: '18k rose gold', cut: 'Oval' });
  assert.deepEqual(W.readChoice(JSON.stringify({ metal: 'Platinum', cut: 'Oval', x: 'y' }), options), { cut: 'Oval' });
  assert.deepEqual(W.readChoice('{bad', options), {});
  assert.equal(W.wishLink('https://x', { kind: 'piece', code: 'ames-iced-watch' }), 'https://x/app?piece=ames-iced-watch');
});
test('WhatsApp alerts: a message to the house for the customer to send, listing the pieces and their links', () => {
  const link = W.whatsappAlertLink(W.toggleWish([], ring), 'https://houseofames.com');
  assert.ok(link.startsWith('https://wa.me/26772839152?text='));
  const text = decodeURIComponent(link.split('text=')[1]);
  assert.match(text, /The Trilogy \(18k rose gold · Oval\): https:\/\/houseofames\.com\/app\?design=R7/);
});
test('the app wires hearts, the wishlist tab, the price watch, links and Share this look', () => {
  const panel = readFileSync('src/components/EngineBoutiquePanel.tsx', 'utf8'), designs = readFileSync('src/components/CustomDesigns.tsx', 'utf8');
  assert.ok(panel.includes('data-wishlist-tab') && panel.includes('<WishlistView onOpen={openWish}') && panel.includes('useWishlistPriceWatch()') && panel.includes('<WishlistNews'));
  assert.ok(panel.includes("readChoice(q.get('choice'), askedDesign.options)") && panel.includes("setAskedPiece(q.get('piece'))"));
  for (const src of [panel, designs]) { assert.ok(src.includes('<WishHeart size="tile"')); assert.ok(src.includes('<ShareLook stage={stage}')); assert.ok(src.includes('<span hidden data-ring-photo />')); }
  // the engine keeps the 3D picture readable while a [data-ring-photo] is on the page
  assert.match(readFileSync('node_modules/ames-engine/src/engine/renderer/JewelryViewer.tsx', 'utf8'), /preserveDrawingBuffer:[^,]*\[data-ring-photo\]/);
});
test('the short configuration a customer reads', () => {
  assert.equal(W.shortConfiguration('R7 The Trilogy · Metal: 18k rose gold · Ring size (UK/SA): Not sure yet · Centre cut: Oval · Accent stones: None'), '18k rose gold · Oval cut');   // each choice reads on its own (choice-words.ts)
  assert.equal(W.shortConfiguration('18k white gold · Original stones · Round'), '18k white gold · Original stones · Round');
  assert.equal(W.shortConfiguration(''), '');
});
test('the house calendar: one piece a week for everyone, the stone of the month, birthstones that are house stones', async () => {
  const H = await import('../src/lib/house-week.ts'), S = await import('../src/lib/house-stones.ts'), Q = await import('../src/lib/stone-quiz.ts');
  assert.equal(H.isoWeek(new Date(2026, 11, 12)), '2026-W50'); assert.equal(H.isoWeek(new Date(2021, 0, 1)), '2020-W53');
  const list = ['a', 'b', 'c', 'd'];
  assert.equal(H.pieceOfWeek(list, new Date(2026, 11, 7)), H.pieceOfWeek(list, new Date(2026, 11, 13)));   // Monday to Sunday: the same piece
  assert.notEqual(H.pieceOfWeek(list, new Date(2026, 11, 13)), H.pieceOfWeek(list, new Date(2026, 11, 14)));  // a new week, the next piece
  assert.equal(H.pieceOfWeek([], new Date()), null);
  assert.equal(H.BIRTHSTONES.length, 12); assert.equal(H.stoneOfMonth(new Date(2026, 11, 12)).stone, 'Tanzanite');
  for (const b of H.BIRTHSTONES) assert.ok(S.STONE_NAMES.includes(b.stone), b.stone);
  for (const q of Q.QUIZ) assert.ok(q.answer >= 0 && q.answer < q.choices.length && q.why.length > 20);
  assert.equal(Q.quizScore(Q.QUIZ.map(q => q.answer)), Q.QUIZ.length); assert.equal(Q.quizScore([]), 0);
});
