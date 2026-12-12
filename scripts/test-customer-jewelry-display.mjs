import test from 'node:test';
import assert from 'node:assert/strict';
import { showCustomerJewelry, hasUnfinishedJewelryImages } from '../src/lib/customer-jewelry-display.ts';
import { loadBoutiqueContent } from '../src/lib/ames-boutique-content.ts';
import { loadMediaContent } from '../src/lib/ames-media-content.ts';
import { readFile } from 'node:fs/promises';
const fetcher=async path=>new Response(await readFile(new URL('../public'+String(path),import.meta.url),'utf8'));
test('the customer catalogue: the house pieces, the watch roll as The Watch Roll (A1), no development studies',async()=>{
 const all=await loadBoutiqueContent(fetcher);
 const shown=all.filter(piece=>showCustomerJewelry(piece.assetId)).map(piece=>piece.assetId);
 assert.deepEqual(shown,['ames-pear-drop-earrings','ames-iced-watch','ames-tennis-bracelet','ames-pear-fringe-necklace','demo-pave-solitaire']);
 assert.ok(all.some(piece=>piece.assetId==='ames-watch-roll')&&!shown.includes('ames-watch-roll'),'the roll is offered as A1, with its colours and sizes');
 assert.equal(showCustomerJewelry('ames-watch-roll','media'),true,'its films and stills may still show');
 for(const id of ['dev-test-solitaire-mount','dev-test-pendant-001','dev-test-earring-001'])assert.equal(showCustomerJewelry(id),false,id);
 for(const id of shown)assert.equal(hasUnfinishedJewelryImages(id),false,id);
 assert.equal(hasUnfinishedJewelryImages('dev-test-earring-001'),true);
});
test('media shows the house pieces and withholds the development studies',async()=>{
 const media=await loadMediaContent(fetcher);
 const visible=[...new Set(media.filter(item=>showCustomerJewelry(item.assetId,'media')).map(item=>item.assetId))];
 assert.ok(visible.length>0);
 assert.ok(visible.every(id=>!id.startsWith('dev-test-')),JSON.stringify(visible));
 assert.ok(media.some(item=>item.assetId.startsWith('dev-test-')),'the studies stay in the source packs for staff');
});
