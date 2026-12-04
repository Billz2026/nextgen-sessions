const KEY="ngs-listening-library-v1";
const validId=id=>/^[A-Za-z0-9_-]{11}$/.test(id||"");
function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||"{}");return Object.fromEntries(Object.entries({recent:30,favorites:100,queue:100}).map(([k,n])=>[k,Array.isArray(v?.[k])?v[k].filter(x=>validId(x?.id)).slice(0,n):[]]));}catch{return {recent:[],favorites:[],queue:[]};}}
function write(data){try{localStorage.setItem(KEY,JSON.stringify(data));return true;}catch{return false;}}
export function recordListening(item){if(!validId(item?.id))return false;const data=read();const entry={...data.recent.find(x=>x.id===item.id),id:item.id,title:String(item.title||"NextGen Sessions release").slice(0,180),time:Date.now()};data.recent=[entry,...data.recent.filter(x=>x.id!==entry.id)].slice(0,30);return write(data);}
// Keep progress in the existing history record; never replace favourites or queue.
export function savePlaybackProgress(id,position,duration,ended=false){
 if(!validId(id)||!Number.isFinite(position)||!Number.isFinite(duration)||duration<=0)return false;
 const data=read(),entry=data.recent.find(x=>x.id===id);if(!entry)return false;
 entry.duration=Math.floor(duration);entry.position=ended||position>=duration-2?0:Math.max(0,Math.floor(Math.min(position,duration)));return write(data);
}
function resumePosition(entry){return Number.isFinite(entry?.position)&&Number.isFinite(entry?.duration)&&entry.position>=5&&entry.position<entry.duration-2?Math.floor(entry.position):0;}
function clock(seconds){const n=Math.max(0,Math.floor(seconds));return (n>=3600?Math.floor(n/3600)+":"+String(Math.floor(n/60)%60).padStart(2,"0"):Math.floor(n/60))+":"+String(n%60).padStart(2,"0");}
let apiPromise;
function libraryPlayerAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(!apiPromise)apiPromise=new Promise((resolve,reject)=>{
  const prior=window.onYouTubeIframeAPIReady;let timer;
  window.onYouTubeIframeAPIReady=()=>{try{prior?.();}finally{clearTimeout(timer);resolve(window.YT);}};
  if(!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')){const tag=document.createElement("script");tag.src="https://www.youtube.com/iframe_api";tag.onerror=()=>{clearTimeout(timer);tag.remove();reject(Error("Player API unavailable"));};document.head.append(tag);}
  timer=setTimeout(()=>reject(Error("Player API unavailable")),15000);
 }).catch(e=>{apiPromise=null;throw e;});
 return apiPromise;
}
export function isFavourite(id){return validId(id)&&read().favorites.some(x=>x.id===id);}
export function toggleFavourite(item){if(!validId(item?.id))return null;const data=read();const saved=data.favorites.some(x=>x.id===item.id);data.favorites=saved?data.favorites.filter(x=>x.id!==item.id):[{id:item.id,title:String(item.title||"NextGen Sessions album").slice(0,180),time:Date.now()},...data.favorites].slice(0,100);return write(data)?!saved:null;}
function mount(){
 const root=document.getElementById("listening-library");if(!root)return;
 const message=root.querySelector("[data-library-status]");
 const player=root.querySelector("[data-library-player]");
 let session=null;
 function capture(){const s=session;if(!s?.ready)return;try{const p=s.yt.getCurrentTime(),d=s.yt.getDuration();if(s.yt.getPlayerState()===0)savePlaybackProgress(s.id,p,d,true);else if(p>0)savePlaybackProgress(s.id,p,d);}catch{}}
 function stopTracking(){capture();if(!session)return;clearInterval(session.timer);try{session.yt?.destroy();}catch{}session=null;}
 window.addEventListener("pagehide",capture);document.addEventListener("visibilitychange",()=>{if(document.hidden)capture();});
 function play(entry,resume=false){if(!entry||!validId(entry.id))return;stopTracking();const start=resume?resumePosition(read().recent.find(x=>x.id===entry.id)):0;const frame=document.createElement("iframe");frame.title=String(entry.title);frame.src="https://www.youtube-nocookie.com/embed/"+entry.id+"?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin="+encodeURIComponent(location.origin)+"&start="+start;frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";player.querySelector("[data-library-frame]").replaceChildren(frame);player.hidden=false;player.querySelector("[data-library-playing]").textContent=entry.title;recordListening(entry);render();message.textContent=(start?"Resuming at "+clock(start)+": ":"Player opened: ")+entry.title;const s={id:entry.id,ready:false};session=s;libraryPlayerAPI().then(YT=>{if(session!==s||!frame.isConnected)return;s.yt=new YT.Player(frame,{events:{onReady:()=>{if(session!==s)return;s.ready=true;s.timer=setInterval(()=>{if(session===s)capture();},5000);},onStateChange:e=>{if(session!==s||!s.ready)return;if(e.data===0||e.data===2){capture();render();}}}});}).catch(()=>{if(session===s)message.textContent="Player opened. Progress tracking unavailable.";});}
 function commit(data,status){if(!write(data)){message.textContent="Device storage is unavailable.";return false;}render();message.textContent=status;return true;}
 function button(label,action,disabled=false){const b=document.createElement("button");b.type="button";b.className="button button-secondary";b.textContent=label;b.setAttribute("aria-label",label);b.disabled=disabled;b.addEventListener("click",action);return b;}
 const paging={};let scheduled=false;
 for(const kind of ["recent","favorites","queue"]){const list=root.querySelector("[data-library-"+kind+"]");const pager=document.createElement("nav");pager.className="functional-pager library-pager";pager.setAttribute("aria-label",kind+" pages");const status=document.createElement("span");status.setAttribute("aria-live","polite");const state={list,pager,status,page:0,size:1};const prev=button("‹ Previous",()=>{state.page--;paginate(kind)}),next=button("Next ›",()=>{state.page++;paginate(kind)});Object.assign(state,{prev,next});pager.append(prev,status,next);list.after(pager);paging[kind]=state;}
 function paginate(kind){const p=paging[kind],rows=[...p.list.querySelectorAll(".library-item")];if(p.list.closest("[hidden]"))return;const compact=innerWidth>=1000&&innerHeight>=650;const old=p.size;const gap=parseFloat(getComputedStyle(p.list).rowGap)||5;// Measure all rows before deciding capacity, including previously hidden rows.
 rows.forEach(e=>e.hidden=false);
 p.pager.hidden=true;
 const heightWithoutPager=p.list.clientHeight;
 const rowHeight=rows.length?Math.max(...rows.map(e=>e.getBoundingClientRect().height),1):54;
 const capacity=h=>Math.max(1,Math.floor((h+gap+0.5)/(rowHeight+gap)));
 if(!compact)p.size=8;
 else if(rows.length<=capacity(heightWithoutPager))p.size=capacity(heightWithoutPager);
 else {p.pager.hidden=false;p.size=capacity(p.list.clientHeight);}
if(old!==p.size)p.page=Math.floor(p.page*old/p.size);const pages=Math.max(1,Math.ceil(rows.length/p.size));p.page=Math.max(0,Math.min(p.page,pages-1));rows.forEach((e,i)=>e.hidden=i<p.page*p.size||i>=(p.page+1)*p.size);p.prev.disabled=p.page===0;p.next.disabled=p.page===pages-1;p.pager.hidden=pages<=1;p.status.textContent=rows.length?(p.page*p.size+1)+"–"+Math.min((p.page+1)*p.size,rows.length)+" of "+rows.length:"";}
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;Object.keys(paging).forEach(paginate)});}
 root.addEventListener("ngs-library-view",schedule);window.addEventListener("resize",schedule,{passive:true});if(typeof ResizeObserver==="function"){const observer=new ResizeObserver(schedule);Object.values(paging).forEach(p=>observer.observe(p.list));}
 function render(){const data=read();for(const kind of ["recent","favorites","queue"]){const list=root.querySelector("[data-library-"+kind+"]");list.replaceChildren();if(!data[kind].length){const p=document.createElement("div");p.className="library-empty";const heading=document.createElement("strong");heading.textContent=kind==="recent"?"Find something to listen to":kind==="favorites"?"Your favourites are empty":"Your queue is empty";const desc=document.createElement("p");desc.textContent=kind==="recent"?"Explore releases and open a player to start your history.":kind==="favorites"?"Use the heart-shaped Save button beside music in your recent sessions.":"Use + Queue beside a recent or saved release.";p.append(heading,desc);if(kind==="recent"){const a=document.createElement("a");a.className="button button-primary";a.href="/releases/";a.textContent="Explore releases";p.append(a);}else{const b=button("Browse recent music",()=>root.querySelector('[data-library-tab="recent"]')?.click());p.append(b);}list.append(p);continue;}
 for(const [index,entry] of data[kind].entries()){const row=document.createElement("article");row.className="library-item";row.dataset.libraryId=entry.id;const title=document.createElement("strong");title.textContent=(kind==="queue"?(index+1)+". ":"")+String(entry.title||"NextGen Sessions release");const actions=document.createElement("div");actions.className="library-actions";
 const progress=resumePosition(data.recent.find(x=>x.id===entry.id));
 actions.append(button(progress&&kind!=="queue"?"▶ Resume "+clock(progress):"▶ Play",()=>play(entry,kind!=="queue"&&!!progress)));
 if(progress&&kind==="recent"){const detail=document.createElement("small");detail.className="library-resume-detail";detail.textContent="Saved at "+clock(progress);title.append(document.createElement("br"),detail);actions.append(button("Restart",()=>play(entry,false)));}
 if(kind==="queue"){actions.append(button("Move up",()=>{const next=read();const i=next.queue.findIndex(x=>x.id===entry.id);if(i>0){[next.queue[i-1],next.queue[i]]=[next.queue[i],next.queue[i-1]];commit(next,"Queue reordered.");}},index===0));actions.append(button("Remove",()=>{const next=read();next.queue=next.queue.filter(x=>x.id!==entry.id);commit(next,"Removed from queue.");}));}
 else {const saved=data.favorites.some(x=>x.id===entry.id);const fav=button(saved?"♥ Saved — remove":"♡ Save",()=>{const next=read();const exists=next.favorites.some(x=>x.id===entry.id);next.favorites=exists?next.favorites.filter(x=>x.id!==entry.id):[entry,...next.favorites].slice(0,100);commit(next,exists?"Favourite removed.":"Favourite saved.");});fav.setAttribute("aria-pressed",String(saved));actions.append(fav);const queued=data.queue.some(x=>x.id===entry.id);actions.append(button(queued?"In queue":"+ Queue",()=>{const next=read();if(next.queue.some(x=>x.id===entry.id))return;if(next.queue.length>=100){message.textContent="Queue is full.";return;}next.queue.push(entry);commit(next,"Added to queue.");},queued));}
 const art=document.createElement("img");art.className="library-thumb";art.alt="";art.loading="lazy";art.src="/api/release-image?id="+encodeURIComponent(entry.id)+"&size=hero";art.onerror=()=>{art.onerror=null;art.src="https://i.ytimg.com/vi/"+entry.id+"/hqdefault.jpg";};row.append(art,title,actions);list.append(row);}
 }root.querySelector("[data-play-next]").disabled=!data.queue.length;for(const kind of ["recent","favorites","queue"]){root.querySelector("[data-clear-"+kind+"]").disabled=!data[kind].length;const count=root.querySelector("[data-library-count="+kind+"]");if(count)count.textContent=data[kind].length;}schedule();}
 root.querySelector("[data-play-next]").addEventListener("click",()=>{const data=read();const entry=data.queue.shift();if(entry&&commit(data,"Next item opened."))play(entry);});
 root.querySelector("[data-close-player]").addEventListener("click",()=>{stopTracking();player.querySelector("[data-library-frame]").replaceChildren();player.hidden=true;render();schedule();message.textContent="Player closed.";});
 for(const [kind,selector,label] of [["recent","recent","Listening history"],["favorites","favorites","Favourites"],["queue","queue","Queue"]])root.querySelector("[data-clear-"+selector+"]").addEventListener("click",()=>{const data=read();if(!data[kind].length)return;if(!window.confirm("Clear "+label.toLowerCase()+" on this browser?"))return;data[kind]=[];commit(data,label+" cleared.");});
 render();window.addEventListener("storage",e=>{if(e.key===KEY||e.key===null)render();});
}
mount();
