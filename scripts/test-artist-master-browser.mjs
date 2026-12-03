import assert from "node:assert/strict";
import { readdir, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const origin=process.env.NGS_PREVIEW_ORIGIN||"http://127.0.0.1:8765";
const slugs=(await readdir("artists",{withFileTypes:true})).filter(d=>d.isDirectory()).map(d=>d.name);
const browser=await chromium.launch();
const failures=[];let passed=0;
await mkdir("artist-master-previews",{recursive:true});
try {
 for(const viewport of [{width:1692,height:755},{width:390,height:844},{width:768,height:900}]){
  const page=await browser.newPage({viewport});
  for(const slug of slugs){
   try{
    await page.goto(origin+"/artists/"+slug+"/",{waitUntil:"domcontentloaded"});
    const root=page.locator("#artistProfile");
    await page.locator("body.ngs-artist-dashboard").waitFor();
    assert.equal(await root.getAttribute("data-artist"),slug);
    const tabs=root.locator(".artist-dashboard-tabs button");
    await tabs.first().waitFor();
    assert.ok(await root.locator("h1").isVisible(),"artist title");
    const portrait=root.locator(".profile-image");
    assert.ok(await portrait.evaluate(async img=>{try{await img.decode();return img.naturalWidth>0}catch{return false}}),"portrait");
    const geometry=await root.locator(".profile-hero").evaluate(el=>({h:el.clientHeight,s:el.scrollHeight}));
    if(viewport.width>=1000)assert.ok(geometry.s<=geometry.h+3,"hero overflow "+JSON.stringify(geometry));
    for(const tab of await tabs.all()){
      await tab.click();
      const panel=root.locator("section[data-dashboard-panel]:not(.dashboard-panel-inactive)").first();
      await panel.waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),"horizontal overflow");
      const key=await panel.getAttribute("data-dashboard-panel");
      if(key==="releases"){
        const cards=panel.locator(".discography-card:visible");
        for(const card of await cards.all()){
         assert.ok(await card.evaluate(c=>{const r=c.getBoundingClientRect();return [...c.querySelectorAll(".discography-card-actions a,.discography-card-actions button")].every(b=>b.getBoundingClientRect().bottom<=r.bottom+2)}),"clipped release controls");
        }
        const play=cards.first().locator("[data-play-release]").first();
        if(await play.count()){
         const id=await play.getAttribute("data-play-release");
         await play.click();
         await page.waitForFunction(id=>document.querySelector("#featured-release iframe")?.src.includes("/embed/"+id),id,{timeout:10000});
         const stop=root.locator("[data-stop-player]");
         if(await stop.isVisible())await stop.click();
        }
      }
      if(viewport.width>=1000)await page.screenshot({path:"artist-master-previews/"+slug+"-"+key+".png"});
    }
    passed++;console.log("PASS",slug,viewport.width);
   }catch(e){failures.push(slug+" "+viewport.width+": "+e.message);console.error("FAIL",failures.at(-1));}
  }
  await page.close();
 }
}finally{await browser.close()}
console.log(JSON.stringify({passed,failures},null,2));assert.equal(failures.length,0);
