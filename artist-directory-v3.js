(function(){"use strict";const artists=Array.isArray(window.NGS_ARTISTS)?window.NGS_ARTISTS:[];const artistImages=window.NGS_ARTIST_IMAGES||{};const rosterGrid=document.getElementById("artistRosterGrid"),artistSearch=document.getElementById("artistSearch"),rosterCount=document.getElementById("rosterCount"),artistGenre=document.getElementById("artistGenre"),artistReset=document.getElementById("artistReset");if(!rosterGrid||!artists.length)return;
  function escapeHtml(value) {
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function artistDestination(artist) {
    return {
      href: `/artists/${artist.slug}/`,
      attributes: "",
      label: `View ${artist.name} artist profile`
    };
  }

  function installImageFallbacks(root) {
    root.querySelectorAll(".featured-artist-image").forEach(image => {
      image.addEventListener("error", () => {
        const fallback = image.dataset.fallback;
        if (fallback) {
          image.dataset.fallback = "";
          image.removeAttribute("srcset");
          image.src = fallback;
          return;
        }
        if (image.dataset.portrait) { const portrait=image.dataset.portrait; image.dataset.portrait=""; image.removeAttribute("srcset"); image.src=portrait; return; }
        image.hidden = true;
        image.closest(".featured-artist-card, .artist-roster-card")?.classList.remove("has-image");
      }, { once: false });
    });
  }

  function rosterCard(artist) {
    const destination = artistDestination(artist);
    const image = artistImages[artist.slug];
    const hasImage = Boolean(image?.src);
    const fallback = image?.fallback ? ` data-fallback="${escapeHtml(image.fallback)}" data-portrait="${escapeHtml(image.portrait || image.src)}"` : "";
    const srcset = image?.srcset ? ` srcset="${escapeHtml(image.srcset)}" sizes="(min-width: 1400px) 11vw, (min-width: 1201px) 17vw, (min-width: 801px) 25vw, (min-width: 501px) 33vw, 50vw"` : "";
    const position = escapeHtml(image?.position || "50% 38%");
    const portrait = hasImage
      ? `<img class="artist-roster-image featured-artist-image" loading="eager" decoding="async" src="${escapeHtml(image.src)}"${srcset}${fallback} alt="${escapeHtml(artist.name)} portrait" style="--artist-image-position:${position}">`
      : "";
    return `
      <a class="artist-roster-card${hasImage ? " has-image" : ""}" href="${escapeHtml(destination.href)}"${destination.attributes} aria-label="${escapeHtml(destination.label)}">
        ${portrait}
        <div class="artist-roster-copy">
          <span class="artist-genre">${escapeHtml(artist.genre)}</span>
          <h3>${escapeHtml(artist.name)}</h3>
          <p>${escapeHtml(artist.summary)}</p>
        </div>
      </a>`;
  }

  const artistGenrePatterns = {
    "dancehall": /dancehall/,
    "uk-rap": /uk rap|grime|uk drill/,
    "hip-hop": /hip-hop|hip hop|g-funk/,
    "us-drill": /us drill|usa drill/,
    "reggae": /reggae|lovers rock/,
    "rnb": /r&b|soul/,
    "pop": /\bpop\b/,
    "global": /punjabi|saraiki|south asian|arabic|afro|bhangra|qawwali/
  };
  // Discovery is opt-in and local to this browser. No extra request on normal browsing.
  const discover=document.createElement("button");
  discover.type="button";discover.id="artistDiscover";discover.className="artist-reset";discover.textContent="Discover for me";discover.setAttribute("aria-pressed","false");
  artistReset?.before(discover);
  const notice=document.createElement("p");notice.setAttribute("role","status");notice.className="sr-only";discover.after(notice);
  let discovery=false, discoveryRanks=null, cataloguePromise=null, generation=0;
  const norm=value=>String(value||"").normalize("NFKC").trim().toLowerCase();
  const credits=r=>new Set([norm(r.artist),...String(r.rawTitle||"").split(/\s[-–—]\s/)[0].split(/\s+(?:x|feat\.?|ft\.?|with)\s+|\s*&\s*/i).map(norm)].filter(Boolean));
  function history(){try{const data=JSON.parse(localStorage.getItem("ngs-listening-library-v1")||"{}");return {recent:Array.isArray(data.recent)?data.recent:[],favorites:Array.isArray(data.favorites)?data.favorites:[]};}catch{return {recent:[],favorites:[]};}}
  function rankDiscovery(releases,data){
    const valid=releases.filter(r=>r.contentType==="full-release"&&/^[A-Za-z0-9_-]{11}$/.test(r.id)&&Number.isFinite(Date.parse(r.published))&&Date.parse(r.published)<=Date.now());
    const byId=new Map(valid.map(r=>[r.id,r])), familiarity=new Set(), weights=new Map(), counts=new Map(), groups=new Map();
    for(const release of valid){for(const name of credits(release)){counts.set(name,(counts.get(name)||0)+1);if(!groups.has(name))groups.set(name,new Set());groups.get(name).add(norm(release.group));}}
    for(const [entries,weight] of [[data.recent,2],[data.favorites,4]]){for(const id of new Set(entries.map(x=>x?.id))){const release=byId.get(id);if(!release)continue;for(const name of credits(release))familiarity.add(name);const group=norm(release.group);weights.set(group,(weights.get(group)||0)+weight);}}
    const day=Math.floor(Date.now()/86400000);
    const rotation=name=>[...name].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,day>>>0);
    return new Map(artists.map(artist=>{const name=norm(artist.name),lanes=groups.get(name)||new Set();return {artist,known:familiarity.has(name),count:counts.get(name)||0,relevance:Math.max(0,...[...lanes].map(g=>weights.get(g)||0)),rotation:rotation(name)};}).filter(x=>x.count>0&&!x.known).sort((a,b)=>b.relevance-a.relevance||Number(Boolean(a.artist.featured))-Number(Boolean(b.artist.featured))||a.rotation-b.rotation||a.artist.name.localeCompare(b.artist.name)).map((x,i)=>[x.artist.slug,i]));
  }
  discover.addEventListener("click",async()=>{
    const token=++generation;
    if(discovery){discovery=false;discoveryRanks=null;discover.setAttribute("aria-pressed","false");discover.textContent="Discover for me";notice.textContent="All artists";renderRoster(artistSearch?.value);return;}
    discovery=true;discover.setAttribute("aria-pressed","true");discover.textContent="Show all artists";notice.textContent="Finding artists";
    try{
      cataloguePromise ||= fetch("/releases.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("Catalogue unavailable");return r.json();}).then(data=>{if(data.source!=="curated-youtube-playlists"||!Array.isArray(data.releases))throw Error("Invalid catalogue");return data.releases;}).catch(e=>{cataloguePromise=null;throw e;});
      const releases=await cataloguePromise;if(token!==generation||!discovery)return;
      discoveryRanks=rankDiscovery(releases,history());notice.textContent=discoveryRanks.size?"Explore artists you have not played or saved in this browser":"No undiscovered published artists remain";renderRoster(artistSearch?.value);
    }catch{if(token!==generation)return;discovery=false;discoveryRanks=null;discover.setAttribute("aria-pressed","false");discover.textContent="Discover for me";notice.textContent="Discovery unavailable. Showing full roster.";renderRoster(artistSearch?.value);}
  });
  let rosterPage=0;
  const rosterPagination=document.getElementById("rosterPagination");
  const rosterPrev=document.getElementById("rosterPrev");
  const rosterNext=document.getElementById("rosterNext");
  const rosterPageStatus=document.getElementById("rosterPageStatus");
  function rosterPageSize(){
    if(!rosterPagination)return Infinity;
    const w=innerWidth,h=innerHeight;const fitted=w>=680&&h>=480;
    const columns=fitted?(w>=1400?9:w>=1000?6:4):(w>500?3:2);
    const rows=fitted?(h>=700&&w>=1400?4:h>=600?2:1):2;
    rosterGrid.style.setProperty("--catalogue-cols",columns);
    return columns*rows;
  }
  function renderRoster(query, keepPage=false) {
    if (!rosterGrid) return;
    const term = String(query || "").trim().toLowerCase();
    const selected = artistGenre?.value || "all";
    const pattern = artistGenrePatterns[selected];
    const filtered = artists
      .filter(artist => (!pattern || pattern.test(String(artist.genre || "").toLowerCase())) && (!term || [artist.name, artist.genre, artist.summary].join(" ").toLowerCase().includes(term)))
      .filter(artist=>!discoveryRanks||discoveryRanks.has(artist.slug))
      .sort((a, b) => discoveryRanks ? discoveryRanks.get(a.slug)-discoveryRanks.get(b.slug) : a.name.localeCompare(b.name, "en-GB"));

    if(!keepPage)rosterPage=0;
    const size=rosterPageSize(),pageCount=Math.max(1,Math.ceil(filtered.length/size));
    rosterPage=Math.max(0,Math.min(rosterPage,pageCount-1));
    const start=Number.isFinite(size)?rosterPage*size:0;
    const visible=filtered.slice(start,start+size);
    if(rosterPagination){
      rosterPagination.hidden=pageCount<=1;
      rosterPrev.disabled=rosterPage===0;
      rosterNext.disabled=rosterPage>=pageCount-1;
      rosterPageStatus.textContent=filtered.length ? (start+1)+"–"+Math.min(start+visible.length,filtered.length)+" of "+filtered.length : "No artists";
    }
    rosterGrid.innerHTML = filtered.length ? visible.map(rosterCard).join("") : '<p class="roster-empty">No matching artists. Change your filters or show all artists.</p>';
    installImageFallbacks(rosterGrid);
    if (rosterCount) {
      rosterCount.textContent = "";
    }
    if (artistReset) artistReset.hidden = !term && selected === "all";
  }

  if(rosterPagination){
    rosterPrev.addEventListener("click",()=>{rosterPage--;renderRoster(artistSearch?.value,true);});
    rosterNext.addEventListener("click",()=>{rosterPage++;renderRoster(artistSearch?.value,true);});
    let oldSize=rosterPageSize();
    window.addEventListener("resize",()=>{const size=rosterPageSize();if(size!==oldSize){oldSize=size;renderRoster(artistSearch?.value);}});
  }


renderRoster("");artistSearch?.addEventListener("input",e=>renderRoster(e.target.value));artistGenre?.addEventListener("change",()=>renderRoster(artistSearch?.value));artistReset?.addEventListener("click",()=>{artistSearch.value="";artistGenre.value="all";renderRoster("");artistSearch.focus();});})();