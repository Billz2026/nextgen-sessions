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
 const tracks=Array.isArray(t[id])?t[id]:[];
 document.title=album.albumTitle+" — "+album.artist+" | NextGen Sessions";
 const hero=el("section","ngs-view-hero"),art=el("img","ngs-view-cover");art.src="/assets/albums/"+id+".webp";art.alt=album.albumTitle+" cover";art.onerror=()=>{art.onerror=null;art.src="https://i.ytimg.com/vi/"+id+"/hqdefault.jpg"};
 const copy=el("div","ngs-view-copy");copy.append(el("p","eyebrow","Official album"),el("h1","",album.albumTitle),el("p","ngs-view-artist",album.artist),el("p","ngs-view-meta",[new Date(album.published).getUTCFullYear(),tracks.length?tracks.length+" tracks":null,"NextGen Sessions"].filter(Boolean).join(" · ")));
 const actions=el("div","ngs-view-actions"),play=el("button","button button-primary","▶ Play album"),save=el("button","button button-secondary"),status=el("p","ngs-view-status");play.type=save.type="button";status.setAttribute("role","status");
 function refresh(){const saved=isFavourite(id);save.textContent=saved?"✓ Saved to My Library":"+ Save album";save.setAttribute("aria-pressed",String(saved))}
 save.disabled=true;libraryReady.then(ok=>{refresh();save.disabled=!ok;if(!ok)save.title="Library temporarily unavailable";});save.onclick=()=>{const result=toggleFavourite({id,title:album.artist+" — "+album.albumTitle});refresh();status.textContent=result===null?"Device storage unavailable.":result?"Album saved to My Library.":"Album removed from My Library."};
 function launch(trigger,start=0){document.dispatchEvent(new CustomEvent("ngs:play-docked",{detail:{id,card:hero,trigger,title:album.albumTitle,artist:album.artist,kind:"Official full album",start}}))}
 play.onclick=()=>launch(play);actions.append(play,save);copy.append(actions,status);hero.append(art,copy);
 const list=el("section","ngs-view-list");list.append(el("h2","","Tracklist"));const header=el("div","ngs-view-row ngs-view-label");header.append(el("span","","#"),el("span","","Title"),el("span","","Duration"));list.append(header);
 tracks.forEach((track,i)=>{const row=el("button","ngs-view-row");row.type="button";row.dataset.trackStart=String(track.start);const label=el("span","ngs-view-track-title",track.title);label.append(el("small","",album.artist));row.append(el("span","",String(i+1).padStart(2,"0")),label,el("span","ngs-view-duration",tracks[i+1]?fmt(tracks[i+1].start-track.start):"—"));row.onclick=()=>launch(row,track.start);list.append(row)});
 if(!tracks.length)list.append(el("p","","Tracklist is not available yet. The full album can still be played."));
 const related=el("section","ngs-view-related");related.append(el("h2","","More albums"));const grid=el("div","ngs-view-related-grid");const other=a.albums.filter(x=>x.id!==id&&valid.test(x.id)&&Date.parse(x.published)<=Date.now()).sort((x,y)=>Number(y.artist===album.artist)-Number(x.artist===album.artist)).slice(0,4);other.forEach(x=>{const link=el("a","ngs-view-related-card");link.href="/albums/view/?id="+x.id;const img=el("img");img.src="/assets/albums/"+x.id+".webp";img.alt="";img.loading="lazy";img.onerror=()=>{img.onerror=null;img.src="https://i.ytimg.com/vi/"+x.id+"/hqdefault.jpg"};link.append(img,el("strong","",x.albumTitle),el("small","",x.artist));grid.append(link)});related.append(grid);
 root.replaceChildren(hero,list,related);document.addEventListener("ngs:active-track",e=>{if(e.detail?.id!==id)return;for(const row of list.querySelectorAll("[data-track-start]"))row.setAttribute("aria-current",String(Number(row.dataset.trackStart)===e.detail.start));if(Number.isFinite(e.detail.duration)){const last=list.querySelector("button:last-child .ngs-view-duration");if(last&&tracks.length&&e.detail.duration>tracks.at(-1).start)last.textContent=fmt(e.detail.duration-tracks.at(-1).start)}});
}
mount().catch(()=>{root.replaceChildren(el("h1","","Album unavailable"),el("p","","Return to the album collection and try again."))});
