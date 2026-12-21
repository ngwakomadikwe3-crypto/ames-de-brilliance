import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { webkit, devices, launchMobile, launchDesktop, openApp } from './qa-browser.mjs';
const output = process.env.AMES_QA_DIR ?? join(tmpdir(), 'ames-chat-poster-qa');
await mkdir(output, { recursive: true });
// the chat opens on the house's default piece (src/lib/chat-default.json); its model is held back so the poster shows first
const chatDefault = JSON.parse(await readFile(new URL('../src/lib/chat-default.json', import.meta.url), 'utf8'));
const contract = JSON.parse(await readFile(new URL(`../public/ames-engine/${chatDefault.assetId}/app/chat.json`, import.meta.url), 'utf8'));
const browser = await launchMobile();
const results = [];
try {
 for (const mode of ['full', 'compact']) {   // the stage's two sizes: before the first message, and after it (ChatVisualStage)
  const page = await browser.newPage(devices['iPhone 13']);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('**/api/chats', r => r.fulfill({json:r.request().method()==='POST'?{id:'qa-chat'}:[]}));
  await page.route('**/api/chats/qa-chat/messages', r => r.fulfill({json:{id:String(Date.now()),...r.request().postDataJSON()}}));
  await page.route('**/api/ames', r => r.fulfill({json:{answer:'Here is the selected ring.',viewer_action:null}}));
  let release; const held = new Promise(resolve => { release = resolve; });
  await page.route(`**/${chatDefault.assetId}/${contract.stageAsset}*`, async r => { await held; await r.continue(); });
  await page.addInitScript(() => {
   sessionStorage.setItem('ames_intro_seen','1');
   window.__posterAudit = {last:null,transition:null,saw:false,blankAfterReveal:0};
   const queued = new WeakSet();
   for (const type of [window.WebGLRenderingContext,window.WebGL2RenderingContext]) if(type) for(const name of ['clear','drawArrays','drawElements']) {
    const original=type.prototype[name]; type.prototype[name]=function(...args) {
     const result=original.apply(this,args);
     if(this.canvas.closest('[data-panel="1"] [data-ames-engine-host]')&&!queued.has(this)) {
      queued.add(this); queueMicrotask(()=>{
       queued.delete(this); if(this.getParameter(this.FRAMEBUFFER_BINDING))return;
       const w=this.drawingBufferWidth,h=this.drawingBufferHeight,p=new Uint8Array(w*h*4);
       this.readPixels(0,0,w,h,this.RGBA,this.UNSIGNED_BYTE,p);
       let left=w,right=0,top=h,bottom=0,count=0;
       for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p[(y*w+x)*4+3]>32){count++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,h-1-y);bottom=Math.max(bottom,h-1-y);}
       window.__posterAudit.last={w,h,bounds:[left,top,right,bottom],count,png:this.canvas.toDataURL()};
       if(window.__posterAudit.transition&&count===0)window.__posterAudit.blankAfterReveal++;
      });
     }return result;
    };
   }
   new MutationObserver(()=>{const host=document.querySelector('[data-panel="1"] [data-ames-engine-host]');if(!host)return;
    if(host.dataset.viewerState!=='ready')window.__posterAudit.saw=true;
    else if(window.__posterAudit.saw&&!window.__posterAudit.transition)window.__posterAudit.transition=window.__posterAudit.last;
   }).observe(document,{subtree:true,childList:true});
  });
  await openApp(page, process.env.AMES_APP_URL ?? 'http://127.0.0.1:3000', 1);
  const panel=page.locator('[data-panel="1"]'); await panel.scrollIntoViewIfNeeded();
  if(mode==='compact'){await panel.locator('[data-chat-input]').fill('Tell me about it');await panel.locator('[data-chat-input]').press('Enter');}
  const height=await page.waitForFunction(m=>{const h=document.querySelector('[data-panel="1"] [data-chat-revision]')?.clientHeight;return (m==='compact'?h>=230&&h<=300:h>300)&&h;},mode).then(h=>h.jsonValue());
  // The chat opens on a floating diamond (21 Dec 2026), which has no still to hand over from: it must draw, without errors.
  if(await panel.locator('[data-floating-diamond]').count()){
   assert.equal(await panel.locator('[data-floating-diamond] img').count(),0,'the floating diamond has no still to jump from');
   release();
   await page.waitForFunction(()=>document.querySelector('[data-panel="1"] [data-floating-diamond] [data-ames-engine-host]')?.dataset.viewerState==='ready',null,{timeout:120000});
   assert.match(await panel.locator('[data-floating-diamond] [data-model-source]').getAttribute('data-model-source'),/\/gallery-cuts\/[A-Za-z]+\/stone-[a-z-]*diamond\.glb/);
   assert.deepEqual(errors,[]); results.push({mode,height,stage:'floating diamond'}); await page.close(); continue;
  }
  const poster=panel.locator('[data-ames-engine-host] img[src*="poster"]'); await poster.waitFor({state:'attached'}); const posterSrc=await poster.getAttribute('src'); const posterScale=await poster.evaluate(img=>{const m=getComputedStyle(img).transform;return m&&m!=='none'?new DOMMatrix(m).a:1;}); console.log('# '+mode+': poster shown, stage '+height+' px');
  assert.ok(posterSrc.includes(contract.poster), 'the stage shows the piece\'s own poster first');
  await poster.evaluate(img=>img.decode());
  await panel.screenshot({path:join(output,`poster-${height}.png`)});
  release();
  await page.waitForFunction(()=>window.__posterAudit.transition?.count>100,null,{timeout:60000});
  const audit=await page.evaluate(()=>window.__posterAudit.transition);
  await writeFile(join(output,`first-canvas-${height}.png`),Buffer.from(audit.png.split(',')[1],'base64'));
  const expected=await page.evaluate(async({w,h,src,scale})=>{
   const img=new Image();img.src=src;await img.decode();
   const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
   const k=Math.min(w/img.naturalWidth,h/img.naturalHeight)*scale,dw=img.naturalWidth*k,dh=img.naturalHeight*k;ctx.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);   // as the page draws it: object-fit contain
   const p=ctx.getImageData(0,0,w,h).data;let left=w,right=0,top=h,bottom=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p[(y*w+x)*4+3]>32){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
   return [left,top,right,bottom];
  },{...audit,src:posterSrc,scale:posterScale});
  const difference=audit.bounds.map((value,i)=>Math.abs(value-expected[i]));
  const dpr=await page.evaluate(()=>devicePixelRatio);   // canvas pixels; the hand-off must hold within 3 screen points
  assert.ok(difference.every(d=>d/dpr<=3),'Poster/canvas framing changed: '+JSON.stringify({expected,actual:audit.bounds,difference}));
  if(process.env.AMES_EXPECT_TIER)assert.equal(await panel.locator('[data-quality-tier]').getAttribute('data-quality-tier'),process.env.AMES_EXPECT_TIER);
  await panel.locator('button').filter({hasText:/^Stop$/}).evaluate(b=>b.click());
  await panel.screenshot({path:join(output,`canvas-${height}.png`)});
  assert.equal(await page.evaluate(()=>window.__posterAudit.blankAfterReveal),0,'No blank frame after poster removal');
  assert.deepEqual(errors,[]);
  const {png,...frame}=audit;results.push({mode,height,frame,expected,difference,errors});await page.close();
 }
 await writeFile(join(output,'transitions.json'),JSON.stringify(results,null,2));
 console.log('PASS: full and compact stage: the floating diamond draws with no still to jump from, or the piece\'s poster hands over within 3px. '+JSON.stringify(results));
} finally {await browser.close();}
