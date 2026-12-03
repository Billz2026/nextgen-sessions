let toggleFavourite=()=>null,isFavourite=()=>false;
const libraryReady=import("/listening-library.js?v=2").then(m=>{toggleFavourite=m.toggleFavourite;isFavourite=m.isFavourite;return true}).catch(()=>false);
const root=document.getElementById("album-view");
const id=new URLSearchParams(location.search).get("id");
const valid=/^[A-Za-z0-9_-]{11}$/;
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node};
const fmt=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
async function mount(){
 if(!valid.test(id||""))throw Error("Album not found");
 const [a,t]=await Promise.all([fetch("/albums.json",{cache:"no-cache",signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error();return r.json()}),fetch("/album-tracks.json",{cache:"no-cache",signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(()=>({}))]);
 const album=a.albums.find(x=>x.id===id&&Date.parse(x.published)<=Date.now());if(!album)throw Error("Album not found");
 const tracks=Array.isArray(t[id])?t[id].filter(x=>Number.isFinite(x.start)&&x.start>=0&&typeof x.title==="string"&&x.title.trim()).sort((a,b)=>a.start-b.start):[];
 document.title=album.albumTitle+" — "+album.artist+" | NextGen Sessions";
 const hero=el("section","ngs-view-hero"),art=el("img","ngs-view-cover");art.src="/assets/albums/"+id+".webp";art.alt=album.albumTitle+" cover";art.onerror=()=>{art.onerror=null;art.src="https://i.ytimg.com/vi/"+id+"/hqdefault.jpg"};
 hero.style.setProperty("--album-art",`url("/assets/albums/${id}.webp")`);art.addEventListener("load",()=>hero.style.setProperty("--album-art","url("+JSON.stringify(art.currentSrc||art.src)+")"));
 const genre=String(album.rawTitle||"").split("|")[1]?.trim().replace(/\s+\d{4}$/,"")||"";
 const copy=el("div","ngs-view-copy");copy.append(el("p","eyebrow","Official album"),el("h1","",album.albumTitle),el("p","ngs-view-artist",album.artist),el("p","ngs-view-meta",[genre,new Date(album.published).getUTCFullYear(),tracks.length?tracks.length+" tracks":null,"NextGen Sessions"].filter(Boolean).join(" · ")));
 const artistLine=copy.querySelector(".ngs-view-artist");const artistLink=el("a","",album.artist);artistLink.href="/artists/"+album.artist.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"/";artistLine.replaceChildren(artistLink);
 const actions=el("div","ngs-view-actions"),play=el("button","button button-primary","▶ Play album"),save=el("button","button button-secondary"),status=el("p","ngs-view-status");const share=el("button","button button-secondary","↗ Share");share.type="button";share.title="Share album";share.setAttribute("aria-label","Share album");share.onclick=async()=>{const url=location.origin+"/albums/view/?id="+id;try{if(navigator.share){await navigator.share({title:album.albumTitle,url});}else{await navigator.clipboard.writeText(url);status.textContent="Album link copied.";}}catch(e){if(e.name!=="AbortError")status.textContent=url;}};play.type=save.type="button";play.textContent="▶ Play album";play.title="Play album";play.setAttribute("aria-label","Play album");status.setAttribute("role","status");
 function refresh(){const saved=isFavourite(id);save.textContent=saved?"♥ Saved":"♡ Save album";save.title=saved?"Remove from My Library":"Save to My Library";save.setAttribute("aria-label",save.title);save.setAttribute("aria-pressed",String(saved))}
 save.disabled=true;libraryReady.then(ok=>{refresh();save.disabled=!ok;if(!ok)save.title="Library temporarily unavailable";});save.onclick=()=>{const result=toggleFavourite({id,title:album.artist+" — "+album.albumTitle});refresh();status.textContent=result===null?"Device storage unavailable.":result?"Album saved to My Library.":"Album removed from My Library."};
 function launch(trigger,start=0){document.dispatchEvent(new CustomEvent("ngs:play-docked",{detail:{id,card:hero,trigger,title:album.albumTitle,artist:album.artist,kind:"Official full album",start}}))}
 play.onclick=()=>launch(play);const youtube=el("a","button button-secondary","YouTube ↗");youtube.href="https://www.youtube.com/watch?v="+id;youtube.target="_blank";youtube.rel="noopener";actions.append(play,save,share,youtube);copy.append(actions,status);hero.append(art,copy);
 const list=el("section","ngs-view-list");list.append(el("h2","",tracks.length?"Tracklist · "+tracks.length+" tracks":"Tracklist"));const header=el("div","ngs-view-row ngs-view-label");header.append(el("span","","#"),el("span","","Title"),el("span","","Duration"),el("span","",""));if(tracks.length)list.append(header);
 tracks.forEach((track,i)=>{const row=el("button","ngs-view-row");row.type="button";row.dataset.trackStart=String(track.start);const label=el("span","ngs-view-track-title",track.title);label.append(el("small","",album.artist));row.append(el("span","",String(i+1).padStart(2,"0")),label,el("span","ngs-view-duration",tracks[i+1]?fmt(tracks[i+1].start-track.start):"—"),el("span","ngs-row-play","▶"));row.onclick=()=>launch(row,track.start);list.append(row)});
 if(!tracks.length)list.append(el("p","ngs-view-empty","Tracklist is not available yet. The full album can still be played."));
 const related=el("section","ngs-view-related");related.append(el("h2","","Discover more albums"));const grid=el("div","ngs-view-related-grid");const other=a.albums.filter(x=>x.id!==id&&valid.test(x.id)&&Date.parse(x.published)<=Date.now()).sort((x,y)=>Number(y.artist===album.artist)-Number(x.artist===album.artist)).slice(0,4);other.forEach(x=>{const link=el("a","ngs-view-related-card");link.href="/albums/view/?id="+x.id;const img=el("img");img.src="/assets/albums/"+x.id+".webp";img.alt="";img.loading="lazy";img.onerror=()=>{img.onerror=null;img.src="https://i.ytimg.com/vi/"+x.id+"/hqdefault.jpg"};link.append(img,el("strong","",x.albumTitle),el("small","",x.artist));grid.append(link)});related.append(grid);
 // Keep a stable track container so pagination never removes playback handlers.
 const rows=el("div","ngs-view-tracks");
 const buttons=Array.from(list.querySelectorAll("button[data-track-start]"));
 if(buttons.length)rows.append(...buttons);else rows.append(...Array.from(list.querySelectorAll("p")));
 list.append(rows);
 const pager=el("nav","ngs-view-pager");pager.setAttribute("aria-label","Album track pages");
 const previous=el("button","","‹ Previous"),pageLabel=el("span"),nextPage=el("button","","Next ›");
 previous.type=nextPage.type="button";pageLabel.setAttribute("aria-live","polite");pager.append(previous,pageLabel,nextPage);list.append(pager);
 let page=0,pageSize=6,activeStart=null,scheduled=0;
 function renderPage(){
   const total=Math.max(1,Math.ceil(buttons.length/pageSize));
   page=Math.max(0,Math.min(page,total-1));
   buttons.forEach((row,i)=>{row.hidden=i<page*pageSize||i>=(page+1)*pageSize;});
   previous.disabled=page===0;nextPage.disabled=page===total-1;
   pageLabel.textContent=buttons.length? (page*pageSize+1)+"–"+Math.min((page+1)*pageSize,buttons.length)+" of "+buttons.length:"";
   pager.hidden=total<=1;
 }
 function resizePages(){
   const old=pageSize;
   const compact=matchMedia("(min-width:1000px) and (min-height:650px)").matches;
   if(compact){
     // Measure the actual row and available track area; retain pagination for long albums.
     const listStyle=getComputedStyle(list);
     const padding=parseFloat(listStyle.paddingTop)+parseFloat(listStyle.paddingBottom);
     const gap=parseFloat(listStyle.rowGap)||0;
     const heading=list.querySelector("h2");
     const headingStyle=getComputedStyle(heading);
     const headingHeight=heading.offsetHeight+(parseFloat(headingStyle.marginTop)||0)+(parseFloat(headingStyle.marginBottom)||0);
     const rowHeight=buttons.length?Math.max(parseFloat(getComputedStyle(buttons[0]).minHeight)||28,...buttons.map(row=>row.offsetHeight)):30;
     const available=list.clientHeight-padding-headingHeight-header.offsetHeight-gap*2;
     const allFit=buttons.length*rowHeight<=available+1;
     const pagerHeight=pager.hidden?30:Math.max(30,pager.offsetHeight);
     pageSize=Math.max(1,Math.min(10,Math.floor((available-(allFit&&buttons.length<=10?0:pagerHeight))/rowHeight)));
   }else pageSize=10;
   if(old!==pageSize)page=Math.floor(page*old/pageSize);
   renderPage();
 }
 function schedulePages(){if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;resizePages();});}
 previous.onclick=()=>{page--;renderPage();};nextPage.onclick=()=>{page++;renderPage();};
 const back=document.querySelector("main.ngs-album-view > .ngs-back");if(back)copy.prepend(back);
 root.replaceChildren(hero,list,related);document.body.classList.add("ngs-album-dashboard-ready");
 resizePages();
 if(typeof ResizeObserver==="function")new ResizeObserver(schedulePages).observe(list);
 window.addEventListener("resize",schedulePages,{passive:true});
 document.addEventListener("ngs:active-track",e=>{if(e.detail?.id!==id)return;if(e.detail.start!==activeStart){activeStart=e.detail.start;const index=buttons.findIndex(row=>activeStart!==null&&Number(row.dataset.trackStart)===activeStart);if(index>=0){page=Math.floor(index/pageSize);renderPage();}}for(const row of list.querySelectorAll("[data-track-start]"))row.setAttribute("aria-current",String(Number(row.dataset.trackStart)===e.detail.start));if(Number.isFinite(e.detail.duration)){const last=rows.querySelector("button:last-child .ngs-view-duration");if(last&&tracks.length&&e.detail.duration>tracks.at(-1).start){last.textContent=fmt(e.detail.duration-tracks.at(-1).start);copy.querySelector(".ngs-view-meta").textContent=[genre,new Date(album.published).getUTCFullYear(),tracks.length+" tracks",fmt(e.detail.duration)+" total"].filter(Boolean).join(" · ")}}});
}
mount().catch(()=>{root.replaceChildren(el("h1","","Album unavailable"),el("p","","Return to the album collection and try again."))});
