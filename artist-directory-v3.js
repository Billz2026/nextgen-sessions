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
      .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));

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
    rosterGrid.innerHTML = filtered.length ? visible.map(rosterCard).join("") : '<p class="roster-empty">No matching artists. Try a different search or clear your filters.</p>';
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