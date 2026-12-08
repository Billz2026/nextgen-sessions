(function () {
  "use strict";

  if (!document.querySelector('script[src="/site-metrics.js"]')) {
    const metrics = document.createElement("script");
    metrics.src = "/site-metrics.js";
    metrics.async = true;
    document.head.append(metrics);
  }

  document.querySelectorAll("[data-release-player]").forEach(player => {
    const button = player.querySelector("[data-release-play]");
    if (!button) {
      const frame = player.querySelector("iframe[data-watch-pilot]");
      if (!frame) return;
      let recorded = false;
      const init = () => {
        if (!window.YT?.Player) return;
        const api = new YT.Player(frame, {events: {
          onReady: () => { player.watchPilotApi = api; },
          onStateChange: event => {
            if (event.data !== YT.PlayerState.PLAYING || recorded) return;
            recorded = true;
            import("/listening-library.js").then(m=>m.recordListening({id:player.dataset.videoId,title:frame.title})).catch(()=>{});
          }
        }});
      };
      if (window.YT?.Player) init();
      else {
        const previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { if (typeof previous === "function") previous(); init(); };
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.append(script);
      }
      return;
    }

    button.addEventListener("click", () => {
      const videoId = String(player.dataset.videoId || "").trim();
      if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;

      const frame = document.createElement("iframe");
      frame.title = player.dataset.videoTitle || "NextGen Sessions release";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      frame.allowFullscreen = true;
      frame.src = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&autoplay=1`;
      player.replaceChildren(frame);
      import("/listening-library.js").then(m=>m.recordListening({id:videoId,title:frame.title})).catch(()=>{});
    }, { once: true });
  });
})();
/* Shared release dashboard: enhance existing markup without replacing playback,
   editorial content, metadata, chronology, or links. */
(() => {
  "use strict";
  const root=document.querySelector("main.release-detail-page");
  const video=root?.querySelector(".release-video-section");
  const hero=root?.querySelector(".release-detail-hero");
  if(!root||!video||!hero||root.dataset.dashboardReady)return;
  const body=document.body;
  const tabs=document.createElement("nav");
  tabs.className="release-dashboard-tabs";
  tabs.setAttribute("aria-label","Release information");
  const panels=[];
  const about=root.querySelector(".release-editorial");
  const related=root.querySelector(".release-related");
  const chronology=root.querySelector(".release-chronology");
  function add(label,node){
    if(!node)return;
    const panel=document.createElement("section");
    panel.className="release-dashboard-panel";
    panel.id="release-dashboard-panel-"+panels.length;
    panel.setAttribute("aria-label",label);
    node.before(panel);panel.append(node);
    const button=document.createElement("button");
    button.type="button";button.textContent=label;
    button.setAttribute("aria-controls",panel.id);
    button.addEventListener("click",()=>activate(panel));
    tabs.append(button);panels.push({panel,button});
  }
  function activate(target){
    panels.forEach(({panel,button})=>{
      panel.hidden=panel!==target;
      button.setAttribute("aria-pressed",String(panel===target));
    });
    target.scrollTop=0;
  }
  if(related){
    // The three existing discovery groups are separate compact views.
    const subs=Array.from(related.querySelectorAll(":scope > .release-related-subsection"));
    subs.forEach((node,i)=>{related.after(node);node.dataset.dashboardLabel=node.hasAttribute("data-related-artists")?"Related artists":"Same genre";});
    add("More releases",related);
    subs.forEach(node=>add(node.dataset.dashboardLabel,node));
  }
  add("About release",about);
  add("Release navigation",chronology);
  if(!panels.length)return;
  root.append(tabs);
  const back=root.querySelector(":scope > .profile-back");
  if(back)hero.querySelector(".release-detail-copy")?.prepend(back);
  // The video poster already provides the same artwork; avoid a duplicate
  // full-size thumbnail while retaining the source image for fallback/SEO.
  root.dataset.dashboardReady="true";
  body.classList.add("ngs-release-dashboard");
  const cover=hero.querySelector(".release-detail-art img");
  if(cover){const glow=()=>hero.style.setProperty("--release-art","url("+JSON.stringify(cover.currentSrc||cover.src)+")");cover.addEventListener("load",glow);glow();}
  const player=video.querySelector("[data-release-player]");
  const actions=hero.querySelector(".button-row");
  const status=document.createElement("p");status.className="release-status";status.setAttribute("role","status");actions?.after(status);
  if(actions&&player){
    const id=player.dataset.videoId;
    const save=document.createElement("button");save.type="button";save.className="button button-secondary";save.textContent="♡ Save";save.disabled=true;actions.append(save);
    import("/listening-library.js").then(m=>{const paint=()=>{const saved=m.isFavourite(id);save.textContent=saved?"♥ Saved":"♡ Save";save.setAttribute("aria-pressed",String(saved));};paint();save.disabled=false;save.onclick=()=>{const state=m.toggleFavourite({id,title:player.dataset.videoTitle});paint();status.textContent=state===null?"Library unavailable":state?"Saved to My Library":"Removed from My Library";};}).catch(()=>{save.title="Library unavailable";});
    const share=document.createElement("button");share.type="button";share.className="button button-secondary";share.textContent="↗ Share";actions.append(share);
    share.onclick=async()=>{const url=location.origin+location.pathname;try{if(navigator.share)await navigator.share({title:document.title,url});else{await navigator.clipboard.writeText(url);status.textContent="Release link copied";}}catch(e){if(e.name!=="AbortError")status.textContent=url;}};
  }
  function rankRelated(items,current,preferred=[],now=Date.now()){
 const norm=v=>String(v||"").normalize("NFKC").trim().toLowerCase();
 const valid=x=>x&&/^[A-Za-z0-9_-]{11}$/.test(x.id)&&/^\/releases\/[a-z0-9-]+\/$/.test(x.url)&&x.contentType==="full-release"&&Number.isFinite(Date.parse(x.published))&&Date.parse(x.published)<=now&&x.artist&&x.title&&x.group;
 const credits=x=>new Set([norm(x.artist),...String(x.rawTitle||"").split(/\s[-–—]\s/)[0].split(/\s+(?:x|feat\.?|ft\.?|with)\s+|\s*&\s*/i).map(norm)].filter(Boolean));
 const currentCredits=credits(current),shared=x=>[...credits(x)].some(a=>currentCredits.has(a));
 const seenIds=new Set([current.id]),seenUrls=new Set([current.url]);
 const candidates=items.filter(valid).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published)||a.id.localeCompare(b.id)).filter(x=>{if(seenIds.has(x.id)||seenUrls.has(x.url))return false;seenIds.add(x.id);seenUrls.add(x.url);return true;});
 const related=new Set(preferred.map(norm));
 const same=candidates.filter(shared).sort((a,b)=>Number(norm(b.artist)===norm(current.artist))-Number(norm(a.artist)===norm(current.artist))||Date.parse(b.published)-Date.parse(a.published)).slice(0,3);
 const peers=candidates.filter(x=>!shared(x)&&norm(x.group)===norm(current.group)).sort((a,b)=>Number(related.has(norm(b.artist)))-Number(related.has(norm(a.artist)))||Date.parse(b.published)-Date.parse(a.published));
 const diverse=[],artists=new Set();for(const x of peers){const key=norm(x.artist);if(artists.has(key))continue;artists.add(key);diverse.push(x);if(diverse.length===3)break;}
 return {same,diverse};
}
  fetch("/releases.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("Catalogue unavailable");return r.json();}).then(data=>{
    if(data.source!=="curated-youtube-playlists"||!Array.isArray(data.releases))return;
    const current=data.releases.find(x=>x.id===player?.dataset.videoId);
    if(current){
      const preferred=[...root.querySelectorAll('[data-related-artists] .release-related-card strong')].map(el=>el.textContent);
      const ranked=rankRelated(data.releases,current,preferred);
      function fill(section,items,reason){
        const grid=section?.querySelector(".release-related-grid");if(!grid)return;
        if(!items.length){const a=document.createElement("a");a.className="release-related-card";a.href="/releases/";const title=document.createElement("strong");title.textContent="Explore all releases";a.append(title);grid.replaceChildren(a);return;}
        const cards=items.map(item=>{const a=document.createElement("a");a.className="release-related-card";a.href=item.url;const label=document.createElement("span");label.textContent=reason(item);const title=document.createElement("strong");title.textContent=item.title;const artist=document.createElement("small");artist.textContent=item.artist;a.append(label,title,artist);return a;});
        grid.replaceChildren(...cards);
      }
      fill(related,ranked.same,x=>x.artist.toLowerCase()===current.artist.toLowerCase()?"Same artist":"Shared artist credit");
      const peerPanel=panels.find(x=>x.button.textContent==="Same genre")?.panel.querySelector(".release-related-subsection");
      fill(peerPanel,ranked.diverse,x=>x.group);
    }
    const map=new Map(data.releases.map(r=>[r.url,r]));for(const card of root.querySelectorAll(".release-related-card")){const item=map.get(card.getAttribute("href"));if(!item||!/^[A-Za-z0-9_-]{11}$/.test(item.id))continue;const img=document.createElement("img");img.alt="";img.loading="lazy";img.src="/api/release-image?id="+encodeURIComponent(item.id)+"&size=card";img.onerror=()=>{img.remove();card.classList.remove("has-art");};card.prepend(img);card.classList.add("has-art");}}).catch(()=>{});
  const playLink=hero.querySelector('.button-row a[href*="youtube.com/watch"]');
  if(playLink){
    const play=document.createElement("button");
    play.type="button";play.className="button button-primary release-dashboard-play";
    play.textContent=player?.querySelector("[data-watch-pilot]")?"▶ Watch release":"▶ Play release";
    play.addEventListener("click",()=>{
      const poster=video.querySelector("[data-release-play]");
      if(poster)poster.click();
      else if (player?.watchPilotApi) player.watchPilotApi.playVideo();
      else video.querySelector("iframe")?.focus();
    });
    playLink.classList.remove("button-primary");playLink.classList.add("button-secondary");
    playLink.textContent="YouTube ↗";
    playLink.before(play);
  }
  function moveConversion(){
    const node=document.querySelector("body > [data-ngs-conversion]");
    if(!node)return;
    add("Explore NextGen",node);
    // add() places the wrapper at the old position, outside main.
    const last=panels[panels.length-1].panel;
    root.append(last);last.hidden=true;
    panels[panels.length-1].button.setAttribute("aria-pressed","false");
  }
  activate(panels[0].panel);
  moveConversion();
  new MutationObserver(moveConversion).observe(body,{childList:true});
  function revealHash(){
    const target=document.getElementById(location.hash.slice(1));
    const entry=panels.find(({panel})=>target&&panel.contains(target));
    if(entry)activate(entry.panel);
  }
  window.addEventListener("hashchange",revealHash);revealHash();
})();
