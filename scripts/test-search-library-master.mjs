import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const browser=await chromium.launch();await mkdir("search-library-previews",{recursive:true});
let passed=0;
try{for(const viewport of [{width:1692,height:755},{width:1366,height:768},{width:768,height:900},{width:390,height:844},{width:344,height:882}]){
const page=await browser.newPage({viewport});
await page.route("**/api/release-image?**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/></svg>'}));
await page.route("https://i.ytimg.com/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/></svg>'}));
await page.route("https://www.youtube-nocookie.com/**",r=>r.fulfill({contentType:"text/html",body:"Player fixture"}));
const origin="http://127.0.0.1:8765";
async function fit(){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),"horizontal overflow");if(viewport.width>=1000)assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+3),"desktop overflow");}
await page.goto(origin+"/search/?q=Mi+Nuh+Follow+Yuh");await page.locator("[data-search-save]").first().waitFor();
await page.locator('[data-search-filter="release"]').click();
const save=page.locator("[data-search-save]").first();const id=await save.getAttribute("data-search-save");await save.click();await page.waitForFunction(id=>JSON.parse(localStorage.getItem("ngs-listening-library-v1")||"{}").favorites?.some(x=>x.id===id),id);
await page.locator("[data-search-play]").first().click();await page.locator("#ngs-search-player iframe").waitFor();await fit();const f=await page.locator(".search-frame").boundingBox();assert.ok(Math.abs(f.width/f.height-16/9)<.04);
await page.locator("[data-search-close]").click();assert.ok(await page.locator("#ngs-search-player").isHidden());
await page.locator("#siteSearchInput").fill("Dancehall");await page.locator('[data-search-filter="genre"]').click();await page.locator('[data-search-result][href="/genres/dancehall/"]').waitFor();await fit();
await page.screenshot({path:"search-library-previews/search-"+viewport.width+".png",fullPage:true});passed++;
await page.goto(origin+"/library/?view=favorites");await page.locator('[data-library-favorites] [data-library-id="'+id+'"]').waitFor();
const row=page.locator('[data-library-favorites] [data-library-id="'+id+'"]');await row.getByRole("button",{name:"+ Queue",exact:true}).click();
await page.locator('[data-library-tab="queue"]').click();await page.locator("[data-library-queue] .library-item").waitFor();await page.locator("[data-play-next]").click();await page.locator("[data-library-frame] iframe").waitFor();await fit();const lf=await page.locator(".library-frame").boundingBox();assert.ok(Math.abs(lf.width/lf.height-16/9)<.04);
await page.locator("[data-close-player]").click();await page.locator('[data-library-tab="recent"]').click();await page.locator("[data-library-recent] .library-item").waitFor();await fit();
await page.screenshot({path:"search-library-previews/library-"+viewport.width+".png",fullPage:true});passed++;console.log("PASS",viewport.width,"search and library");await page.close();
}}finally{await browser.close()}console.log("Passed",passed,"/10");
