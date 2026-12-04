import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const browser=await chromium.launch();await mkdir("search-library-previews",{recursive:true});
let passed=0;
try{for(const viewport of [{width:1692,height:755},{width:1366,height:768},{width:768,height:900},{width:390,height:844},{width:344,height:882}]){
const page=await browser.newPage({viewport});
// Mirror Cloudflare public HTML enhancements used in production.
await page.route("http://127.0.0.1:8765/**",async route=>{
 if(route.request().resourceType()!=="document")return route.continue();
 const response=await route.fetch();let html=await response.text();
 html=html.replace(/<body([^>]*)>/i,(_,attrs)=>'<body'+(/class="/.test(attrs)?attrs.replace(/class="/,'class="ngs-visual-system '):attrs+' class="ngs-visual-system"')+'>');
 html=html.replace("</head>",'<link rel="stylesheet" href="/mobile-nav.css?v=20261202-about1"><link rel="stylesheet" href="/visual-system.css?v=20261202-phase3"><link rel="stylesheet" href="/starlight.css?v=2"></head>');
 html=html.replace("</body>",'<script src="/mobile-nav.js?v=20261202-about1" defer></script><script src="/andre-kadeem-portrait.js?v=20260806-andre3" defer></script><script src="/starlight.js?v=5" defer></script></body>');
 await route.fulfill({response,body:html});
});
await page.route("**/api/release-image?**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/></svg>'}));
await page.route("https://i.ytimg.com/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/></svg>'}));
await page.route("https://www.youtube-nocookie.com/**",r=>r.fulfill({contentType:"text/html",body:"Player fixture"}));
const origin="http://127.0.0.1:8765";
async function fit(){await page.waitForTimeout(150);const g=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,overflow:[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+3}).slice(0,15).map(e=>({cls:String(e.className),right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width}))}));console.log("FIT",viewport.width,page.url(),JSON.stringify(g));assert.ok(g.scrollWidth<=g.width+3,"horizontal overflow");if(viewport.width>=1000)assert.ok(g.scrollHeight<=g.height+3,"desktop overflow");}
await page.goto(origin+"/search/");await page.locator(".search-discovery-card").first().waitFor();assert.ok(await page.locator(".search-discovery-card").count()>=3);await fit();await page.goto(origin+"/search/?q=Mi+Nuh+Follow+Yuh");await page.locator("[data-search-save]").first().waitFor();assert.equal(await page.locator(".search-discovery-card").count(),0);
await page.locator('[data-search-filter="release"]').click();
const save=page.locator("[data-search-save]").first();const id=await save.getAttribute("data-search-save");await save.click();await page.waitForFunction(id=>JSON.parse(localStorage.getItem("ngs-listening-library-v1")||"{}").favorites?.some(x=>x.id===id),id);
await page.locator("[data-search-play]").first().click();await page.locator("#ngs-search-player iframe").waitFor();await fit();const f=await page.locator(".search-frame").boundingBox();assert.ok(Math.abs(f.width/f.height-16/9)<.04);
await page.locator("[data-search-close]").click();assert.ok(await page.locator("#ngs-search-player").isHidden());
await page.locator("#siteSearchInput").fill("Dancehall");await page.locator('[data-search-filter="genre"]').click();await page.locator('[data-search-result][href="/genres/dancehall/"]').waitFor();await fit();
await page.screenshot({path:"search-library-previews/search-"+viewport.width+".png",fullPage:true});passed++;
await page.goto(origin+"/library/?view=favorites");await page.locator('[data-library-favorites] [data-library-id="'+id+'"]').waitFor();assert.equal(await page.locator("[data-library-count=favorites]").textContent(),"1");assert.ok(await page.locator("[data-clear-queue]").isDisabled());
const row=page.locator('[data-library-favorites] [data-library-id="'+id+'"]');await row.getByRole("button",{name:"+ Queue",exact:true}).click();
await page.locator('[data-library-tab="queue"]').click();await page.locator("[data-library-queue] .library-item").waitFor();await page.locator("[data-play-next]").click();await page.locator("[data-library-frame] iframe").waitFor();await fit();const lf=await page.locator(".library-frame").boundingBox();assert.ok(Math.abs(lf.width/lf.height-16/9)<.04);
await page.locator("[data-close-player]").click();await page.locator('[data-library-tab="recent"]').click();await page.locator("[data-library-recent] .library-item").waitFor();assert.ok(await page.locator("[data-clear-queue]").isDisabled());await fit();
// Realistic three-item history, then a long list that must paginate.
await page.evaluate(()=>{const key="ngs-listening-library-v1",data=JSON.parse(localStorage.getItem(key)||"{}");data.recent=Array.from({length:3},(_,i)=>({id:"testTrack"+String(i).padStart(2,"0"),title:"Recent recording "+i,time:Date.now()-i}));localStorage.setItem(key,JSON.stringify(data));window.dispatchEvent(new StorageEvent("storage",{key}));});
await page.waitForTimeout(150);
if(viewport.width===1692)assert.equal(await page.locator("[data-library-recent] .library-item:visible").count(),3,"three recent recordings should fit");
await page.evaluate(()=>{const key="ngs-listening-library-v1",data=JSON.parse(localStorage.getItem(key)||"{}");data.recent=Array.from({length:12},(_,i)=>({id:"testTrack"+String(i).padStart(2,"0"),title:"Recent recording "+i,time:Date.now()-i}));localStorage.setItem(key,JSON.stringify(data));window.dispatchEvent(new StorageEvent("storage",{key}));});
await page.waitForTimeout(150);
const recent=page.locator("[data-library-recent]");const next=page.locator('[aria-label="recent pages"] button').last();assert.ok(await next.isVisible());const first=await recent.locator(".library-item:visible").first().getAttribute("data-library-id");
if(viewport.width>=1000){const g=await recent.evaluate(e=>({height:e.clientHeight,cards:[...e.querySelectorAll(".library-item:not([hidden])")].map(x=>x.getBoundingClientRect().bottom-e.getBoundingClientRect().top)}));console.log("LIBRARY GEOMETRY",viewport.width,JSON.stringify(g));assert.ok(g.cards.every(b=>b<=g.height+3),"recent cards clipped");}
await next.click();assert.notEqual(await recent.locator(".library-item:visible").first().getAttribute("data-library-id"),first);
await page.screenshot({path:"search-library-previews/library-"+viewport.width+".png",fullPage:true});passed++;console.log("PASS",viewport.width,"search and library");await page.close();
}}finally{await browser.close()}console.log("Passed",passed,"/10");
