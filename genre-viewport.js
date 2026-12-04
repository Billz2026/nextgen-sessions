(()=>{
"use strict";
const root=document.querySelector("main[data-genre-slug].ngs-division-2027");
if(!root||root.dataset.viewportReady)return;
const hero=root.querySelector(".genre-hub-hero"),release=root.querySelector('[aria-labelledby="genre-releases-title"]'),artists=root.querySelector('[aria-labelledby="genre-artists-title"]');
if(!hero||!release||!artists)return;
const nav=document.createElement("nav");nav.className="genre-viewport-tabs";nav.setAttribute("aria-label","Genre catalogue");
const workspace=document.createElement("div");workspace.className="genre-viewport-workspace";
const views=[];
function add(label,node,gridSelector,cardSelector){
 if(!node)return;
 const panel=document.createElement("div");panel.className="genre-viewport-panel";panel.id="genre-view-"+views.length;
 const button=document.createElement("button");button.type="button";button.textContent=label;button.setAttribute("aria-controls",panel.id);
 panel.append(node);workspace.append(panel);nav.append(button);
 const view={panel,button,node,grid: gridSelector?node.querySelector(gridSelector):null,cardSelector,page:0,size:4};views.push(view);
 button.onclick=()=>activate(view);
 if(view.grid){
 const pager=document.createElement("nav");pager.className="genre-viewport-pager";pager.setAttribute("aria-label",label+" pages");
 const prev=document.createElement("button"),next=document.createElement("button"),status=document.createElement("span");prev.type=next.type="button";prev.textContent="‹ Previous";next.textContent="Next ›";status.setAttribute("aria-live","polite");pager.append(prev,status,next);panel.append(pager);Object.assign(view,{pager,prev,next,status});
 prev.onclick=()=>{view.page--;render(view)};next.onclick=()=>{view.page++;render(view)};
 new MutationObserver(()=>{fit(view)}).observe(view.grid,{childList:true});
 }
 return view;
}
function render(v){
 if(!v.grid)return;
 const cards=Array.from(v.grid.querySelectorAll(":scope > "+v.cardSelector));
 const total=Math.max(1,Math.ceil(cards.length/v.size));v.page=Math.max(0,Math.min(v.page,total-1));
 cards.forEach((c,i)=>{c.hidden=i<v.page*v.size||i>=(v.page+1)*v.size});
 v.prev.disabled=v.page===0;v.next.disabled=v.page===total-1;v.pager.hidden=total<=1;
 const status=cards.length?(v.page*v.size+1)+"–"+Math.min((v.page+1)*v.size,cards.length)+" of "+cards.length:"";
 if(v.status.textContent!==status)v.status.textContent=status;
}
function fit(v){
 if(!v.grid)return;
 const old=v.size,compact=matchMedia("(min-width:1000px) and (min-height:650px)").matches;
 const columns=innerWidth>=1100?4:2;
 v.grid.style.setProperty("--genre-columns",String(columns));
 if(compact&&!v.panel.hidden){
  const style=getComputedStyle(v.grid), gap=parseFloat(style.rowGap)||0;
  const actualColumns=style.gridTemplateColumns.split(/\s+/).filter(Boolean).length||columns;
  const row=parseFloat(style.gridAutoRows)||92;
  const height=v.grid.clientHeight-(parseFloat(style.paddingTop)||0)-(parseFloat(style.paddingBottom)||0);
  v.size=actualColumns*Math.max(1,Math.floor((height+gap+0.5)/(row+gap)));
 }else if(!compact)v.size=6;
 if(old!==v.size)v.page=Math.floor(v.page*old/v.size);render(v);
}
function activate(v){views.forEach(x=>{x.panel.hidden=x!==v;x.button.setAttribute("aria-pressed",String(x===v))});fit(v);}
add("Releases",release,"[data-genre-release-grid]",".genre-release-card");
add("Artists",artists,"[data-genre-artist-grid]",".genre-artist-card");
const projects=root.querySelector(".division-spotlights");
if(projects){
 const album=projects.querySelector("[data-division-album-title]")?.closest(".division-project");
 const mix=projects.querySelector("[data-division-mix-title]")?.closest(".division-project");
 if(album)add("Albums",album);
 if(mix&&mix!==album)add("Mixes",mix);
 if(projects.children.length)add("Projects",projects);else projects.remove();
}
add("About",root.querySelector("[data-search-growth]"));
add("Related genres",root.querySelector('[aria-labelledby="related-genres-title"]'));
const quick=root.querySelector(".division-quick");
if(quick){
 quick.querySelectorAll('a[href^="#"]').forEach(link=>{
  const id=link.getAttribute("href").slice(1),target=document.getElementById(id);
  const view=views.find(v=>target&&v.node.contains(target));
  if(view)link.addEventListener("click",e=>{e.preventDefault();activate(view)});
 });
 // Keep external catalogue shortcuts in the tab bar, not a second row.
 quick.querySelectorAll('a:not([href^="#"])').forEach(link=>{const a=document.createElement("a");a.href=link.href;a.textContent=link.querySelector("strong")?.textContent||link.textContent.trim();a.className="genre-viewport-link";nav.append(a)});
 quick.remove();
}
const back=root.querySelector(".genre-back");if(back)hero.querySelector(".genre-hub-copy")?.prepend(back);
root.append(nav,workspace);
const art=document.createElement("script");art.src="/genre-master-art.js?v=1";document.head.append(art);
root.dataset.viewportReady="true";document.body.classList.add("ngs-genre-viewport");
activate(views[0]);
function reveal(){const target=document.getElementById(location.hash.slice(1));const view=views.find(v=>target&&v.node.contains(target));if(view)activate(view);}
window.addEventListener("hashchange",reveal);reveal();
window.addEventListener("resize",()=>views.filter(v=>!v.panel.hidden).forEach(fit),{passive:true});
if(typeof ResizeObserver==="function"){const observer=new ResizeObserver(()=>views.filter(v=>!v.panel.hidden).forEach(fit));observer.observe(workspace);views.forEach(v=>{if(v.grid)observer.observe(v.grid)});}
})();
