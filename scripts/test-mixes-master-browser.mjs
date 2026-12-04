import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readdir, mkdir } from "node:fs/promises";
const browser=await chromium.launch();
const dirs=(await readdir("mixes",{withFileTypes:true})).filter(x=>x.isDirectory()).map(x=>x.name);
await mkdir("mix-master-previews",{recursive:true});
let passed=0;const failures=[];
try{for(const viewport of [{width:1692,height:755},{width:1366,height:768},{width:768,height:900},{width:390,height:844},{width:344,height:882}]){
const page=await browser.newPage({viewport});
await page.route("**/api/release-image?**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/><circle cx="320" cy="180" r="115" fill="#ac8953"/></svg>'}));
await page.route("https://i.ytimg.com/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/></svg>'}));
await page.route("https://www.youtube-nocookie.com/**",r=>r.fulfill({contentType:"text/html",body:"Player fixture"}));
for(const dir of ["",...dirs]){try{
await page.goto("http://127.0.0.1:8765/mixes/"+(dir?dir+"/":""),{waitUntil:"domcontentloaded"});
if(!dir){
await page.locator(".mix-card").first().waitFor();
await page.waitForTimeout(300);
assert.ok(await page.locator(".mix-card").count()>=10);
assert.ok(await page.locator(".mix-card").evaluateAll(nodes=>nodes.every(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0)));
}else{
await page.locator("body.ngs-mix-dashboard-ready").waitFor();
const frame=await page.locator(".mix-player-frame").boundingBox();assert.ok(frame&&frame.height>0&&Math.abs(frame.width/frame.height-16/9)<.04,"video geometry");
const tabs=page.locator(".mix-dashboard-tabs button");assert.ok(await tabs.count()>=2);
for(const tab of await tabs.all()){await tab.click();assert.equal(await page.locator(".mix-dashboard-panel:visible").count(),1);}
await tabs.first().click();
if(dir==="dancehall-mashups"){
 await page.locator(".ngs-mix-option-wrap").first().waitFor();
 await page.waitForTimeout(150);
 const geometry=await page.evaluate(()=>({options:document.querySelectorAll("[data-mix-option]").length,visible:[...document.querySelectorAll("[data-mix-option]")].filter(e=>e.getBoundingClientRect().height>0).length,orphan:[...document.querySelectorAll(".ngs-mix-option-wrap")].filter(e=>e.getBoundingClientRect().height>0&&e.querySelector("[data-mix-option]")?.hidden).length,frame:document.querySelector(".mix-player-frame").getBoundingClientRect().width}));
 console.log("DANCEHALL",viewport.width,JSON.stringify(geometry));
 assert.equal(geometry.orphan,0,"orphan save control");
 if(viewport.width===1692){assert.equal(geometry.visible,geometry.options,"all Dancehall recordings fit desktop");assert.ok(geometry.frame>=550,"player too small");}
 const save=page.locator(".ngs-mix-option-wrap:visible .ngs-save-music").first();
 await save.click();assert.equal(await save.getAttribute("aria-pressed"),"true");await save.click();assert.equal(await save.getAttribute("aria-pressed"),"false");
}
const option=page.locator(".mix-option:visible").first();await option.click();
assert.match(await page.locator(".mix-player-frame iframe").getAttribute("src"),/youtube-nocookie\.com\/embed\//);
assert.ok(await page.locator(".mix-share").isVisible());
}
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),"horizontal overflow");
if(viewport.width>=1000)assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+3),"desktop overflow");
if(!dir||dir==="dancehall-mashups")await page.screenshot({path:"mix-master-previews/"+(dir||"directory")+"-"+viewport.width+".png",fullPage:true});
passed++;console.log("PASS",viewport.width,dir||"directory");
}catch(e){failures.push(viewport.width+" "+(dir||"directory")+": "+e.message);console.error("FAIL",failures.at(-1));}}
await page.close();
}}finally{await browser.close()}
console.log(JSON.stringify({passed,failures},null,2));assert.equal(failures.length,0);
