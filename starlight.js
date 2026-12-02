(() => {
"use strict";
const body=document.body;
if(!body || !document.querySelector("main") || /^\/ops(?:\/|$)/.test(location.pathname))return;
const home=body.classList.contains("ngs-dashboard-2027");
if(body.dataset.ngsStarlightReady)return;
const narrow=matchMedia("(max-width:679px)").matches;
function makeField(parent,cls){
 const el=document.createElement("div");
 el.className=cls;el.setAttribute("aria-hidden","true");parent.prepend(el);return el;
}
let seed=271828;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const range=(a,b)=>a+(b-a)*random();
function fill(field,count,position,driftScale=1){
 const fragment=document.createDocumentFragment();
 for(let i=0;i<count;i++){
 const star=document.createElement("span"),hero=i%7===0;
 star.className="ngs-star"+(hero?" ngs-star--hero":"");
 const [x,y]=position(i);
 star.style.left=x.toFixed(3)+"%";star.style.top=y.toFixed(3)+"%";
 const vars={"--size":(hero?range(2.3,3):range(1.25,2.05)).toFixed(2)+"px","--tone":hero?"#fff6e2":i%3?"#f6d48b":"#fff0cc","--base":range(.56,.84).toFixed(2),"--peak":range(.94,1).toFixed(2),"--twinkle":range(1.6,3.6).toFixed(2)+"s","--phase":range(-6,0).toFixed(2)+"s","--drift":range(3.4,6.4).toFixed(2)+"s","--offset":range(-9,0).toFixed(2)+"s","--dx":(range(-14,14)*driftScale).toFixed(2)+"px","--dy":(-range(20,52)*driftScale).toFixed(2)+"px"};
 for(const [key,value] of Object.entries(vars))star.style.setProperty(key,value);
 fragment.append(star);
 }
 field.append(fragment);
}
if(home){
 const edge=document.querySelector(".ngs-starlight"),album=document.querySelector(".dash-album>.ngs-panel-stars"),quick=document.querySelector(".dash-quick>.ngs-panel-stars");
 if(!edge||!album||!quick||edge.dataset.ready)return;
 fill(edge,narrow?28:48,i=>[i%2?range(.2,1.2):range(98.8,99.8),range(12,96)],.65);
 fill(album,narrow?40:88,()=>[range(41,97),range(7,96)],1);
 fill(quick,narrow?20:34,i=>i%3===0?[range(3,97),range(1,8)]:i%3===1?[range(3,97),range(72,80)]:[i%2?range(32,34):range(65,67),range(17,70)],.6);
 edge.dataset.ready="1";
}else{
 body.classList.add("ngs-starlight-public");
 const edge=makeField(body,"ngs-starlight-global");
 fill(edge,narrow?28:64,i=>i%3===0?[range(1,99),range(9,95)]:[i%2?range(.3,3):range(97,99.7),range(9,96)],.65);
 // One non-interactive decorative background per major header/panel.
 // Never attach to playback, artwork, forms or individual cards.
 const candidates=[...document.querySelectorAll("main :is(.profile-hero,.release-detail-hero,.mix-detail-hero,.genre-hub-hero,.ngs-view-hero,.releases-hero,.ngs-album-heading,.genre-index-hero,.mixes-hero,.library-heading,.site-search-hero,.submit-intro,.about-panel)")].filter(el=>!el.closest("form")&&el.getBoundingClientRect().height>=36).slice(0,2);
 for(const panel of candidates){
  panel.classList.add("ngs-starlight-surface");
  const field=makeField(panel,"ngs-starlight-interior");
  fill(field,narrow?12:32,()=>[range(52,98),range(8,95)],.8);
 }
}
body.dataset.ngsStarlightReady="1";
// Stop decorative animations when the document is not visible.
function visibility(){body.classList.toggle("ngs-starlight-paused",document.hidden);}
document.addEventListener("visibilitychange",visibility);visibility();
})();