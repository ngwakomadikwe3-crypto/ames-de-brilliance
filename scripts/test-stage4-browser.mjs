import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, webkit, devices, launchMobile, launchDesktop, openApp } from './qa-browser.mjs';
const base=process.env.AMES_APP_URL??'http://127.0.0.1:3000';
const output=process.env.AMES_QA_DIR??join(tmpdir(),'ames-stage4-qa');await mkdir(output,{recursive:true});
const results=[];
const DEFAULT=JSON.parse(await readFile(new URL('../src/lib/chat-default.json',import.meta.url),'utf8'));   // the house's default piece, in the Boutique too
const BOUTIQUE=JSON.parse(await readFile(new URL(`../public/ames-engine/${DEFAULT.assetId}/app/boutique.json`,import.meta.url),'utf8'));
for(const mobile of [false,true]) {
 const browser=await (mobile?launchMobile():launchDesktop());
 try {
  const page=await browser.newPage(mobile?devices['iPhone 13']:{viewport:{width:1440,height:900}});
  let step='root';const errors=[];page.on('pageerror',e=>errors.push({step,message:e.message}));
  await page.route('**/api/chats',r=>r.fulfill({json:[]}));
  // the root is the house's landing page (5aa4306), its way in is a link to the app
  const root=await page.request.get(base+'/',{maxRedirects:0});assert.equal(root.status(),200);assert.ok((await root.text()).includes('href="/app"'));
  await openApp(page,base,1);assert.equal(new URL(page.url()).pathname,'/app');
  await page.locator('[data-panel="1"] canvas').waitFor({state:'attached',timeout:60000});
  await page.waitForFunction(()=>document.querySelector('[data-panel="1"] [data-ames-engine-host]')?.dataset.viewerState==='ready',null,{timeout:60000});
  await page.screenshot({path:join(output,`app-${mobile?'mobile':'desktop'}.png`)});
  // no error overlay (Next's own upgrade notice, the dev tool's "Security Insight", is not an app error)
  assert.equal((await page.locator('[data-nextjs-dialog]').evaluateAll(d=>d.map(x=>x.textContent))).filter(t=>!/^\s*Security Insight/.test(t)).length,0);
  step='Boutique';await page.locator('[data-page-tab="0"]').first().click();
  const tile=page.locator(`[data-boutique-tile="${DEFAULT.assetId}"]`);await tile.click();
  await page.waitForFunction(()=>document.querySelector('[data-panel="0"] canvas')&&document.querySelector('[data-panel="0"] [data-ames-engine-host]')?.dataset.viewerState==='ready',null,{timeout:60000});
  assert.equal(await page.locator('[data-panel="0"] [data-model-url]').getAttribute('data-model-url'),`/ames-engine/${DEFAULT.assetId}/${BOUTIQUE.interactiveGlb}`);
  if(process.env.AMES_EXPECT_TIER)assert.equal(await page.locator('[data-panel="0"] [data-quality-tier]').getAttribute('data-quality-tier'),process.env.AMES_EXPECT_TIER);
  // published films come from the house's video store (Appwrite): with none published, say so and skip the film steps
  const feed=await (await page.request.get(base+'/api/media/feed')).json();const films=(feed.records||[]).filter(r=>r.mediaType==='video');
  let mediaItems=0,video=null;
  if(!films.length) console.log('# skipped the Videos steps: no published films ('+(feed.warning||'none published')+')');
  else {
    step='Media';await page.locator('[data-page-tab="2"]').first().click();
    const items=page.locator('[data-media-item]');await items.first().waitFor({state:'attached',timeout:60000});mediaItems=await items.count();assert.ok(mediaItems>0);   // the feed loads its films first
    const first=items.first();await first.scrollIntoViewIfNeeded();
    // a film plays where the feed has one; a still loads where it is a photograph
    
    if(await page.locator('[data-media-item] video').count()){
      await page.waitForFunction(()=>{const v=document.querySelector('[data-media-item] video');return v&&v.readyState>=2&&!v.paused&&v.currentTime>0},null,{timeout:30000});
      video=await page.locator('[data-media-item] video').first().evaluate(v=>({ready:v.readyState,time:v.currentTime,error:v.error?.code??null}));assert.equal(video.error,null);
    } else await page.waitForFunction(()=>[...document.querySelectorAll('[data-media-item] img')].some(i=>i.complete&&i.naturalWidth>0),null,{timeout:30000});
    const like=first.getByRole('button',{name:'Like',exact:true});await like.click();assert.equal(await like.getAttribute('aria-pressed'),'true');
    await first.getByRole('button',{name:'Comment',exact:true}).click();
    await page.getByPlaceholder('Add a comment').fill('Stage 4 local check');await page.getByRole('button',{name:'Post',exact:true}).click();
    await page.getByText('Stage 4 local check',{exact:true}).waitFor();await page.getByRole('button',{name:'Close comments'}).click();
    await page.screenshot({path:join(output,`media-${mobile?'mobile':'desktop'}.png`)});
    step='Media to Chat';await first.getByRole('button',{name:'Ask SAME',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('[data-panel="1"]:not([hidden]) [data-chat-asset-id]')?.dataset.chatAssetId);   // the film's own piece takes the chat stage
    await page.waitForFunction(()=>document.querySelector('[data-panel="1"] canvas')&&document.querySelector('[data-panel="1"] [data-ames-engine-host]')?.dataset.viewerState==='ready',null,{timeout:60000});
  }
  step='direct app navigation';
  await openApp(page,base,1);assert.equal(new URL(page.url()).pathname,'/app');
  await page.waitForFunction(()=>document.querySelector('[data-panel="1"] canvas')&&document.querySelector('[data-panel="1"] [data-ames-engine-host]')?.dataset.viewerState==='ready',null,{timeout:60000});
  step='compliance';await page.goto(base+'/compliance');
  const links=await page.locator('header a').evaluateAll(a=>a.map(el=>el.getAttribute('href')));
  assert.ok(links.includes('/app'));assert.ok(links.includes('/dashboard'));assert.ok(!links.some(h=>/^\/#(catalogue|results|how-it-works)$/.test(h)));
  assert.equal((await page.request.get(base+'/api/stones/photo/unused-check.jpg')).status(),404);
  assert.deepEqual(errors,[]);results.push({browser:mobile?'iPhone profile':'Chrome desktop',landing:200,mediaItems,video,links,errors});
 } finally {await browser.close();}
}
await writeFile(join(output,'stage4-browser.json'),JSON.stringify(results,null,2));console.log('PASS: landing page, /app, Boutique, Media playback/local actions/Chat handoff, header navigation, retired 404. '+JSON.stringify(results));
