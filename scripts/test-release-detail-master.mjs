import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
const releases=JSON.parse(await readFile('releases.json','utf8')).releases;
const browser=await chromium.launch();
await mkdir('release-detail-previews',{recursive:true});
let passed=0;const failures=[];
try{for(const viewport of [{width:1692,height:755},{width:768,height:900},{width:390,height:844},{width:344,height:882}]){
const page=await browser.newPage({viewport});
await page.route('**/api/release-image?**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/><circle cx="320" cy="180" r="115" fill="#ac8953"/></svg>'}));
await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'Player test fixture'}));
for(const a of releases){try{
await page.goto('http://127.0.0.1:8765'+a.url,{waitUntil:'domcontentloaded'});
await page.locator('body.ngs-release-dashboard').waitFor();
assert.equal((await page.locator('.release-detail-copy h1').textContent()).trim(),a.title);
assert.equal(await page.locator('[data-release-player]').getAttribute('data-video-id'),a.id);
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow');
const hero=await page.locator('.release-detail-hero').evaluate(e=>{const r=e.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+2&&e.scrollHeight<=e.clientHeight+2&&[...e.querySelectorAll('.button')].every(b=>{const q=b.getBoundingClientRect();return q.right<=r.right+2&&q.bottom<=r.bottom+2})});
assert.ok(hero,'hero overflow or clipped controls');
const frame=await page.locator('.release-video-frame').boundingBox();assert.ok(frame&&frame.height>0&&Math.abs(frame.width/frame.height-16/9)<.04,'video geometry');
if(viewport.width>=1000)assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+3),'desktop overflow');
const tabs=page.locator('.release-dashboard-tabs button');assert.ok(await tabs.count()>=3);
for(const tab of await tabs.all()){await tab.click();const id=await tab.getAttribute('aria-controls');assert.ok(await page.locator('#'+id).isVisible());assert.equal(await page.locator('.release-dashboard-panel:visible').count(),1);}
await tabs.first().click();
if(a===releases[0]||a.title.length>55)await page.screenshot({path:'release-detail-previews/'+a.id+'-'+viewport.width+'.png',fullPage:true});
if(a===releases[0]){
const save=page.locator('.release-detail-copy button').filter({hasText:/Save/});await save.waitFor();await save.click();assert.equal(await save.getAttribute('aria-pressed'),'true');await save.click();assert.equal(await save.getAttribute('aria-pressed'),'false');
await page.locator('.release-dashboard-play').click();assert.match(await page.locator('[data-release-player] iframe').getAttribute('src'),new RegExp(a.id));
}
passed++;console.log('PASS',viewport.width,a.slug);
}catch(e){failures.push(viewport.width+' '+a.slug+': '+e.message);console.error('FAIL',failures.at(-1));}}
await page.close();
}}finally{await browser.close()}
console.log(JSON.stringify({passed,failures},null,2));assert.equal(failures.length,0);
