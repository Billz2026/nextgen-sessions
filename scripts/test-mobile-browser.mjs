#!/usr/bin/env node
// Real Chromium smoke test; this catches CSS regressions a source-only test misses.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const site = process.env.NGS_PREVIEW_ORIGIN || "http://127.0.0.1:8765";
const browser = await chromium.launch({ headless: true });
const pages = [
  { width: 390, height: 844, label: "mobile" },
  { width: 360, height: 780, label: "small mobile" },
  { width: 768, height: 900, label: "tablet / unfolded phone" },
  { width: 1280, height: 850, label: "desktop" },
  { width: 1920, height: 1080, label: "widescreen" },
  { width: 1692, height: 755, label: "user desktop" },
];


const previewDir = process.env.NGS_SCREENSHOT_DIR;
if (previewDir) await mkdir(previewDir, { recursive: true });
async function capture(page, viewport, name) {
  if (!previewDir) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const img of document.images) {
      if (img.getBoundingClientRect().width > 0 && img.getBoundingClientRect().height > 0) img.loading = "eager";
    }
  });
  await page.evaluate(async () => {
    const images = [...document.images].filter(img=>img.getBoundingClientRect().width>0 && img.getBoundingClientRect().height>0);
    await Promise.race([Promise.allSettled(images.map(img=>img.decode())),new Promise(resolve=>setTimeout(resolve,8000))]);
    window.scrollTo(0,0);
  });
  const stem = previewDir + "/" + name + "-" + viewport.width + "x" + viewport.height;
  await page.screenshot({path:stem+".png",animations:"disabled"});
  if(name==="dancehall" || viewport.width<1000) await page.screenshot({path:stem+"-full.png",fullPage:true,animations:"disabled"});
  const missing = await page.evaluate(()=>[...document.images].filter(i=>i.getBoundingClientRect().width>0 && i.getBoundingClientRect().height>0 && !i.naturalWidth).map(i=>({src:i.currentSrc||i.src,alt:i.alt})));
  await writeFile(stem+"-artwork.json",JSON.stringify({viewport,missing,source:page.url()},null,2));
}

