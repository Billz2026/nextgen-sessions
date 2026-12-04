import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readdir,mkdir} from "node:fs/promises";
const dirs=(await readdir("genres",{withFileTypes:true})).filter(x=>x.isDirectory()).map(x=>x.name);
const browser=await chromium.launch();await mkdir("genre-master-previews",{recursive:true});
let passed=0;const failures=[];
try{for(const viewport of [{width:1692,height:755},{width:1366,height:768},{width:768,height:900},{width:390,height:844},{width:344,height:882}]){
const page=await browser.newPage({viewport});
// Mirror the production middleware's injected assets, in document order.
await page.route("http://127.0.0.1:8765/genres/**",async route=>{
 if(route.request().resourceType()!=="document")return route.continue();
 const response=await route.fetch();let html=await response.text();
 html=html.replace(/<body([^>]*)>/i,(_,attrs)=>'<body'+(/class="/.test(attrs)?attrs.replace(/class="/,'class="ngs-visual-system '):attrs+' class="ngs-visual-system"')+'>');
 html=html.replace("</head>",'<link rel="stylesheet" href="/mobile-nav.css?v=20261202-about1"><link rel="stylesheet" href="/visual-system.css?v=20261202-phase3"><link rel="stylesheet" href="/starlight.css?v=2"></head>');
 html=html.replace("</body>",'<script src="/mobile-nav.js?v=20261202-about1" defer></script><script src="/andre-kadeem-portrait.js?v=20260806-andre3" defer></script><script src="/starlight.js?v=5" defer></script></body>');
 await route.fulfill({response,body:html});
});
await page.route("**/api/release-image?**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/><circle cx="320" cy="180" r="115" fill="#ac8953"/></svg>'}));
await page.route("https://i.ytimg.com/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#624b28"/></svg>'}));
for(const dir of ["",...dirs]){try{
await page.goto("http://127.0.0.1:8765/genres/"+(dir?dir+"/":""),{waitUntil:"domcontentloaded"});
if(!dir){await page.waitForTimeout(650);assert.ok(await page.locator(".genre-card-count").evaluateAll(nodes=>nodes.every(e=>!(/\b1 releases\b|\b1 artists\b/.test(e.textContent)))),"singular count grammar");assert.equal(await page.locator(".genre-hub-card").count(),8);assert.ok(await page.locator(".genre-hub-card").evaluateAll(nodes=>nodes.every(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0)));}
else{
await page.locator("body.ngs-genre-viewport").waitFor({timeout:5000});
const tabs=page.locator(".genre-viewport-tabs button");assert.ok(await tabs.count()>=3);
for(const tab of await tabs.all()){await tab.click();const id=await tab.getAttribute("aria-controls");assert.ok(await page.locator("#"+id).isVisible());assert.equal(await page.locator(".genre-viewport-panel:visible").count(),1);}
await tabs.first().click();
if(viewport.width>=1000){await page.waitForTimeout(650);const hero=await page.locator(".genre-hub-hero").evaluate(e=>{const r=e.getBoundingClientRect();return {width:e.clientWidth,height:e.clientHeight,scrollWidth:e.scrollWidth,scrollHeight:e.scrollHeight,children:[...e.children].map(c=>{const q=c.getBoundingClientRect();return {cls:c.className,top:q.top-r.top,bottom:q.bottom-r.top,left:q.left-r.left,right:q.right-r.left,scrollHeight:c.scrollHeight,clientHeight:c.clientHeight}})}});console.log("HERO GEOMETRY",viewport.width,dir,JSON.stringify(hero));assert.ok(hero.scrollHeight<=hero.height+3&&hero.scrollWidth<=hero.width+3,"hero content clipped");const grid=await page.locator(".genre-viewport-panel:visible .genre-release-grid").evaluate(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);const cards=[...e.children].filter(x=>!x.hidden&&x.matches(".genre-release-card")).map(x=>({bottom:x.getBoundingClientRect().bottom-r.top,height:x.getBoundingClientRect().height}));return {height:r.height,clientHeight:e.clientHeight,columns:s.gridTemplateColumns,rows:s.gridAutoRows,gap:s.rowGap,cards,ancestors:[e.parentElement,e.parentElement.parentElement,e.parentElement.parentElement.parentElement,document.querySelector("main#main-content")].map(x=>{const t=getComputedStyle(x);return {cls:x.className,height:x.clientHeight,display:t.display,flex:t.flex,rows:t.gridTemplateRows,align:t.alignItems}})}});console.log("GRID GEOMETRY",viewport.width,dir,JSON.stringify(grid));assert.ok(grid.cards.length>0&&grid.cards.every(x=>x.bottom<=grid.height+3),"release cards clipped");if(dir==="dancehall"&&viewport.width===1692){assert.ok(grid.cards.length>=8,"expected two desktop release rows");assert.ok(hero.height<=175,"hero exceeds compact height");assert.ok(await page.locator(".genre-hub-copy .genre-back").evaluate(e=>e.getBoundingClientRect().left-e.closest(".genre-hub-copy").getBoundingClientRect().left<30),"back link not left aligned");}}
await page.locator(".genre-release-card:visible").first().waitFor();
const next=page.locator(".genre-viewport-panel:visible .genre-viewport-pager button").last();
if(await next.isVisible()&&await next.isEnabled()){const old=await page.locator(".genre-release-card:visible").first().getAttribute("href");await next.click();assert.notEqual(await page.locator(".genre-release-card:visible").first().getAttribute("href"),old);}
}
if(!dir&&viewport.width>=1000){await page.waitForTimeout(300);console.log("GENRE GEOMETRY",JSON.stringify(await page.evaluate(()=>{const info=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,id:e.id,cls:String(e.className).slice(0,100),top:r.top,bottom:r.bottom,width:r.width,height:r.height,scrollHeight:e.scrollHeight,display:s.display,position:s.position,flex:s.flex,minHeight:s.minHeight,margin:s.margin,padding:s.padding,overflow:s.overflow}};return {viewport:innerHeight,document:document.documentElement.scrollHeight,body:info(document.body),children:[...document.body.children].filter(e=>e.getBoundingClientRect().height>0).map(info),main:[...document.querySelector("main").children].map(info),overflow:[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().bottom>innerHeight+3&&e.getBoundingClientRect().height>0).slice(0,30).map(info),styles:[...document.styleSheets].map(s=>s.href)}})));await page.screenshot({path:"genre-master-previews/diagnostic-"+viewport.width+".png",fullPage:true});}
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),"horizontal overflow");
if(viewport.width>=1000)assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+3),"desktop overflow");
if(!dir||dir==="dancehall")await page.screenshot({path:"genre-master-previews/"+(dir||"directory")+"-"+viewport.width+".png",fullPage:true});
passed++;console.log("PASS",viewport.width,dir||"directory");
}catch(e){failures.push(viewport.width+" "+(dir||"directory")+": "+e.message);console.error("FAIL",failures.at(-1));}}
await page.close();
}}finally{await browser.close()}
console.log(JSON.stringify({passed,failures},null,2));assert.equal(failures.length,0);
