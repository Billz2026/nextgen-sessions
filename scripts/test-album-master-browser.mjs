import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
const albums=JSON.parse(await readFile('albums.json','utf8')).albums.filter(a=>Date.parse(a.published)<=Date.now());
const tracks=JSON.parse(await readFile('album-tracks.json','utf8'));
const browser=await chromium.launch();
await mkdir('album-master-previews',{recursive:true});
let passed=0;const failures=[];
try{for(const viewport of [{width:1692,height:755},{width:390,height:844},{width:768,height:900}]){
 const page=await browser.newPage({viewport});
 for(const a of albums){try{
 await page.goto('http://127.0.0.1:8765/albums/view/?id='+a.id,{waitUntil:'domcontentloaded'});
 await page.locator('body.ngs-album-dashboard-ready').waitFor();
 await page.locator('.ngs-view-cover').evaluate(img=>img.decode());
 await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator('h1').textContent(),a.albumTitle);
 const g=await page.locator('.ngs-view-hero').evaluate(e=>{const r=e.getBoundingClientRect();return {w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight,controls:[...e.querySelectorAll('.ngs-view-actions .button')].every(b=>{const q=b.getBoundingClientRect();return q.bottom<=r.bottom+1&&q.right<=r.right+1})}});
 assert.ok(g.sw<=g.w+2&&g.sh<=g.h+2&&g.controls,'hero overflow '+JSON.stringify(g));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'page horizontal overflow');
 const rows=page.locator('button[data-track-start]');assert.equal(await rows.count(),(tracks[a.id]||[]).length);
 if(viewport.width===1692){
 assert.ok(await page.locator('.ngs-view-related-card').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length===2),'related horizontal card');
 assert.ok(await page.locator('.ngs-view-related-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length===1),'related single column');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+3),'desktop page overflow');
 if(a.id==='pX8KaEWxzRU')assert.equal(await page.locator('button[data-track-start]:visible').count(),10,'Iron Zion ten tracks');
 }
 if(await rows.count()){
 const row=rows.first();await page.evaluate(()=>document.addEventListener('ngs:play-docked',e=>window.testPlayback={id:e.detail.id,start:e.detail.start},{once:true}));await row.click();assert.deepEqual(await page.evaluate(()=>window.testPlayback),{id:a.id,start:tracks[a.id][0].start});
 const close=page.locator('.ngs-shelf-close');if(await close.isVisible())await close.click();
 }
 const next=page.locator('.ngs-view-pager button').last();if(await next.isVisible()&&await next.isEnabled()){await next.click();assert.ok(await page.locator('button[data-track-start]:visible').count()>0);await page.locator('.ngs-view-pager button').first().click();}
 await page.screenshot({path:'album-master-previews/'+a.id+'-'+viewport.width+'.png'});
 passed++;console.log('PASS',a.albumTitle,viewport.width);
 }catch(e){failures.push(a.albumTitle+' '+viewport.width+': '+e.message);console.error('FAIL',failures.at(-1));}}
 await page.close();
}}finally{await browser.close()}
console.log(JSON.stringify({passed,failures},null,2));assert.equal(failures.length,0);
