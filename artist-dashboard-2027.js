(() => {
  "use strict";
  const root=document.getElementById("artistProfile");
  if(!root || !root.querySelector(".profile-hero") || !root.querySelector("#featured-release")) return;
  const body=document.body;
  const nav=document.createElement("nav");
  nav.className="artist-dashboard-tabs";
  nav.setAttribute("aria-label","Artist sections");
  const state={active:"releases",page:0,size:4};
  let raf=0;
  function sections(){
    return Array.from(root.children).filter(e=>e.matches("section"));
  }
  function classify(e){
    if(e.matches(".profile-hero,#featured-release"))return "";
    if(e.matches("#artist-discography"))return "releases";
    if(e.matches("#artist-albums,.album-section"))return "albums";
    if(e.matches(".latest-release-section,#latest-release"))return "latest";
    if(e.querySelector(".profile-bio,.profile-related"))return "about";
    return "more";
  }
  const labels={releases:"Releases",albums:"Albums",latest:"Latest",about:"About artist",more:"More"};
  const order=["releases","albums","latest","about","more"];
  function activate(key){
    state.active=key;state.page=0;refresh();
    const panel=sections().find(e=>classify(e)===key);
    if(panel)panel.scrollTop=0;
  }
  nav.addEventListener("click",e=>{
    const button=e.target.closest("button[data-profile-tab]");
    if(button)activate(button.dataset.profileTab);
  });
  const pager=document.createElement("div");
  pager.className="artist-dashboard-pagination";
  pager.innerHTML='<button type="button" data-step="-1" aria-label="Previous releases">‹ Previous</button><span aria-live="polite"></span><button type="button" data-step="1" aria-label="Next releases">Next ›</button>';
  pager.addEventListener("click",e=>{
    const button=e.target.closest("button[data-step]");
    if(!button)return;
    state.page+=Number(button.dataset.step);refresh();
  });
  function refresh(){
    const hero=root.querySelector(".profile-hero"), featured=root.querySelector("#featured-release");
    if(!hero||!featured)return;
    const list=sections();
    const groups=order.filter(k=>list.some(e=>classify(e)===k));
    if(!groups.includes(state.active))state.active=groups[0]||"releases";
    if(nav.parentNode!==root)root.append(nav);
    const key=groups.join("|");
    if(nav.dataset.keys!==key){
      nav.dataset.keys=key;nav.replaceChildren(...groups.map(k=>{
        const b=document.createElement("button");b.type="button";b.dataset.profileTab=k;b.textContent=labels[k];return b;
      }));
    }
    nav.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.profileTab===state.active)));
    list.forEach(e=>{
      const k=classify(e);
      if(k)e.dataset.dashboardPanel=k;
      if(k)e.classList.toggle("dashboard-panel-inactive",k!==state.active || (k==="more" && e!==list.find(item=>classify(item)==="more")));
    });
    const grid=root.querySelector("#artist-discography .discography-grid");
    if(grid){
      const cards=Array.from(grid.children).filter(e=>e.matches(".discography-card"));
      const width=root.clientWidth;
      const size=grid.classList.contains("is-compact")?2:width>=1250?5:width>=980?4:width>=660?3:2;
      if(state.size!==size){state.page=0;state.size=size;}
      const pages=Math.max(1,Math.ceil(cards.length/size));
      state.page=Math.max(0,Math.min(state.page,pages-1));
      cards.forEach((c,i)=>c.classList.toggle("dashboard-release-offpage",i<state.page*size||i>=(state.page+1)*size));
      grid.style.setProperty("--dashboard-columns",String(size));
      if(pager.parentNode!==grid.parentNode)grid.after(pager);
      pager.hidden=pages<=1;
      const status=cards.length? (state.page+1)+" / "+pages+" · "+cards.length+" releases":"";
      if(pager.querySelector("span").textContent!==status)pager.querySelector("span").textContent=status;
      pager.querySelector('[data-step="-1"]').disabled=state.page===0;
      pager.querySelector('[data-step="1"]').disabled=state.page>=pages-1;
    }
    const sideLink=featured.querySelector(".profile-side-panel [data-featured-link]");
    const copy=featured.querySelector(".profile-video-copy");
    if(sideLink&&copy&&!copy.contains(sideLink))copy.append(sideLink);
    // The conversion panel sits outside main. Its social destinations are
    // already in the global footer; keep the panel accessible under More.
    const conversion=document.querySelector("body > [data-ngs-conversion]");
    if(conversion){
      let more=root.querySelector(".dashboard-conversion-panel");
      if(!more){more=document.createElement("section");more.className="profile-section dashboard-conversion-panel";root.append(more);}
      const firstMore=sections().find(e=>classify(e)==="more" && e!==more);
      if(firstMore){firstMore.append(conversion);more.remove();}else more.append(conversion);
    }
    body.classList.add("ngs-artist-dashboard");
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;refresh();});}
  // Existing links and player handlers remain intact. Reveal their target
  // before default anchor navigation; do not intercept playback.
  function revealHash(){
    let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
    if(!id)return;
    const target=document.getElementById(id);
    const section=target?.closest("#artistProfile > section");
    const key=section&&classify(section);
    if(key)activate(key);
  }
  root.addEventListener("click",e=>{
    const a=e.target.closest('a[href^="#"]');
    if(!a)return;
    const target=document.getElementById(a.getAttribute("href").slice(1));
    const section=target?.closest("#artistProfile > section");
    const key=section&&classify(section);
    if(key)activate(key);
  },true);
  window.addEventListener("hashchange",revealHash);
  window.addEventListener("resize",schedule,{passive:true});
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
  new MutationObserver(schedule).observe(body,{childList:true});
  refresh();revealHash();
})();
