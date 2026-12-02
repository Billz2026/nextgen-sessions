(() => {
"use strict";
if(!document.body.classList.contains("ngs-dashboard-2027"))return;
const edge=document.querySelector(".ngs-starlight"),album=document.querySelector(".dash-album>.ngs-panel-stars"),quick=document.querySelector(".dash-quick>.ngs-panel-stars");
if(!edge||!album||!quick||edge.dataset.ready)return;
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
const narrow=matchMedia("(max-width:679px)").matches;
fill(edge,narrow?28:48,i=>[i%2?range(.2,1.2):range(98.8,99.8),range(12,96)],.65);
fill(album,narrow?40:88,()=>[range(41,97),range(7,96)],1);
fill(quick,narrow?20:34,i=>i%3===0?[range(3,97),range(1,8)]:i%3===1?[range(3,97),range(72,80)]:[i%2?range(32,34):range(65,67),range(17,70)],.6);
edge.dataset.ready="1";
})();