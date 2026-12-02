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
 const star=document.createElement("span"),hero=i%8===0;
 star.className="ngs-star"+(hero?" ngs-star--hero":"");
 const [x,y]=position(i);
 star.style.left=x.toFixed(3)+"%";star.style.top=y.toFixed(3)+"%";
 const vars={"--size":(hero?range(2.1,2.8):range(1.15,1.95)).toFixed(2)+"px","--tone":hero?"#fff4dc":i%3?"#f6d48b":"#fff0cc","--base":range(.48,.76).toFixed(2),"--peak":range(.88,1).toFixed(2),"--twinkle":range(1.9,4.2).toFixed(2)+"s","--phase":range(-6,0).toFixed(2)+"s","--drift":range(3.8,7.2).toFixed(2)+"s","--offset":range(-9,0).toFixed(2)+"s","--dx":(range(-13,13)*driftScale).toFixed(2)+"px","--dy":(-range(22,46)*driftScale).toFixed(2)+"px"};
 for(const [key,value] of Object.entries(vars))star.style.setProperty(key,value);
 fragment.append(star);
 }
 field.append(fragment);
}
const narrow=matchMedia("(max-width:679px)").matches;
fill(edge,narrow?24:40,i=>[i%2?range(.2,1.2):range(98.8,99.8),range(12,96)],.65);
fill(album,narrow?36:72,()=>[range(43,97),range(8,96)],1);
fill(quick,narrow?18:32,i=>i%3===0?[range(3,97),range(1,8)]:i%3===1?[range(3,97),range(72,80)]:[i%2?range(32,34):range(65,67),range(17,70)],.6);
edge.dataset.ready="1";
})();