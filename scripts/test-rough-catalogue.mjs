import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { roughStonesOnly, searchRoughStones } from '../src/lib/rough-stone-catalogue.ts';
import { emptyStoneReview, publicStoneRecord, stoneReviewSchema } from '../src/lib/stone-verification.ts';

const rows=['diamond','quartz','tourmaline','garnet','amethyst','aquamarine'].map((species,i)=>publicStoneRecord(`s${i}`,`R${i}`,{...emptyStoneReview(),title:`Rough ${species}`,species:'other-precious-stone',otherSpecies:species,form:'rough',carats:i+1}));
rows.push({...rows[0],stoneId:'cut',form:'polished'},{...rows[0],stoneId:'unknown',form:'unknown'});
test('all named rough gemstone species are retained; polished and unknown forms are excluded',()=>{
 assert.deepEqual(roughStonesOnly(rows).map(r=>r.species),['diamond','quartz','tourmaline','garnet','amethyst','aquamarine']);
 assert.equal(stoneReviewSchema.parse({...emptyStoneReview(),species:'other-precious-stone',otherSpecies:'tourmaline',form:'rough'}).otherSpecies,'tourmaline');
 assert.equal(searchRoughStones(rows,'QUARTZ')[0].ref,'R1');
 assert.equal(searchRoughStones(rows,'r2','tourmaline').length,1);
 assert.equal(searchRoughStones(rows,'quartz','diamond').length,0);
 assert.deepEqual(roughStonesOnly([]),[]);
});
function api(store,{stone=async()=>null,three=async()=>null}={}){
 const exports={};const source=readFileSync('src/app/api/rough-stones/route.ts','utf8');
 // the route also reads each stone's dealer photo and its approved 3D (Catalogue Room, 3790658)
 const deps={'next/server':{NextResponse:{json:(body,options)=>({body,...options})}},'@/lib/stone-review-store':{publicStoneCatalogue:store},'@/lib/rough-stone-catalogue':{roughStonesOnly},'@/lib/db':{getStoneById:stone},'@/lib/stone-3d':{readStone3d:three}};
 vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>{assert.ok(n in deps,n);return deps[n]}});return exports;
}
// Since 26093b4 (8 Dec 2026) the rough trade lives outside this app: customers' Gemstones page lists polished stones
// only, and rough parcels never leave the trade desk.
test('the public route lists the polished stones only, never rough parcels, and never caches inventory',async()=>{
 let calls=0;const response=await api(async()=>{calls++;return rows}).GET();
 assert.equal(calls,1);assert.ok(response.body.items.every(r=>r.form!=='rough'),'no rough parcel reaches a customer');
 assert.deepEqual(JSON.parse(JSON.stringify(response.body.items.map(r=>r.stoneId))),['cut','unknown']);   // (the route runs in its own VM context)assert.equal(response.headers['Cache-Control'],'no-store');
 // a stone's 3D shows only once the Owner approved a complete model and poster
 const approved=await api(async()=>[{...rows[0],stoneId:'cut',form:'polished'}],{stone:async()=>({photo:'https://x/p.jpg|other'}),three:async()=>({data:{approved:true,note:'n',model:{complete:true,sha256:'a'.repeat(64)},poster:{complete:true,sha256:'b'.repeat(64)}}})}).GET();
 assert.equal(approved.body.items[0].photo,'https://x/p.jpg');assert.match(approved.body.items[0].model,/^\/api\/stone-3d\/cut\/model\.glb\?v=a{12}$/);
 const pending=await api(async()=>[{...rows[0],stoneId:'cut',form:'polished'}],{three:async()=>({data:{approved:false,model:{complete:true,sha256:'a'.repeat(64)},poster:{complete:true,sha256:'b'.repeat(64)}}})}).GET();
 assert.equal(pending.body.items[0].model,'');
});
test('store outage is distinguishable from empty stock and leaks no backend detail',async()=>{
 const failed=await api(async()=>{throw Error('private backend detail')}).GET();assert.equal(failed.status,503);assert.ok(!JSON.stringify(failed).includes('private backend'));
 const empty=await api(async()=>[]).GET();assert.equal(empty.body.items.length,0);assert.notEqual(empty.status,503);
});