try {
  // Capture and validate every Reeko viewport before unrelated site checks.
  for (const viewport of pages) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
    // Reeko premium pilot: validate the actual artist dashboard, not only the generic shell.
    await page.goto(site + "/artists/reeko/", { waitUntil: "domcontentloaded" });
    await page.locator("body.ngs-artist-dashboard").waitFor();
    await page.locator('#artistProfile [data-play-release="iSebMrECDXs"]').first().waitFor({state:"attached"});
    const reekoRoot=page.locator('#artistProfile[data-artist="reeko"]');
    assert.equal(await reekoRoot.locator("h1").textContent(),"Reeko");
    assert.ok(await reekoRoot.locator(".profile-genre").textContent().then(t=>t.includes("Jamaican Dancehall")));
    assert.ok(await reekoRoot.locator(".profile-image").evaluate(async img=>{try{await img.decode();return img.naturalWidth>0}catch{return false}}),"Reeko portrait must load");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),viewport.label+": Reeko horizontal overflow");
    const reekoTabs=reekoRoot.locator(".artist-dashboard-tabs");
    await reekoTabs.getByRole("button",{name:"Releases",exact:true}).click();
    assert.ok(await reekoRoot.locator("#artist-discography").isVisible());
    const featuredCard=reekoRoot.locator("#artist-discography .discography-card:visible").first();
    const cardArt=await featuredCard.locator(".discography-art").boundingBox();
    assert.ok(cardArt&&cardArt.width>0&&cardArt.height>=40,viewport.label+": Reeko release artwork");
    if(viewport.width>=1000&&viewport.height>=650){
      const layout=await reekoRoot.locator("#artist-discography").evaluate(panel=>{
        const bounds=panel.getBoundingClientRect();
        const cards=[...panel.querySelectorAll(".discography-card:not(.dashboard-release-offpage)")];
        return {pageHeight:document.documentElement.scrollHeight,viewportHeight:innerHeight,
          panelBottom:bounds.bottom, cards:cards.map(card=>{
            const c=card.getBoundingClientRect(), art=card.querySelector(".discography-art").getBoundingClientRect();
            const buttons=[...card.querySelectorAll(".discography-card-actions button,.discography-card-actions a")].map(b=>b.getBoundingClientRect().bottom);
            return {bottom:c.bottom,artHeight:art.height,actionsBottom:Math.max(...buttons)};
          })};
      });
      assert.ok(layout.pageHeight<=layout.viewportHeight+2,viewport.label+": Reeko desktop must fit");
      assert.ok(layout.cards.length>0&&layout.cards.every(c=>c.artHeight>=64&&c.actionsBottom<=c.bottom+1&&c.bottom<=layout.panelBottom+1),viewport.label+": no clipped artwork or actions "+JSON.stringify(layout));
    }
    await capture(page,viewport,"reeko");
    await reekoTabs.getByRole("button",{name:"Latest",exact:true}).click();
    const latestPlay=reekoRoot.locator(".latest-release-section [data-play-release]").first();
    await latestPlay.waitFor();
    const latestId=await latestPlay.getAttribute("data-play-release");
    assert.ok(latestId,"Latest release must have a verified video identifier");
    await latestPlay.click();
    await page.waitForFunction(id=>document.querySelector("#featured-release iframe")?.src.includes("/embed/"+id),latestId);
    await page.locator(".profile-now-playing [data-stop-player]").click();
    await reekoTabs.getByRole("button",{name:"Albums",exact:true}).click();
    assert.ok(await reekoRoot.locator("#artist-albums").isVisible());
    const fullAlbum=reekoRoot.locator('[data-play-album="VwLzUxVabSQ"]');
    await fullAlbum.waitFor();
    await fullAlbum.click();
    await page.waitForFunction(()=>document.querySelector("#featured-release iframe")?.src.includes("/embed/VwLzUxVabSQ"));
    await page.locator(".profile-now-playing [data-stop-player]").click();
    await reekoTabs.getByRole("button",{name:"About artist",exact:true}).click();
    assert.ok(await reekoRoot.locator(".profile-bio").isVisible());
    assert.match(await reekoRoot.locator(".profile-bio").textContent(),/Ride Wid Mi/);
    console.log("PASS: "+viewport.label+" Reeko premium profile, tabs, portrait, latest release and album player routing");
    await page.close();
  }
  for (const viewport of pages) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
    await page.goto(site + "/artists/dean-lawson/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.locator(".site-header.ngs-nav-ready").waitFor({ timeout: 12000 });

    const card = page.locator(".discography-card").first();
    const art = card.locator(".discography-art");
    const artBox = await art.boundingBox();
    const bodyBox = await card.locator(".discography-card-body").boundingBox();
    const frame = page.locator('#featured-release iframe[src*="y_gADQbXSho"]');
    assert.ok(artBox && artBox.width > 160 && artBox.height > 80, viewport.label + ": cover artwork must have visible dimensions");
    assert.ok(bodyBox && artBox.y + artBox.height <= bodyBox.y + 3, viewport.label + ": cover artwork cannot overlap song text");
    assert.equal(await art.evaluate(el => getComputedStyle(el).display), "block", viewport.label + ": artwork anchor must be a block");
    assert.ok(await frame.count(), viewport.label + ": embedded video must be present");
    assert.ok(await page.locator('script[src^="/site-metrics.js"]').count(), viewport.label + ": mobile navigation runtime must load");

    const actions = await card.locator(".discography-card-actions a").all();
    const bounds = await card.boundingBox();
    assert.ok(bounds, viewport.label + ": release card must have layout bounds");
    for (const action of actions) {
      const rect = await action.boundingBox();
      assert.ok(rect && rect.width > 75 && rect.height >= 38, viewport.label + ": buttons must have tappable dimensions");
      assert.ok(rect.x >= bounds.x - 2 && rect.x + rect.width <= bounds.x + bounds.width + 2,
        viewport.label + ": release buttons must fit inside the card");
    }

    if (viewport.width < 1200) {
      const menu = page.locator(".nav-toggle");
      assert.ok(await menu.isVisible(), viewport.label + ": hamburger navigation must be visible");
      await menu.click();
      assert.ok(await page.locator(".site-header.is-menu-open").count(), viewport.label + ": mobile navigation must open");
      await menu.click();
      assert.equal(await page.locator(".site-header.is-menu-open").count(), 0, viewport.label + ": mobile navigation must close");
    }

    await card.locator('a[href="#featured-release"]').first().click();
    assert.equal(new URL(page.url()).hash, "#featured-release", viewport.label + ": Play Here must reach embedded video");
    console.log("PASS: " + viewport.label + " (" + viewport.width + "px) artist artwork, navigation, buttons, and video");
    await page.goto(site + "/", { waitUntil: "domcontentloaded" });
    await page.locator("#dashAlbumSpotlight .ngs-album-link").waitFor();
    assert.equal(await page.locator(".dash-tile").count(), 6);
    assert.equal(await page.locator("#genres .genre").count(), 8);
    assert.equal(await page.locator("#music-catalogue").evaluate(el => el.open), false);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), viewport.label + ": homepage overflow");
    for (const tile of await page.locator(".dash-tile, .dash-division").all()) {
      const box = await tile.boundingBox();
      assert.ok(box && box.height >= 44 && box.width >= 44, "Tiles must have comfortable touch targets");
    }
    if (viewport.width >= 1000) { const layout = await page.evaluate(() => ({height:innerHeight,scrollHeight:document.documentElement.scrollHeight,footerBottom:document.querySelector(".site-footer").getBoundingClientRect().bottom,sections:[...document.querySelectorAll(".site-header,main > .hero,main > #genres,.site-footer")].map(el=>({name:el.className || el.id,height:el.getBoundingClientRect().height,top:el.getBoundingClientRect().top}))})); assert.ok(layout.scrollHeight <= layout.height + 2 && layout.footerBottom <= layout.height + 2, viewport.label + ": complete dashboard must fit without clipping " + JSON.stringify(layout)); }
    await page.waitForFunction(()=>!!window.NGS_METRICS);
    assert.equal(await page.locator("[data-ngs-conversion]").count(),0,"Homepage must not inject oversized conversion panel");
    assert.equal(await page.locator("#dash-social-title").textContent(),"CONNECT WITH NEXTGEN SESSIONS");
    const social=page.locator(".dash-quick .dash-social-grid a");
    assert.equal(await social.count(),3);
    for(const link of await social.all()){const bounds=await link.boundingBox();assert.ok(bounds&&bounds.height>=44&&bounds.width>=44,"Social touch target");assert.equal(await link.getAttribute("target"),"_blank");}
    assert.deepEqual(await social.evaluateAll(links=>links.map(a=>a.href)),["https://www.youtube.com/@NextGenSessions?sub_confirmation=1","https://www.tiktok.com/@nextgensessions","https://www.instagram.com/next.gensessions/"]);
    if(viewport.width>=680){const fit=await page.evaluate(()=>({height:innerHeight,scroll:document.documentElement.scrollHeight,social:document.querySelector(".dash-social").getBoundingClientRect().bottom,panel:document.querySelector(".dash-quick").getBoundingClientRect().bottom,footer:document.querySelector(".site-footer").getBoundingClientRect().bottom}));assert.ok(fit.scroll<=fit.height+2&&fit.footer<=fit.height+2&&fit.social<=fit.panel+1,viewport.label+": dashboard/social fit "+JSON.stringify(fit));}
    await capture(page, viewport, "homepage");
    const spotlightId=await page.locator("#dashAlbumSpotlight [data-album-id]").getAttribute("data-album-id");
    await page.locator("#dashAlbumSpotlight .ngs-album-link").click();
    const dock=page.locator(".ngs-docked-player:not([hidden])");
    await dock.locator("iframe").waitFor({state:"attached"});
    assert.ok((await dock.locator("iframe").getAttribute("src")).includes(spotlightId),"Spotlight must play the selected album");
    assert.equal(await page.locator("#music-catalogue").evaluate(el=>el.open),false,"Dock must not expand catalogue");
    await dock.locator(".ngs-shelf-close").click();
    assert.equal(await page.locator(".ngs-docked-player iframe").count(),0);
    // The legacy shelf is intentionally hidden on the new dashboard. Verify its deep-link
    // fallback separately; primary discovery uses the visible directory tiles.
    const catalogueLinks=await page.locator(".dash-tile").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));
    for(const href of ["/artists/","/releases/","/albums/","/mixes/"])assert.ok(catalogueLinks.includes(href),"Missing primary catalogue tile: "+href);
    assert.ok(await page.locator("#latestArtist").isVisible());
    const hero=await page.locator("main > .hero").boundingBox();
    const player=await page.locator("#latestVideoFrame").boundingBox();
    assert.ok(hero&&player&&Math.abs(player.width/player.height-16/9)<.03,"Latest player aspect ratio");
    await page.goto(site+"/#music-catalogue",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.getElementById("music-catalogue")?.open);
    const albumShelf=page.locator("#music-catalogue [data-ngs-albums]");
    assert.ok(await albumShelf.locator(".ngs-album-card").count()>=12);
    await albumShelf.locator(".ngs-album-play").first().click();
    await page.locator(".ngs-docked-player:not([hidden]) iframe").waitFor({state:"attached"});
    await page.locator(".ngs-docked-player .ngs-shelf-close").click();
    assert.equal(await page.locator(".ngs-docked-player iframe").count(),0);
    await page.goto(site + "/artists/", { waitUntil: "domcontentloaded" });
    await page.locator("#artistGenre").selectOption("us-drill");
    await page.locator('#artistRosterGrid a[href="/artists/brix-knox/"]').waitFor();
    assert.ok(await page.locator('#artistRosterGrid a[href="/artists/brix-knox/"]').count());
    await page.locator("#artistSearch").fill("no-such-artist-xyz");
    assert.ok(await page.locator(".roster-empty").isVisible());
    await page.locator("#artistReset").click();
    const rosterSeen=new Set();
    for(let i=0;i<100;i++){for(const href of await page.locator("#artistRosterGrid .artist-roster-card").evaluateAll(cards=>cards.map(c=>c.getAttribute("href"))))rosterSeen.add(href);
      const next=page.locator("#rosterNext");if(!(await next.isVisible())||await next.isDisabled())break;await next.click();}
    const rosterTotal=await page.evaluate(()=>window.NGS_ARTISTS.length);
    assert.equal(rosterSeen.size,rosterTotal,"Pagination must expose the full roster");
    const overflow = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth, viewport: window.innerWidth,
      elements: [...document.querySelectorAll("body *")].filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.right > window.innerWidth + 2 && getComputedStyle(el).visibility !== "hidden";
      }).slice(0, 12).map(el => ({tag:el.tagName, className:String(el.className), right:Math.round(el.getBoundingClientRect().right)}))
    }));
    assert.ok(overflow.width <= overflow.viewport + 2, viewport.label + ": artist directory overflow " + JSON.stringify(overflow));
    await page.goto(site + "/releases/", {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => document.querySelector("#releaseYear option[value='2026']") && document.querySelectorAll("#releaseArchiveGrid article").length > 0);
    const archiveWidth = await page.locator(".releases-page").boundingBox();
    const archiveColumns = await page.locator(".archive-grid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
    assert.ok(archiveWidth && archiveWidth.width >= viewport.width * .90, viewport.label + ": archive must use available screen width");
    assert.ok(archiveColumns>=2 && archiveColumns<=6,"Responsive archive columns");
    const firstPage=await page.locator("#releaseArchiveGrid article").evaluateAll(rows=>rows.map(x=>x.dataset.videoId));
    await page.locator("#loadMoreReleases").click();
    const secondPage=await page.locator("#releaseArchiveGrid article").evaluateAll(rows=>rows.map(x=>x.dataset.videoId));
    assert.ok(secondPage.length>0&&secondPage.every(id=>!firstPage.includes(id)),"Next page must show different releases");
    await page.locator("#prevReleases").click();
    assert.deepEqual(await page.locator("#releaseArchiveGrid article").evaluateAll(rows=>rows.map(x=>x.dataset.videoId)),firstPage);
    await page.locator('[data-filter="US Drill"]').click();
    assert.ok(await page.locator("#releaseArchiveGrid article").count() >= 1);
    assert.ok((await page.locator(".archive-release-genre").allTextContents()).every(x=>x==="US Drill"));
    await page.locator("#releaseSearch").fill("no-such-track-xyz");
    assert.ok(await page.locator("#releaseArchiveEmpty").isVisible());
    await page.locator("#clearReleaseFilters").click();
    await page.locator("#releaseYear").selectOption("2026");
    await page.locator("#releaseSort").selectOption("oldest");
    assert.ok(await page.locator("#releaseArchiveGrid article").count() > 0);
    await page.locator("[data-archive-play]").first().click();
    assert.equal(await page.locator(".archive-release-player").count(),1);
    await page.locator("[data-archive-play]").first().click();
    assert.equal(await page.locator(".archive-release-player").count(),1);
    await page.locator("[data-archive-close]").click();
    assert.equal(await page.locator(".archive-release-player").count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+2),viewport.label+": archive overflow");
    await page.goto(site + "/genres/dancehall/", {waitUntil:"domcontentloaded"});
    const division = page.locator(".ngs-division-2027");
    await division.waitFor();
    assert.equal(await division.locator(".genre-viewport-tabs button").count() >= 3,true);
    assert.equal(await division.locator(".division-project").count(),2);
    const expected = await page.evaluate(async () => {
      const [r,a,m] = await Promise.all(["releases","albums","mixes"].map(async key => (await (await fetch("/"+key+".json")).json())[key]));
      const latest = items => items.filter(x=>Date.parse(x.published)<=Date.now()).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published))[0];
      return {release:r.find(x=>x.group==="Dancehall"),album:latest(a.filter(x=>/\bdancehall\b/i.test(x.rawTitle||"")&&x.albumTitle&&x.artist)),mix:latest(m.filter(x=>x.collection==="dancehall"))};
    });
    assert.ok(expected.release && expected.album && expected.mix, "Published Dancehall catalogue fixtures must exist");
    await page.waitForFunction(x=>document.querySelector("[data-division-album-title]").textContent===x.album.albumTitle && document.querySelector("[data-division-mix-title]").textContent===x.mix.title && document.querySelector("[data-genre-latest-link]").getAttribute("href")===x.release.url,expected);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),viewport.label+": Dancehall overflow");
    assert.equal(await division.locator(".genre-release-card").count(),Number(await division.locator("[data-hub-release-count]").textContent()));
    assert.equal(await division.locator(".genre-artist-card").count(),Number(await division.locator("[data-hub-artist-count]").textContent()));
    for(const tile of await division.locator(".genre-viewport-tabs button").all()){const b=await tile.boundingBox();assert.ok(b&&b.height>=30&&b.width>=36);}
    await capture(page, viewport, "dancehall");
    await division.getByRole("button",{name:"Artists",exact:true}).click();
    assert.ok(await division.locator('[aria-labelledby="genre-artists-title"]').isVisible());
    if(viewport.width===390){
      const albums = await page.evaluate(async()=> (await (await fetch("/albums.json")).json()).albums);
      const recent = {...expected.album,id:"TestAlbum01",albumTitle:"QA published album",published:new Date(Date.now()-60000).toISOString()};
      const future = {...recent,id:"TestAlbum02",albumTitle:"QA unpublished album",published:new Date(Date.now()+86400000).toISOString()};
      await page.route("**/albums.json",route=>route.fulfill({json:{albums:[future,recent,...albums]}}));
      await page.goto(site+"/genres/dancehall/",{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>document.querySelector("[data-division-album-title]").textContent==="QA published album");
      assert.ok(!(await division.locator("[data-division-album-title]").textContent()).includes("unpublished"));
      await page.unroute("**/albums.json");
      await page.goto(site+"/genres/dancehall/",{waitUntil:"domcontentloaded"});
      await page.waitForFunction(title=>document.querySelector("[data-division-album-title]").textContent===title,expected.album.albumTitle);
    }
    console.log("PASS: "+viewport.label+" Dancehall layout, catalogue and navigation");
    // Verify every upgraded division, preserving the real catalogue and route targets.
    for (const slug of ["hip-hop-g-funk","uk-rap-grime","reggae-lovers-rock","rnb-soul","us-drill","pop","global-sounds"]) {
      await page.goto(site+"/genres/"+slug+"/",{waitUntil:"domcontentloaded"});
      const hub=page.locator(".ngs-division-2027");
      await hub.waitFor();
      assert.equal(await hub.locator(".genre-viewport-tabs button").count() >= 3,true,slug+": four discovery tiles");
      const catalogue=await page.evaluate(async()=> (await (await fetch("/releases.json")).json()).releases);
      const groups={"hip-hop-g-funk":["Hip-Hop / G-Funk"],"uk-rap-grime":["UK Rap & Grime"],"reggae-lovers-rock":["Reggae","Lovers Rock"],"rnb-soul":["R&B & Soul"],"us-drill":["US Drill"],pop:["Pop"],"global-sounds":["Asian","Arabic","Late Night Afro","Late Night Vibes"]};
      const items=catalogue.filter(x=>groups[slug].includes(x.group));
      assert.ok(items.length,slug+": published catalogue exists");
      await page.waitForFunction(x=>document.querySelector("[data-hub-release-count]").textContent===String(x.length)&&document.querySelector("[data-genre-latest-link]").getAttribute("href")===x[0].url,items);
      assert.equal(await hub.locator(".genre-release-card").count(),items.length);
      assert.equal(await hub.locator(".genre-artist-card").count(),Number(await hub.locator("[data-hub-artist-count]").textContent()));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),viewport.label+": "+slug+" horizontal overflow");
      const spots={"hip-hop-g-funk":2,"uk-rap-grime":2,"reggae-lovers-rock":1,"rnb-soul":1,"us-drill":0,pop:0,"global-sounds":1};
      assert.equal(await hub.locator(".division-project").count(),spots[slug]);
      for(const tile of await hub.locator(".genre-viewport-tabs button").all()){const b=await tile.boundingBox();assert.ok(b&&b.height>=30&&b.width>=36,slug+": touch target");}
      await hub.getByRole("button",{name:"Artists",exact:true}).click();
      assert.ok(await hub.locator('[aria-labelledby="genre-artists-title"]').isVisible());
      console.log("PASS: "+viewport.label+" "+slug+" catalogue, layout and navigation");
    }
    await page.goto(site+"/library/",{waitUntil:"domcontentloaded"});
    const library=page.locator("#listening-library");
    await library.waitFor();
    const recent=library.locator("[data-library-recent] .library-item");
    await recent.first().waitFor();
    assert.ok(await recent.count()>=2,"Actual previous player openings must populate library");
    const first=await recent.nth(0).getAttribute("data-library-id"), second=await recent.nth(1).getAttribute("data-library-id");
    await recent.nth(0).getByRole("button",{name:"♡ Save",exact:true}).click();
    await recent.nth(0).getByRole("button",{name:"+ Queue",exact:true}).click();
    await recent.nth(1).getByRole("button",{name:"+ Queue",exact:true}).click();
    const queue=library.locator("[data-library-queue] .library-item");
    assert.equal(await queue.count(),2);
    await queue.nth(1).getByRole("button",{name:"Move up",exact:true}).click();
    assert.equal(await queue.first().getAttribute("data-library-id"),second);
    await page.reload({waitUntil:"domcontentloaded"});
    await queue.first().waitFor();
    assert.equal(await queue.first().getAttribute("data-library-id"),second);
    assert.equal(await library.locator("[data-library-favorites] .library-item").first().getAttribute("data-library-id"),first);
    await library.locator("[data-play-next]").click();
    assert.equal(await queue.count(),1);
    assert.equal(await library.locator("[data-library-frame] iframe").count(),1);
    assert.ok((await library.locator("[data-library-frame] iframe").getAttribute("src")).includes("/embed/"+second+"?"));
    await library.locator("[data-close-player]").click();
    assert.equal(await library.locator("[data-library-frame] iframe").count(),0);
    page.on("dialog",dialog=>dialog.accept());
    await library.locator("[data-clear-recent]").click();
    assert.equal(await recent.count(),0);
    assert.equal(await queue.count(),1);
    await library.locator('[data-library-tab="favorites"]').click();
    await library.locator("[data-clear-favorites]").click();
    await library.locator('[data-library-tab="queue"]').click();
    await library.locator("[data-clear-queue]").click();
    assert.equal(await queue.count(),0);
    assert.ok(await library.locator("[data-play-next]").isDisabled());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),viewport.label+": library overflow");
    console.log("PASS: "+viewport.label+" library history, favourites, queue, persistence and player");

    // Check default dashboards independently of the interaction tests.
    for(const [route,marker] of [
      ["/","main"],["/about/","main"],["/artists/","#artistRosterGrid"],["/artists/alia-bleu/","main"],["/releases/","#releaseArchiveGrid"],["/releases/rudii-marka-top-shotta/","main"],["/albums/",".ngs-album-grid"],["/albums/view/?id=pX8KaEWxzRU","main.ngs-album-view"],["/genres/",".genre-hub-grid"],["/genres/dancehall/",".genre-viewport-tabs"],["/mixes/",".mix-grid"],["/mixes/dancehall-mashups/","main.mix-detail-page"],["/library/","#listening-library"],["/search/","#siteSearchInput"],["/submit.html",".dm-grid"]
    ]){
      await page.goto(site+route,{waitUntil:"domcontentloaded"});
      await page.locator(marker).first().waitFor({state:"visible"});
      await page.evaluate(()=>document.fonts.ready);
      const layout=await page.evaluate(()=>({w:innerWidth,h:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,footer:document.querySelector(".site-footer")?.getBoundingClientRect().bottom}));
      assert.ok(layout.sw<=layout.w+2,route+" horizontal overflow "+JSON.stringify(layout));
      if(viewport.width>=680&&viewport.height>=480)assert.ok(layout.sh<=layout.h+2&&layout.footer<=layout.h+2,route+" document must fit "+JSON.stringify(layout));
      console.log("PASS: viewport "+viewport.label+" "+route);
    }
    await page.goto(site+"/search/?q=dancehall",{waitUntil:"domcontentloaded"});
    await page.locator(".search-page-grid .search-result-row").first().waitFor();
    const firstSearch=await page.locator(".search-result-row [data-search-result]").evaluateAll(nodes=>nodes.map(n=>n.href));
    const searchNext=page.locator(".functional-pager button").last();
    if(await searchNext.isVisible()&&!(await searchNext.isDisabled())){await searchNext.click();const secondSearch=await page.locator(".search-result-row [data-search-result]").evaluateAll(nodes=>nodes.map(n=>n.href));assert.notDeepEqual(secondSearch,firstSearch,"Search pagination must change results");}

    await page.close();
  }
} finally {
  await browser.close();
}
