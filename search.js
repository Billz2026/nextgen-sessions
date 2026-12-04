(() => {
  const page = document.querySelector('[data-site-search="true"]');
  if (!page) return;

  const form = document.getElementById("siteSearchForm");
  const input = document.getElementById("siteSearchInput");
  const resultsNode = document.getElementById("siteSearchResults");
  const statusNode = document.getElementById("siteSearchStatus");
  const filtersNode = document.getElementById("siteSearchFilters");
  const filterButtons = [...filtersNode.querySelectorAll("[data-search-filter]")];

  const TYPE_ORDER = ["artist", "release", "album", "genre", "mix"];
  const TYPE_LABELS = {
    artist: ["Artists", "Artist"],
    release: ["Releases", "Release"], album: ["Albums", "Album"],
    genre: ["Genres", "Genre"],
    mix: ["Mixes & collections", "Mix / collection"],
  };

  let items = [];
  let loadState = "idle", cataloguePromise = null;
  const inlineHome = page.id === "ngs-inline-search";
  let activeFilter = "all";
  let activeResultIndex = -1;
  let library=null; const valid=id=>/^[A-Za-z0-9_-]{11}$/.test(id||""); let playingId="";
  const player=document.getElementById("ngs-search-player");
  function paintSaves(){for(const b of resultsNode.querySelectorAll("[data-search-save]")){const saved=!!library?.isFavourite(b.dataset.searchSave);b.setAttribute("aria-pressed",String(saved));b.textContent=saved?"♥":"♡";b.title=saved?"Remove from My Library":"Save to My Library";b.setAttribute("aria-label",b.title+" — "+b.dataset.title);}}
  function closePlayer(){if(!player)return;player.querySelector("[data-search-frame]").replaceChildren();player.hidden=true;playingId="";page.classList.remove("has-search-player");render();}
  player?.querySelector("[data-search-close]").addEventListener("click",closePlayer);document.addEventListener("ngs-search-clear",closePlayer);
  function playItem(id,title){if(!player||!valid(id))return;document.dispatchEvent(new CustomEvent("ngs-search-play"));const frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1&playsinline=1&rel=0";frame.title=title;frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";player.querySelector("[data-search-frame]").replaceChildren(frame);player.querySelector("[data-search-playing]").textContent=title;player.hidden=false;page.classList.add("has-search-player");playingId=id;library?.recordListening({id,title});render();}
  import("/listening-library.js").then(m=>{library=m;paintSaves();}).catch(()=>{});window.addEventListener("storage",paintSaves);

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  // Catalogue ranking: exact credits and title words outrank metadata and typo matches.
  function normalise(value){return String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/['’‘]/g,"").replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ");}
  function distance(a,b){let prev=Array.from({length:b.length+1},(_,i)=>i),older=null;for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++){row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],older[j-2]+1);}older=prev;prev=row;}return prev[b.length];}
  function scoreItem(item,query){
 const q=normalise(query).slice(0,160).trim();if(!q)return -1;
 const title=normalise(item.title),subtitle=normalise(item.subtitle),keywords=normalise((Array.isArray(item.keywords)?item.keywords:[]).join(" ")),description=normalise(item.description);
 const words=s=>s.split(" ").filter(Boolean);
 const primary=words(title),secondary=words(subtitle),metadata=words(keywords+" "+description);
 const tokens=[...new Set(words(q))];let score=0, fuzzy=0;
 for(const token of tokens){
   if(primary.includes(token)){score+=32;continue;}
   if(secondary.includes(token)){score+=26;continue;}
   if(token.length>=2&&primary.some(w=>w.startsWith(token))){score+=23;continue;}
   if(token.length>=2&&secondary.some(w=>w.startsWith(token))){score+=19;continue;}
   if(metadata.includes(token)){score+=9;continue;}
   if(token.length>=3&&metadata.some(w=>w.startsWith(token))){score+=5;continue;}
   if(token.length<4||token.length>32)return -1;
   const limit=token.length>=8?2:1;
   const near=arr=>arr.some(w=>Math.abs(w.length-token.length)<=limit&&distance(token,w)<=limit);
   if(near(primary)){score+=14;fuzzy++;}else if(near(secondary)){score+=11;fuzzy++;}else return -1;
 }
 if(fuzzy>Math.max(1,Math.floor(tokens.length/2)))return -1;
 if(title===q)score+=250;else if(title.startsWith(q))score+=120;else if(title.includes(q))score+=70;
 if(subtitle===q)score+=65;else if(subtitle.startsWith(q))score+=35;
 if((subtitle+" "+title).includes(q)||(title+" "+subtitle).includes(q))score+=55;
 return score-fuzzy*5+(item.type==="artist"?3:0);
}

  function resultCard(item) {
    const labels = TYPE_LABELS[item.type] || ["Results", "Result"];
    const title=[item.subtitle,item.title].filter(Boolean).join(" — ");const playable=valid(item.videoId);return `<article class="search-result-row"><a class="search-result-card" href="${escapeHtml(item.url)}" data-search-result data-track="search_result_open" data-track-label="${escapeHtml(item.type)}">
      ${item.thumbnail?'<img class="search-art" src="'+escapeHtml(item.thumbnail)+'" alt="" loading="lazy" decoding="async">':'<span class="search-art search-art-placeholder" aria-hidden="true">♫</span>'}<div class="search-result-copy"><span class="search-result-type">${escapeHtml(labels[1])}</span>
      <strong>${escapeHtml(item.title)}</strong>
      <small>${escapeHtml(item.subtitle || "NextGen Sessions")}</small>
      </div><span class="search-arrow" aria-hidden="true">›</span>
    </a>${playable?`<div class="search-actions">${player?`<button type="button" data-search-play="${escapeHtml(item.videoId)}" data-title="${escapeHtml(title)}" aria-label="Play ${escapeHtml(title)}" title="Play">▶</button>`:""}<button type="button" data-search-save="${escapeHtml(item.videoId)}" data-title="${escapeHtml(title)}" aria-pressed="false" aria-label="Save ${escapeHtml(title)} to My Library">♡</button></div>`:""}</article>`;
  }

  function emptyState(query) {
    pager.hidden=true;
    if (!query.trim()) {
      const selected=items.filter(x=>activeFilter==="all"||x.type===activeFilter);
      const newest=type=>selected.filter(x=>x.type===type&&x.thumbnail).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
      const picks=activeFilter==="all"?[...newest("release").slice(0,3),...newest("artist").slice(0,1),...newest("album").slice(0,1),...newest("mix").slice(0,1)]:newest(activeFilter).slice(0,6);
      const suggestions=[...new Set([...newest("release").slice(0,2).map(x=>x.subtitle),...items.filter(x=>x.type==="genre").slice(0,3).map(x=>x.title),...newest("album").slice(0,1).map(x=>x.title)].filter(Boolean))].slice(0,6);
      resultsNode.innerHTML='<div class="search-discovery"><div class="search-discovery-heading"><strong>Discover the catalogue</strong><span>Explore recent music and artists</span></div><div class="search-shortcuts" aria-label="Suggested searches">'+suggestions.map(q=>'<button class="search-shortcut" type="button" data-search-shortcut="'+escapeHtml(q)+'">'+escapeHtml(q)+'</button>').join("")+'</div><div class="search-discovery-grid">'+picks.map(x=>'<a class="search-discovery-card" href="'+escapeHtml(x.url)+'"><div class="search-discovery-art"><img src="'+escapeHtml(x.thumbnail)+'" alt="" loading="lazy"></div><div class="search-discovery-copy"><span>'+escapeHtml(TYPE_LABELS[x.type]?.[1]||"Music")+'</span><strong>'+escapeHtml(x.title)+'</strong><small>'+escapeHtml(x.subtitle||"NextGen Sessions")+'</small></div></a>').join("")+'</div></div>';
      statusNode.textContent=items.length?items.length+" catalogue items":"Loading catalogue";
      return;
    }

    resultsNode.innerHTML = `<p class="site-search-empty"><strong>No matches for “${escapeHtml(query)}”.</strong> Try a shorter artist name, track title or genre.</p>`;
    statusNode.textContent = "No matching catalogue items";
  }

  let resultPage=0,lastQuery="",lastFilter="";
  const pager=document.createElement("nav");pager.className="functional-pager";pager.hidden=true;pager.setAttribute("aria-label","Search result pages");
  const prev=document.createElement("button"),next=document.createElement("button"),pageStatus=document.createElement("span");prev.type=next.type="button";prev.textContent="‹ Previous";next.textContent="Next ›";pageStatus.setAttribute("aria-live","polite");pager.append(prev,pageStatus,next);resultsNode.after(pager);
  prev.onclick=()=>{resultPage--;render()};next.onclick=()=>{resultPage++;render()};
  window.addEventListener("resize",()=>render(),{passive:true});
  function render() {
    const query = input.value.trim();
    if(inlineHome && page.hidden) return;
    if(loadState === "idle"){ loadCatalogue(); return; }
    if(loadState === "loading"){statusNode.textContent="Loading catalogue…";pager.hidden=true;return;}
    if(loadState === "error")return;
    activeResultIndex = -1;
    if(query!==lastQuery||activeFilter!==lastFilter){resultPage=0;lastQuery=query;lastFilter=activeFilter;}
    if (!query) {
      emptyState("");
      return;
    }

    const matches = items
      .filter((item) => activeFilter === "all" || item.type === activeFilter)
      .map((item) => ({ item, score: scoreItem(item, query) }))
      .filter((entry) => entry.score >= 0)
      .sort((a, b) => b.score - a.score || String(b.item.date || "").localeCompare(String(a.item.date || "")) || a.item.title.localeCompare(b.item.title));

    if (!matches.length) {
      emptyState(query);
      return;
    }

    const columns=page.classList.contains("has-search-player")? (innerWidth>=1450?2:1):innerWidth>=1100?3:innerWidth>=680?2:1;
    const height=resultsNode.clientHeight;
    const fitted=innerWidth>=1000&&innerHeight>=650;
    const size=fitted?columns*Math.max(1,Math.floor((height||240)/90)):8;
    const pages=Math.ceil(matches.length/size);
    resultPage=Math.max(0,Math.min(resultPage,pages-1));
    const start=resultPage*size;
    const visible=matches.slice(start,start+size);
    resultsNode.innerHTML='<div class="search-page-grid" style="--search-columns:'+columns+'">'+visible.map((entry,i)=>resultCard(entry.item)).join("")+"</div>";
    for(const img of resultsNode.querySelectorAll("img.search-art"))img.addEventListener("error",()=>{const id=new URL(img.src).searchParams.get("id");if(valid(id))img.src="https://i.ytimg.com/vi/"+id+"/hqdefault.jpg";},{once:true});
    paintSaves();
    pager.hidden=pages<=1;prev.disabled=resultPage===0;next.disabled=resultPage===pages-1;
    pageStatus.textContent=(start+1)+"–"+Math.min(start+size,matches.length)+" of "+matches.length;
    statusNode.textContent=matches.length+" matching item"+(matches.length===1?"":"s");
  }

  function setFilter(type) {
    activeFilter = type;
    for (const button of filterButtons) {
      const active = button.dataset.searchFilter === type;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    }
    render();
  }

  function focusResult(direction) {
    const cards = [...resultsNode.querySelectorAll("[data-search-result]")];
    if (!cards.length) return;
    activeResultIndex = Math.max(0, Math.min(cards.length - 1, activeResultIndex + direction));
    cards.forEach((card, index) => card.classList.toggle("is-keyboard-active", index === activeResultIndex));
    cards[activeResultIndex].focus();
  }

  input.addEventListener("input", render);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = input.value.trim();
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.replaceState({}, "", url);
    render();
    const first = resultsNode.querySelector("[data-search-result]");
    if (first) first.focus();
  });

  filtersNode.addEventListener("click", (event) => {
    const button = event.target.closest("[data-search-filter]");
    if (!button) return;
    setFilter(button.dataset.searchFilter || "all");
  });

  resultsNode.addEventListener("click", (event) => {
    const play=event.target.closest("[data-search-play]"),save=event.target.closest("[data-search-save]");if(play){playItem(play.dataset.searchPlay,play.dataset.title);return;}if(save){if(!library){statusNode.textContent="Library is loading. Try again.";return;}const saved=library.toggleFavourite({id:save.dataset.searchSave,title:save.dataset.title});paintSaves();statusNode.textContent=saved===null?"Unable to save on this browser":saved?"Saved to My Library":"Removed from My Library";return;}
    const shortcut = event.target.closest("[data-search-shortcut]");
    if (!shortcut) return;
    input.value = shortcut.dataset.searchShortcut || "";
    if(inlineHome){const quick=document.getElementById("homeQuickSearch");if(quick)quick.value=input.value;}
    input.focus();
    render();
  });

  document.addEventListener("keydown", (event) => {
    const tag = document.activeElement?.tagName?.toLowerCase();
    const typing = tag === "input" || tag === "textarea" || document.activeElement?.isContentEditable;

    if (event.key === "/" && !typing) {
      event.preventDefault();
      input.focus();
      return;
    }
    if (event.key === "Escape" && document.activeElement === input) {
      input.value = "";
      render();
      return;
    }
    if (event.key === "ArrowDown" && (document.activeElement === input || document.activeElement?.matches?.("[data-search-result]"))) {
      event.preventDefault();
      focusResult(1);
    } else if (event.key === "ArrowUp" && document.activeElement?.matches?.("[data-search-result]")) {
      event.preventDefault();
      focusResult(-1);
    }
  });

  const initialQuery = new URLSearchParams(window.location.search).get("q") || "";
  input.value = initialQuery;

  function loadCatalogue(){
    if(cataloguePromise)return cataloguePromise;
    loadState="loading";statusNode.textContent="Loading catalogue…";
    cataloguePromise=Promise.all([fetch("/search-index.json").then(r=>{if(!r.ok)throw Error("index");return r.json();}),...["albums","mixes","releases"].map(n=>fetch("/"+n+".json").then(r=>r.ok?r.json():{}).catch(()=>({})))])
    .then(([payload,a,m,r]) => {
      const paths={grime:"grime-mashup-series-1","hip-hop":"hip-hop-mashup-series-1","uk-rap":"uk-rap-mashup-series-1",dancehall:"dancehall-mashups",summer:"sound-of-summer",bhangra:"desi-mixes",other:"special-mixes"};
      const art=id=>"/api/release-image?id="+encodeURIComponent(id)+"&size=card";
      const releases=new Map((r.releases||[]).map(x=>[x.url,x]));
      const portraits={"/artists/alia-bleu/":"/assets/artists/alia-bleu-card.webp?v=20260805-alia7","/artists/alonzo-ray/":"/assets/artists/alonzo-ray-card.webp?v=20260805-alonzo6","/artists/arif-sial/":"/assets/artists/arif-sial-portrait-hd.webp","/artists/asif-sultaan/":"/assets/artists/asif-sultaan-portrait-final.webp?v=20260805-asif-final1","/artists/brix-knox/":"/assets/artists/brix-knox-portrait.webp","/artists/darian-gayle/":"/assets/artists/darian-gayle-card.webp?v=20260806-darian6","/artists/dean-lawson/":"/assets/artists/dean-lawson-portrait.webp","/artists/deon-creed/":"/assets/artists/deon-creed-card.webp?v=20260805-deon5","/artists/jahmari-danza/":"/assets/artists/jahmari-danza-card.webp?v=20260806-jahmari1","/artists/javon-ranks/":"/assets/artists/javon-ranks-card.webp?v=20260806-javon1","/artists/jay-starks/":"/assets/artists/jay-starks-portrait-approved.webp?v=20260805-jay4","/artists/karvell-reign/":"/assets/artists/karvell-reign-card.webp?v=20260806-karvell1","/artists/kastro/":"/assets/artists/kastro-card.webp?v=20260806-kastro1","/artists/keisha/":"/assets/artists/keisha-card.webp?v=20260806-keisha1","/artists/kemar-ranka/":"/assets/artists/kemar-ranka-portrait.webp?v=20260805-kemar4","/artists/kemarco/":"/assets/artists/kemarco-card.webp","/artists/killa-k/":"/assets/artists/killa-k-card.webp?v=20260807-killak1","/artists/leila-nour/":"/assets/artists/leila-nour-card.webp?v=20260807-leila1","/artists/mace-k/":"/assets/artists/mace-k-card.webp?v=20260807-mace1","/artists/manny-virk/":"/assets/artists/manny-virk-card.webp?v=20260807-manny1","/artists/mariana-lo/":"/assets/artists/mariana-lo-card.webp?v=20260807-mariana1","/artists/marlo-saint/":"/assets/artists/marlo-saint-card.webp?v=20260805-marlo2","/artists/nyah-rae/":"/assets/artists/nyah-rae-card.webp?v=20260807-nyah1","/artists/omari-v/":"/assets/artists/omari-v-card.webp","/artists/rafe/":"/assets/artists/rafe-card.webp?v=20260807-rafe1","/artists/ragga-blaze/":"/assets/artists/ragga-blaze-card.webp?v=20260807-ragga1","/artists/reeko/":"/assets/artists/reeko-card.webp?v=20260805-reeko6","/artists/reiss/":"/assets/artists/reiss-card.webp?v=20260805-reiss4","/artists/rell-danja/":"/assets/artists/rell-danja-card.webp?v=20260804-rell1","/artists/renz-cole/":"/assets/artists/renz-cole-card.webp?v=20260805-renz6","/artists/rudii-marka/":"/assets/artists/rudii-marka-card.webp?v=20260805-rudii6","/artists/voss-carter/":"/assets/artists/voss-carter-card.webp?v=20260807-final3","/artists/yung-tafari/":"/assets/artists/yung-tafari-card.webp?v=20260807-final3","/artists/zara-veli/":"/assets/artists/zara-veli-card.webp?v=20260807-final3","/artists/zion-daley/":"/assets/artists/zion-daley-portrait.webp?v=20260824-zion1"};items=(payload.items||[]).map(x=>({...x,videoId:releases.get(x.url)?.id,thumbnail:releases.has(x.url)?art(releases.get(x.url).id):portraits[x.url]||x.thumbnail}));
      items.push(...(a.albums||[]).map(x=>({type:"album",videoId:x.id,title:x.albumTitle,subtitle:x.artist,url:"/albums/view/?id="+encodeURIComponent(x.id),thumbnail:art(x.id),date:x.published})));
      items.push(...(m.mixes||[]).filter(x=>paths[x.collection]).map(x=>({type:"mix",videoId:x.id,title:x.title,subtitle:"Full-length mix",url:"/mixes/"+paths[x.collection]+"/?mix="+encodeURIComponent(x.id),thumbnail:art(x.id),date:x.published,keywords:[x.name,x.collection]})));

      loadState="ready";
      render();
      if (initialQuery && !input.closest("[hidden]")) input.focus();
    })
    .catch(() => {
      loadState="error";
      statusNode.textContent = "Search is temporarily unavailable";
      resultsNode.innerHTML = '<p class="site-search-empty">The catalogue search index could not be loaded. Browse <a href="/artists/">artists</a>, <a href="/releases/">releases</a>, <a href="/genres/">genres</a> or <a href="/mixes/">mixes</a> directly.</p>';
    });
    return cataloguePromise;
  }
  if(inlineHome){
    const quick=document.getElementById("homeQuickSearch");
    quick?.addEventListener("focus",loadCatalogue,{once:true});
    if(!page.hidden||quick?.value.trim())loadCatalogue();
  }else loadCatalogue();
})();
