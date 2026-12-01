const KEY="ngs-listening-library-v1";
const validId=id=>/^[A-Za-z0-9_-]{11}$/.test(id||"");
function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||"{}");return Object.fromEntries(Object.entries({recent:30,favorites:100,queue:100}).map(([k,n])=>[k,Array.isArray(v?.[k])?v[k].filter(x=>validId(x?.id)).slice(0,n):[]]));}catch{return {recent:[],favorites:[],queue:[]};}}
function write(data){try{localStorage.setItem(KEY,JSON.stringify(data));return true;}catch{return false;}}
export function recordListening(item){if(!validId(item?.id))return false;const data=read();const entry={id:item.id,title:String(item.title||"NextGen Sessions release").slice(0,180),time:Date.now()};data.recent=[entry,...data.recent.filter(x=>x.id!==entry.id)].slice(0,30);return write(data);}
export function isFavourite(id){return validId(id)&&read().favorites.some(x=>x.id===id);}
export function toggleFavourite(item){if(!validId(item?.id))return null;const data=read();const saved=data.favorites.some(x=>x.id===item.id);data.favorites=saved?data.favorites.filter(x=>x.id!==item.id):[{id:item.id,title:String(item.title||"NextGen Sessions album").slice(0,180),time:Date.now()},...data.favorites].slice(0,100);return write(data)?!saved:null;}
function mount(){
 const root=document.getElementById("listening-library");if(!root)return;
 const message=root.querySelector("[data-library-status]");
 const player=root.querySelector("[data-library-player]");
 function play(entry){if(!entry||!validId(entry.id))return;const frame=document.createElement("iframe");frame.title=String(entry.title);frame.src="https://www.youtube-nocookie.com/embed/"+entry.id+"?autoplay=1&playsinline=1&rel=0";frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";player.querySelector("[data-library-frame]").replaceChildren(frame);player.hidden=false;player.querySelector("[data-library-playing]").textContent=entry.title;recordListening(entry);render();message.textContent="Player opened: "+entry.title;}
 function commit(data,status){if(!write(data)){message.textContent="Device storage is unavailable.";return false;}render();message.textContent=status;return true;}
 function button(label,action,disabled=false){const b=document.createElement("button");b.type="button";b.className="button button-secondary";b.textContent=label;b.disabled=disabled;b.addEventListener("click",action);return b;}
 function render(){const data=read();for(const kind of ["recent","favorites","queue"]){const list=root.querySelector("[data-library-"+kind+"]");list.replaceChildren();if(!data[kind].length){const p=document.createElement("p");p.textContent=kind==="recent"?"Open a supported player to begin.":kind==="favorites"?"Save a favourite from your recent listening sessions.":"Add music from your recent sessions or favourites.";list.append(p);continue;}
 for(const [index,entry] of data[kind].entries()){const row=document.createElement("article");row.className="library-item";row.dataset.libraryId=entry.id;const title=document.createElement("strong");title.textContent=(kind==="queue"?(index+1)+". ":"")+String(entry.title||"NextGen Sessions release");const actions=document.createElement("div");actions.className="library-actions";
 actions.append(button("Play here",()=>play(entry)));
 if(kind==="queue"){actions.append(button("Move up",()=>{const next=read();const i=next.queue.findIndex(x=>x.id===entry.id);if(i>0){[next.queue[i-1],next.queue[i]]=[next.queue[i],next.queue[i-1]];commit(next,"Queue reordered.");}},index===0));actions.append(button("Remove",()=>{const next=read();next.queue=next.queue.filter(x=>x.id!==entry.id);commit(next,"Removed from queue.");}));}
 else {const saved=data.favorites.some(x=>x.id===entry.id);const fav=button(saved?"Remove favourite":"Save favourite",()=>{const next=read();const exists=next.favorites.some(x=>x.id===entry.id);next.favorites=exists?next.favorites.filter(x=>x.id!==entry.id):[entry,...next.favorites].slice(0,100);commit(next,exists?"Favourite removed.":"Favourite saved.");});fav.setAttribute("aria-pressed",String(saved));actions.append(fav);const queued=data.queue.some(x=>x.id===entry.id);actions.append(button(queued?"In queue":"Add to queue",()=>{const next=read();if(next.queue.some(x=>x.id===entry.id))return;if(next.queue.length>=100){message.textContent="Queue is full.";return;}next.queue.push(entry);commit(next,"Added to queue.");},queued));}
 row.append(title,actions);list.append(row);}
 }root.querySelector("[data-play-next]").disabled=!data.queue.length;}
 root.querySelector("[data-play-next]").addEventListener("click",()=>{const data=read();const entry=data.queue.shift();if(entry&&commit(data,"Next item opened."))play(entry);});
 root.querySelector("[data-close-player]").addEventListener("click",()=>{player.querySelector("[data-library-frame]").replaceChildren();player.hidden=true;message.textContent="Player closed.";});
 for(const [kind,selector,label] of [["recent","recent","Listening history"],["favorites","favorites","Favourites"],["queue","queue","Queue"]])root.querySelector("[data-clear-"+selector+"]").addEventListener("click",()=>{const data=read();data[kind]=[];commit(data,label+" cleared.");});
 render();window.addEventListener("storage",e=>{if(e.key===KEY||e.key===null)render();});
}
mount();
