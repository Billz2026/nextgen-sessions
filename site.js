(function () {
  "use strict";

  if (!document.querySelector('script[src^="/site-metrics.js"]')) {
    const metrics = document.createElement("script");
    metrics.src = "/site-metrics.js?v=20261202-social";
    metrics.async = true;
    document.head.append(metrics);
  }

  const artists = Array.isArray(window.NGS_ARTISTS) ? window.NGS_ARTISTS : [];
  const artistImages = window.NGS_ARTIST_IMAGES && typeof window.NGS_ARTIST_IMAGES === "object"
    ? window.NGS_ARTIST_IMAGES
    : {};
  const rosterGrid = document.getElementById("artistRosterGrid");
  const artistSearch = document.getElementById("artistSearch");
  const rosterCount = document.getElementById("rosterCount");
  const artistGenre = document.getElementById("artistGenre");
  const artistReset = document.getElementById("artistReset");
  const releaseGrid = document.getElementById("releaseGrid");
  const latestPlayer = document.getElementById("latestVideoFrame");
  const latestVideoPlay = document.getElementById("latestVideoPlay");
  const latestVideoThumbnail = document.getElementById("latestVideoThumbnail");
  let activeLatest = null;
  let latestPlayerLoaded = false;

  // HOMEPAGE:AUTO-FALLBACK:START
  const FALLBACK_LATEST = {"id":"kH2m71sftRQ","contentType":"full-release","title":"Omari V – Christmas Like We Used To","artist":"Omari V","trackTitle":"Christmas Like We Used To","group":"Lovers Rock","published":"2026-12-23T18:00:12Z","url":"/releases/omari-v-christmas-like-we-used-to/"};

  const FALLBACK_RELEASES = [
    {"id":"kH2m71sftRQ","contentType":"full-release","title":"Omari V – Christmas Like We Used To","artist":"Omari V","trackTitle":"Christmas Like We Used To","group":"Lovers Rock","published":"2026-12-23T18:00:12Z","url":"/releases/omari-v-christmas-like-we-used-to/"},
    {"id":"OtnCvGspkFI","contentType":"full-release","title":"Amara Benz – Christmas Comes Alive","artist":"Amara Benz","trackTitle":"Christmas Comes Alive","group":"Pop","published":"2026-12-21T18:00:31Z","url":"/releases/amara-benz-christmas-comes-alive/"},
    {"id":"kVZYszERTBM","contentType":"full-release","title":"Ravi Heer – Dil Mangda","artist":"Ravi Heer","trackTitle":"Dil Mangda","group":"Asian","published":"2026-12-16T18:00:18Z","url":"/releases/ravi-heer-dil-mangda/"},
    {"id":"7Tc9qH7MqGc","contentType":"full-release","title":"Reiss – Scenes They'll Never See","artist":"Reiss","trackTitle":"Scenes They'll Never See","group":"UK Rap & Grime","published":"2026-12-14T18:00:01Z","url":"/releases/reiss-scenes-theyll-never-see/"},
    {"id":"X5OGlFlVLBE","contentType":"full-release","title":"Renz Cole – Still Got Smoke","artist":"Renz Cole","trackTitle":"Still Got Smoke","group":"UK Rap & Grime","published":"2026-12-09T18:00:39Z","url":"/releases/renz-cole-still-got-smoke/"},
    {"id":"mX4vYtoe1gs","contentType":"full-release","title":"Rudii Marka – Evil Can't Catch Mi","artist":"Rudii Marka","trackTitle":"Evil Can't Catch Mi","group":"Dancehall","published":"2026-12-07T18:00:31Z","url":"/releases/rudii-marka-evil-cant-catch-mi/"}
  ];
  // HOMEPAGE:AUTO-FALLBACK:END

  function validVideoId(value) {
    const id = String(value || "").trim();
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : FALLBACK_LATEST.id;
  }

  function latestTitle(release) {
    return String(release?.title || "Latest NextGen Sessions release").trim();
  }

  function latestPresentation(contentType) {
    switch (String(contentType || "").trim()) {
      case "long-mix":
        return {
          kind: "mix",
          label: "Latest mix",
          heroCta: "Explore latest mix",
          playCta: "Play full mix",
          status: "Long-form session · Now on YouTube",
          kicker: "Long-form session",
          fallback: "Latest NextGen Sessions mix"
        };
      case "album":
        return {
          kind: "album",
          label: "Latest album",
          heroCta: "Explore latest album",
          playCta: "Play full album",
          status: "Full project · Now on YouTube",
          kicker: "Full project",
          fallback: "Latest NextGen Sessions album"
        };
      default:
        return {
          kind: "release",
          label: "Latest release",
          heroCta: "Explore latest release",
          playCta: "Play latest release",
          status: "Fresh release · Now on YouTube",
          kicker: "Official release",
          fallback: "Latest NextGen Sessions release"
        };
    }
  }

  function updateLatestPlayer(release) {
    const next = {
      id: validVideoId(release?.id),
      title: latestTitle(release),
      contentType: String(release?.contentType || "full-release")
    };
    activeLatest = next;
    if (!latestPlayer) return;

    latestPlayer.dataset.videoId = next.id;
    if (latestPlayerLoaded) {
      const frame = latestPlayer.querySelector("iframe");
      if (frame && frame.dataset.videoId !== next.id) {
        frame.dataset.videoId = next.id;
        frame.title = next.title;
        frame.src = `https://www.youtube-nocookie.com/embed/${next.id}?rel=0&autoplay=1&playsinline=1`;
      }
      return;
    }

    if (latestVideoThumbnail) {
      const useYoutubeArtwork = next.contentType === "long-mix" || next.contentType === "album";
      latestVideoThumbnail.dataset.fallbackStage = useYoutubeArtwork ? "maxres" : "proxy";
      latestVideoThumbnail.src = useYoutubeArtwork
        ? `https://i.ytimg.com/vi/${next.id}/maxresdefault.jpg`
        : `/api/release-image?id=${encodeURIComponent(next.id)}`;
    }
    if (latestVideoPlay) {
      latestVideoPlay.classList.remove("is-fallback");
      latestVideoPlay.setAttribute("aria-label", `Play ${next.title}`);
    }
  }

  function loadLatestPlayer() {
    if (!latestPlayer || latestPlayerLoaded) return;
    document.dispatchEvent(new Event("ngs:hero-play"));
    const release = activeLatest || FALLBACK_LATEST;
    const frame = document.createElement("iframe");
    frame.dataset.videoId = validVideoId(release.id);
    frame.title = latestTitle(release);
    frame.loading = "eager";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.src = `https://www.youtube-nocookie.com/embed/${frame.dataset.videoId}?rel=0&autoplay=1&playsinline=1`;
    latestPlayerLoaded = true;
    latestPlayer.classList.add("is-loaded");
    latestPlayer.replaceChildren(frame);
    import('/listening-library.js').then(m=>m.recordListening({id:frame.dataset.videoId,title:frame.title})).catch(()=>{});
  }

  latestVideoPlay?.addEventListener("click", loadLatestPlayer);
  document.getElementById("latestWatchLink")?.addEventListener("click", event => {
    if (!latestPlayer || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    loadLatestPlayer();
    latestPlayer.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",block:"center"});
  });
  document.addEventListener?.("ngs:stop-hero", () => {
    if (!latestPlayerLoaded || !latestPlayer || !latestVideoPlay) return;
    latestPlayerLoaded = false;
    latestPlayer.classList.remove("is-loaded");
    latestPlayer.replaceChildren(latestVideoPlay);
    updateLatestPlayer(activeLatest || FALLBACK_LATEST);
  });
  latestVideoThumbnail?.addEventListener("error", () => {
    const id = validVideoId(activeLatest?.id || FALLBACK_LATEST.id);
    const stage = latestVideoThumbnail.dataset.fallbackStage || "proxy";
    if (stage === "proxy") {
      latestVideoThumbnail.dataset.fallbackStage = "maxres";
      latestVideoThumbnail.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
      return;
    }
    if (stage === "maxres") {
      latestVideoThumbnail.dataset.fallbackStage = "hq";
      latestVideoThumbnail.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      return;
    }
    latestVideoPlay?.classList.add("is-fallback");
  });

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
        image.hidden = true;
        image.closest(".featured-artist-card, .artist-roster-card")?.classList.remove("has-image");
      }, { once: false });
    });
  }

  function rosterCard(artist) {
    const destination = artistDestination(artist);
    const image = artistImages[artist.slug];
    const hasImage = Boolean(image?.src);
    const fallback = image?.fallback ? ` data-fallback="${escapeHtml(image.fallback)}"` : "";
    const srcset = image?.srcset ? ` srcset="${escapeHtml(image.srcset)}" sizes="(max-width: 720px) calc(50vw - 28px), (max-width: 980px) 33vw, 25vw"` : "";
    const position = escapeHtml(image?.position || "50% 38%");
    const portrait = hasImage
      ? `<img class="artist-roster-image featured-artist-image" loading="lazy" decoding="async" src="${escapeHtml(image.src)}"${srcset}${fallback} alt="${escapeHtml(artist.name)} portrait" style="--artist-image-position:${position}">`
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
    const columns=innerWidth>1200?6:innerWidth>800?4:innerWidth>500?3:2;
    return columns*(innerWidth>800&&innerHeight<540?1:2);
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
      rosterPageStatus.textContent="Page "+(rosterPage+1)+" of "+pageCount;
    }
    rosterGrid.innerHTML = filtered.length ? visible.map(rosterCard).join("") : '<p class="roster-empty">No matching artists. Try a different search or clear your filters.</p>';
    installImageFallbacks(rosterGrid);
    if (rosterCount) {
      rosterCount.textContent = term || selected !== "all" ? `${filtered.length} artist${filtered.length === 1 ? "" : "s"} found` : `${filtered.length} artists`;
    }
    if (artistReset) artistReset.hidden = !term && selected === "all";
  }

  if(rosterPagination){
    rosterPrev.addEventListener("click",()=>{rosterPage--;renderRoster(artistSearch?.value,true);});
    rosterNext.addEventListener("click",()=>{rosterPage++;renderRoster(artistSearch?.value,true);});
    let oldSize=rosterPageSize();
    window.addEventListener("resize",()=>{const size=rosterPageSize();if(size!==oldSize){oldSize=size;renderRoster(artistSearch?.value);}});
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(date);
  }

  // Only exact release pages are suitable for song CTAs; /releases/ is an archive.
  function dedicatedReleasePath(value) {
    const url = String(value || "").trim();
    return /^\/releases\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(url) ? url : "";
  }

  function latestDestination(item) {
    if (item?.contentType === "long-mix") return "/mixes/";
    if (item?.contentType === "album") return "/mixes/full-albums/";
    return dedicatedReleasePath(item?.url)
      || (safeVideoId(item?.id) ? `https://www.youtube.com/watch?v=${item.id}` : "/releases/");
  }

  function releaseCard(release) {
    const id = escapeHtml(release.id);
    const title = escapeHtml(release.title || "NextGen Sessions release");
    const date = formatDate(release.published);
    const destination = latestDestination(release);
    const onYoutube = destination.startsWith("https://www.youtube.com/watch?v=");
    return `
      <a class="release-card" data-video-id="${id}" href="${escapeHtml(destination)}"${onYoutube ? ' target="_blank" rel="noopener noreferrer"' : ""}>
        <img loading="lazy" decoding="async" src="/api/release-image?id=${encodeURIComponent(release.id)}&size=card" alt="${title} release thumbnail">
        <div class="release-meta">
          <span class="tag">Official release</span>
          <h3>${title}</h3>
          <p>Play here</p>
          ${date ? `<span class="release-date">${escapeHtml(date)}</span>` : ""}
        </div>
      </a>`;
  }

  // Personalise only the six-card shelf; the editorial hero and latest player remain unchanged.
  function homeRecommendations(releases, data) {
    const eligible = releases.filter(x => x.contentType === "full-release" && dedicatedReleasePath(x.url) && safeVideoId(x.id) && Number.isFinite(Date.parse(x.published)) && Date.parse(x.published) <= Date.now());
    const byId = new Map(eligible.map(x => [x.id,x]));
    const artists = new Map(), genres = new Map(), seen = new Set(), queued = new Set();
    const norm = x => String(x || "").normalize("NFKC").trim().toLowerCase();
    const add = (map,key,weight) => { if(key) map.set(key,(map.get(key)||0)+weight); };
    for(const [key,weight] of [["recent",2],["favorites",4]]) {
      const entries=Array.isArray(data?.[key])?data[key]:[];
      const unique=new Set();
      for(const [i,entry] of entries.slice(0,key==="recent"?30:100).entries()){
        const id=entry?.id;if(unique.has(id))continue;unique.add(id);seen.add(id);
        const item=byId.get(id);if(!item)continue;
        const w=weight*(key==="recent"?1/(1+i/10):1);
        add(artists,norm(item.artist),w);add(genres,norm(item.group),w);
      }
    }
    for(const x of Array.isArray(data?.queue)?data.queue:[])queued.add(x?.id);
    if(!artists.size&&!genres.size)return [];
    const ranked=eligible.filter(x=>!seen.has(x.id)&&!queued.has(x.id)).map(x=>({...x,personalScore:3*(artists.get(norm(x.artist))||0)+(genres.get(norm(x.group))||0)})).filter(x=>x.personalScore>0).sort((a,b)=>b.personalScore-a.personalScore||Date.parse(b.published)-Date.parse(a.published)||a.id.localeCompare(b.id));
    const selected=[],counts=new Map(),ids=new Set();
    for(const x of ranked){const name=norm(x.artist);if(ids.has(x.id)||(counts.get(name)||0)>=2)continue;ids.add(x.id);counts.set(name,(counts.get(name)||0)+1);selected.push(x);if(selected.length===6)break;}
    return selected;
  }

  function renderHomeShelf(releases, verifiedCatalogue) {
    if(!releaseGrid)return;
    const heading=document.getElementById("releases-title");
    const toggle=document.getElementById("homeDiscoveryToggle");
    const trendingToggle=document.getElementById("homeTrendingToggle");
    const latest=releases.slice(0,6);
    let recommended=[], trending=[], preference="";
    try {
      const data=JSON.parse(localStorage.getItem("ngs-listening-library-v1")||"{}");
      preference=localStorage.getItem("ngs-home-shelf-v1")||"";
      if(verifiedCatalogue)recommended=homeRecommendations(verifiedCatalogue,data);
    } catch {}
    const available=recommended.length===6;
    let mode=available&&preference!=="latest"?"personal":"latest";
    function paint(){
      const personal=mode==="personal", isTrending=mode==="trending";
      if(heading)heading.textContent=isTrending?"Trending this week":personal?"For you":"Latest releases";
      releaseGrid.toggleAttribute?.("data-trending-feed",isTrending);
      releaseGrid.innerHTML=(isTrending?trending:personal?recommended:latest).map(releaseCard).join("");
      if(toggle){
        toggle.hidden=!available;
        toggle.textContent=personal?"Latest releases":"For you";
        toggle.setAttribute("aria-label",personal?"Show latest releases":"Show personalised recommendations");
        toggle.setAttribute("aria-pressed",String(personal));
      }
      if(trendingToggle){
        trendingToggle.hidden=trending.length<2;
        trendingToggle.textContent=isTrending?"Latest releases":"Trending";
        trendingToggle.setAttribute("aria-label",isTrending?"Show latest releases":"Show trending releases this week");
        trendingToggle.setAttribute("aria-pressed",String(isTrending));
        trendingToggle.title=isTrending?"Return to latest releases":"Ranked by recent on-site listening and discovery activity";
      }
    }
    if(toggle)toggle.onclick=()=>{
      mode=mode==="personal"?"latest":"personal";
      try{localStorage.setItem("ngs-home-shelf-v1",mode);}catch{}
      paint();
    };
    if(trendingToggle)trendingToggle.onclick=()=>{
      if(trending.length<2)return;
      mode=mode==="trending"?"latest":"trending";
      paint();
    };
    paint();
    // Use only ranked URLs from the genuine first-party feed, matched back to
    // the verified public catalogue. Never substitute invented rankings.
    if(trendingToggle&&verifiedCatalogue?.length){
      const byUrl=new Map(verifiedCatalogue.filter(x=>x.contentType==="full-release"&&dedicatedReleasePath(x.url)&&safeVideoId(x.id)&&Date.parse(x.published)<=Date.now()).map(x=>[x.url,x]));
      fetchJson("/api/trending").then(payload=>{
        if(payload?.active!==true||!Array.isArray(payload.releases))return;
        const seen=new Set();
        trending=payload.releases.slice().sort((a,b)=>a.rank-b.rank).flatMap(item=>{
          if(!Number.isInteger(item?.rank)||item.rank<1||seen.has(item.url)||!byUrl.has(item.url))return [];
          seen.add(item.url);
          return [byUrl.get(item.url)];
        }).slice(0,6);
        if(trending.length>=2)trendingToggle.hidden=false;
      }).catch(()=>{ /* Keep Latest / For you available if the feed is unavailable. */ });
    }
  }

  function updateLatest(payload) {
    const releases = Array.isArray(payload?.releases) && payload.releases.length
      ? payload.releases
      : (Array.isArray(payload?.items) && payload.items.length ? payload.items : FALLBACK_RELEASES);
    const latest = payload?.latest?.id ? payload.latest : (releases[0] || FALLBACK_LATEST);

    const latestTitle = document.getElementById("latestVideoTitle");
    const latestDate = document.getElementById("latestVideoDate");
    const latestLink = document.getElementById("latestWatchLink");
    const heroLink = document.getElementById("heroLatestLink");
    const latestStatus = document.getElementById("latestStatus");
    const latestTypeLabel = document.getElementById("latestTypeLabel");
    const latestKicker = document.getElementById("latestKicker");
    const latestArtist = document.getElementById("latestArtist");
    const latestGenre = document.getElementById("latestGenre");
    const latestPlayCopy = document.getElementById("latestPlayCopy");
    const latestShell = document.querySelector(".media-shell");
    const presentation = latestPresentation(latest.contentType);

    updateLatestPlayer(latest);
    if (latestTitle) latestTitle.textContent = latest.trackTitle || latest.title || presentation.fallback;
    if (latestDate) {
      const date = formatDate(latest.published);
      latestDate.textContent = date ? `Published ${date}` : presentation.fallback;
    }
    if (latestTypeLabel) latestTypeLabel.textContent = presentation.label;
    if (latestArtist && latestGenre) {
      latestArtist.textContent = latest.artist || presentation.kicker;
      latestGenre.textContent = latest.group || "";
    } else if (latestKicker) latestKicker.textContent = [latest.artist, latest.group].filter(Boolean).join(" · ") || presentation.kicker;
    if (latestPlayCopy) latestPlayCopy.textContent = presentation.playCta;
    if (latestShell) {
      latestShell.dataset.contentKind = presentation.kind;
      latestShell.setAttribute("aria-label", `${presentation.label}: ${latest.title || presentation.fallback}`);
    }

    const watchUrl = `https://www.youtube.com/watch?v=${latest.id}`;
    const releaseUrl = latestDestination(latest);
    if (latestLink) latestLink.href = watchUrl;
    if (heroLink) {
      heroLink.href = releaseUrl;
      heroLink.textContent = presentation.heroCta;
      if (releaseUrl.startsWith("https://www.youtube.com/watch?v=")) {
        heroLink.textContent = "Watch latest release on YouTube";
        heroLink.setAttribute("target", "_blank");
        heroLink.setAttribute("rel", "noopener noreferrer");
      } else {
        heroLink.removeAttribute("target");
        heroLink.removeAttribute("rel");
      }
    }

    if (latestStatus) latestStatus.textContent = "NextGen Sessions Original";

    const releaseOnly = releases.filter(item => item?.contentType === "full-release");
    renderHomeShelf(releaseOnly,payload?.verifiedCatalogue);
  }

  renderRoster("");

  if (artistSearch) {
    artistSearch.addEventListener("input", event => renderRoster(event.target.value));
  }

  if (artistGenre) artistGenre.addEventListener("change", () => renderRoster(artistSearch?.value));
  if (artistReset) artistReset.addEventListener("click", () => {
    if (artistSearch) artistSearch.value = "";
    if (artistGenre) artistGenre.value = "all";
    renderRoster("");
    artistSearch?.focus();
  });

  function safeVideoId(value) {
    const id = String(value || "").trim();
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
  }

  function normaliseHomepageRelease(release) {
    const id = safeVideoId(release?.id);
    const contentType = String(release?.contentType || "").trim();
    const releaseUrl = String(release?.url || "").trim();
    const searchableTitle = `${String(release?.title || "")} ${String(release?.rawTitle || "")}`;
    const published = String(release?.published || "").trim();
    const timestamp = Date.parse(published);
    // Public channel feeds include Shorts. Fail closed unless the full-length duration is verified.
    // Curated releases can include genuine sub-three-minute singles and remain eligible.
    const fromChannelFeed = ["public-youtube-channel-feed", "youtube-channel-feed"]
      .includes(String(release?.discoverySource || "").trim());
    const durationSeconds = Number(release?.durationSeconds || 0);
    const minimumFeedSeconds = contentType === "long-mix" ? 600 : 181;
    const validFeedDuration = !fromChannelFeed || (Number.isFinite(durationSeconds) && durationSeconds >= minimumFeedSeconds);
    const validDestination = contentType === "full-release"
      ? /^\/releases\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?$/.test(releaseUrl)
      : (contentType === "long-mix"
        ? /^\/mixes(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?\/$/.test(releaseUrl)
        : (contentType === "album" && releaseUrl === "/mixes/full-albums/"));
    if (
      !id ||
      !["full-release", "long-mix", "album"].includes(contentType) ||
      !validDestination ||
      !validFeedDuration ||
      !Number.isFinite(timestamp) || timestamp > Date.now() ||
      /\b(?:shorts?|teaser|trailer|promo|preview|incoming|announcement|announcing|new\s+drop|coming soon|out tomorrow|out tonight|out now)\b|#shorts/i.test(searchableTitle)
    ) return null;
    const artist = String(release?.artist || "").trim();
    const releaseTitle = String(release?.title || "").trim();
    const hasArtistPrefix = artist && releaseTitle.toLowerCase().startsWith(artist.toLowerCase());
    const title = artist && releaseTitle && !hasArtistPrefix
      ? `${artist} – ${releaseTitle}`
      : (releaseTitle || "Latest NextGen Sessions release");
    return {
      id,
      contentType,
      title,
      artist,
      trackTitle: String(release?.trackTitle || (artist && releaseTitle.startsWith(`${artist} – `) ? releaseTitle.slice(artist.length + 3) : releaseTitle)),
      group: String(release?.group || "").trim(),
      published,
      durationSeconds,
      discoverySource: String(release?.discoverySource || ""),
      url: releaseUrl
    };
  }

  function releaseTimestamp(release) {
    return Date.parse(release?.published || "") || 0;
  }

  function uniqueHomepageReleases(releases) {
    const seen = new Set();
    return releases.filter(release => {
      if (!release?.id || seen.has(release.id)) return false;
      seen.add(release.id);
      return true;
    });
  }

  function payloadReleases(payload) {
    const items = Array.isArray(payload?.releases) && payload.releases.length
      ? payload.releases
      : (Array.isArray(payload?.items) ? payload.items : []);
    return items
      .map(normaliseHomepageRelease)
      .filter(item => item?.contentType === "full-release");
  }

  function mergeHomepageReleases(releases) {
    const byId = new Map();
    releases.forEach(release => {
      if (!release?.id) return;
      const existing = byId.get(release.id);
      if (!existing || releaseTimestamp(release) > releaseTimestamp(existing)) {
        byId.set(release.id, release);
      }
    });
    return [...byId.values()].sort((a, b) => releaseTimestamp(b) - releaseTimestamp(a));
  }

  function buildHomepagePayload(apiPayload, feedPayload, cataloguePayload) {
    const apiReleases = payloadReleases(apiPayload);
    // The static verified catalogue remains available even when the live API is down.
    const catalogueReleases = payloadReleases(cataloguePayload);
    // Validate as an untrusted channel-feed item even when the feed omits its source label.
    const feedLatest = normaliseHomepageRelease(feedPayload?.latest
      ? { ...feedPayload.latest, discoverySource: "public-youtube-channel-feed" }
      : null);
    const fallbackReleases = FALLBACK_RELEASES
      .map(normaliseHomepageRelease)
      .filter(Boolean);

    // Resolve the exact song page by YouTube ID, never by a guessed title/slug.
    // Unverified feed URLs such as /releases/ cannot override a verified page.
    const verifiedPaths = new Map();
    for (const item of [...fallbackReleases, ...apiReleases, ...catalogueReleases]) {
      const path = dedicatedReleasePath(item.url);
      if (path) verifiedPaths.set(item.id, path);
    }
    const metadataById = new Map();
    for (const item of [...fallbackReleases, ...apiReleases, ...catalogueReleases]) {
      if (dedicatedReleasePath(item.url)) metadataById.set(item.id, item);
    }
    const resolveRelease = item => {
      const metadata = metadataById.get(item?.id);
      if (metadata) return metadata;
      if (item?.contentType !== "full-release") return item;
      // The verified catalogue owns all metadata for a known video ID, including publication time.
      return { ...item, url: verifiedPaths.get(item.id) || item.url };
    };

    // Keep the recent-release grid aligned with the published archive whenever the
    // complete catalogue is available. The hero may still preview a verified public
    // channel upload while the next catalogue build is pending.
    const releaseCandidates = [...catalogueReleases, ...apiReleases, ...(feedLatest?.contentType === "full-release" ? [feedLatest] : []), ...fallbackReleases];
    const releases = uniqueHomepageReleases(mergeHomepageReleases(releaseCandidates.map(resolveRelease)));

    const apiLatest = normaliseHomepageRelease(apiPayload?.latest);
    const fallbackLatest = normaliseHomepageRelease(FALLBACK_LATEST);
    let remembered = null;
    try { remembered = normaliseHomepageRelease(JSON.parse(window.localStorage.getItem("ngs-verified-latest-v1") || "null")); } catch (_) {}
    const latest = [apiLatest, feedLatest, fallbackLatest, releases[0], remembered]
      .filter(Boolean)
      .map(resolveRelease)
      .sort((a, b) => releaseTimestamp(b) - releaseTimestamp(a))[0] || FALLBACK_LATEST;

    try { window.localStorage.setItem("ngs-verified-latest-v1", JSON.stringify(latest)); } catch (_) {}
    return { latest, releases, verifiedCatalogue: cataloguePayload?.source === "curated-youtube-playlists" ? catalogueReleases : null };
  }

  async function fetchJson(url) {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      // Revalidate catalogue responses instead of discarding cached validators.
      cache: "no-cache"
    });
    if (!response.ok) throw new Error(`${url} returned ${response.status}`);
    return response.json();
  }

  if (latestPlayer || releaseGrid) {
    Promise.allSettled([
      fetchJson("/api/latest?v=r8"),
      fetchJson("/latest-feed.json?v=3"),
      fetchJson("/releases.json?v=latest-links1")
    ]).then(results => {
      const apiPayload = results[0]?.status === "fulfilled" ? results[0].value : {};
      const feedPayload = results[1]?.status === "fulfilled" ? results[1].value : {};
      const cataloguePayload = results[2]?.status === "fulfilled" ? results[2].value : {};
      updateLatest(buildHomepagePayload(apiPayload, feedPayload, cataloguePayload));
    }).catch(() => updateLatest({
      latest: FALLBACK_LATEST,
      releases: FALLBACK_RELEASES
    }));
  }
})();