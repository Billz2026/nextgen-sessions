import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch();
await mkdir('release-master-previews',{recursive:true});
try{
 for(const viewport of [{width:1692,height:755},{width:1366,height:768},{width:768,height:900},{width:390,height:844},{width:344,height:882}]){
 const page=await browser.newPage({viewport});
 await page.route('**/api/release-image?**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/><circle cx="320" cy="180" r="115" fill="#ac8953"/></svg>'}));
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'Player test fixture'}));
 await page.goto('http://127.0.0.1:8765/releases/',{waitUntil:'domcontentloaded'});
 await page.locator('body.ngs-release-ready').waitFor();
 const cards=page.locator('[data-release-card]'),count=page.locator('#releaseCount');
 assert.ok(await cards.count()>0);assert.match(await count.textContent(),/\d+ releases?/);
 const n=await cards.count();
 assert.equal(n,viewport.width>=1400?12:viewport.width>=1000?10:viewport.width>=680?9:6);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow');
 if(viewport.width>=1000){
 assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+3),'desktop overflow');
 assert.ok(await page.locator('#releaseArchiveGrid').evaluate(g=>g.scrollHeight<=g.clientHeight+2),'grid overflow');
 assert.ok(await cards.evaluateAll(items=>{const h=items.map(c=>c.querySelector('.archive-release-art').getBoundingClientRect().height);return Math.max(...h)-Math.min(...h)<=2}),'consistent artwork heights');
 assert.ok(await page.locator('#releaseCount').evaluate(e=>Math.abs(e.getBoundingClientRect().y+e.offsetHeight/2-(document.querySelector('.release-filter').getBoundingClientRect().y+document.querySelector('.release-filter').offsetHeight/2))<8),'count aligned with genre filters');
 assert.ok(await cards.evaluateAll(items=>items.every(c=>{const r=c.getBoundingClientRect(),a=c.querySelector('.archive-release-watch').getBoundingClientRect();return a.bottom<=r.bottom+1&&a.right<=r.right+1})),'clipped controls');
 }
 await page.screenshot({path:'release-master-previews/'+viewport.width+'.png',fullPage:true});
 const firstId=await cards.first().getAttribute('data-video-id');
 await page.locator('#loadMoreReleases').click();assert.notEqual(await cards.first().getAttribute('data-video-id'),firstId);
 await page.locator('#prevReleases').click();assert.equal(await cards.first().getAttribute('data-video-id'),firstId);
 const title=await cards.first().locator('h3').textContent();
 await page.locator('#releaseSearch').fill(title);assert.ok(await cards.count()>0);
 await page.locator('#releaseSearch').fill('zzzz-no-release-match-9999');assert.equal(await cards.count(),0);assert.ok(await page.locator('#releaseArchiveEmpty').isVisible());
 await page.locator('#resetArchive').click();assert.equal(await cards.count(),n);
 await page.locator('[data-filter="Dancehall"]').click();assert.ok(await cards.count()>0);assert.ok(await cards.evaluateAll(items=>items.every(c=>c.querySelector('.archive-release-genre').textContent==='Dancehall')));
 await page.locator('#resetArchive').click();await page.locator('#releaseSort').selectOption('oldest');assert.notEqual(await cards.first().getAttribute('data-video-id'),firstId);
 await page.locator('#resetArchive').click();
 const fav=cards.first().locator('.ngs-save-music');await fav.waitFor();const before=await fav.getAttribute('aria-pressed');await fav.click();assert.notEqual(await fav.getAttribute('aria-pressed'),before);await fav.click();assert.equal(await fav.getAttribute('aria-pressed'),before);
 const play=cards.first().locator('[data-archive-play]');const pr=await play.boundingBox(),sr=await fav.boundingBox();assert.ok(pr&&sr&&(pr.x+pr.width<=sr.x||sr.x+sr.width<=pr.x||pr.y+pr.height<=sr.y||sr.y+sr.height<=pr.y),'play and favourite must not overlap');await play.click();assert.match(await cards.first().locator('iframe').getAttribute('src'),new RegExp(firstId));const close=cards.first().locator('[data-archive-close]');const cr=await close.boundingBox(),fr=await fav.boundingBox();assert.ok(cr&&fr&&(cr.x+cr.width<=fr.x||fr.x+fr.width<=cr.x||cr.y+cr.height<=fr.y||fr.y+fr.height<=cr.y),'close and favourite must not overlap');await close.click();assert.ok(await cards.first().locator('[data-archive-play]').isVisible());
 assert.ok((await cards.first().locator('.archive-release-watch').getAttribute('href')).startsWith('/releases/'));
 console.log('PASS',viewport.width,viewport.height,'cards',n);await page.close();
 }
}finally{await browser.close()}
