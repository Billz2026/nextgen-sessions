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
    if (!button) return;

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
  const playLink=hero.querySelector('.button-row a[href*="youtube.com/watch"]');
  if(playLink){
    const play=document.createElement("button");
    play.type="button";play.className="button button-primary release-dashboard-play";
    play.textContent="Play here";
    play.addEventListener("click",()=>{
      const poster=video.querySelector("[data-release-play]");
      if(poster)poster.click();
      else video.querySelector("iframe")?.focus();
    });
    playLink.classList.remove("button-primary");playLink.classList.add("button-secondary");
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
