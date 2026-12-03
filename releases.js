(function () {
  "use strict";

  if (!document.querySelector('script[src="/site-metrics.js"]')) {
    const metrics = document.createElement("script");
    metrics.src = "/site-metrics.js";
    metrics.async = true;
    document.head.append(metrics);
  }

  const grid = document.getElementById("releaseArchiveGrid");
  if (!grid) return;

  const search = document.getElementById("releaseSearch");
  const controls = document.getElementById("releaseArchiveControls");
  const count = document.getElementById("releaseCount");
  const empty = document.getElementById("releaseArchiveEmpty");
  const clear = document.getElementById("clearReleaseFilters");
  const filterButtons = [...document.querySelectorAll(".release-filter")];
  const artists = Array.isArray(window.NGS_ARTISTS) ? window.NGS_ARTISTS : [];

  const artistGroups = {
    "dancehall & reggae": "Dancehall",
    "jamaican dancehall": "Dancehall",
    "dark melodic dancehall": "Dancehall",
    "dancehall": "Dancehall",
    "reggae / dancehall": "Dancehall",
    "jamaican reggae": "Reggae",
    "straight reggae": "Reggae",
    "reggae / soul": "Reggae",
    "reggae": "Reggae",
    "uk rap": "UK Rap & Grime",
    "uk rap / grime": "UK Rap & Grime",
    "west coast hip-hop": "Hip-Hop / G-Funk",
    "new york hip-hop": "Hip-Hop / G-Funk",
    "hip-hop": "Hip-Hop / G-Funk",
    "us drill": "US Drill",
    "hip-hop / soul": "Hip-Hop / G-Funk",
    "hip-hop / r&b": "Hip-Hop / G-Funk",
    "uk r&b": "R&B & Soul",
    "r&b / soul": "R&B & Soul",
    "soul / r&b": "R&B & Soul",
    "r&b": "R&B & Soul",
    "pop": "Pop",
    "80s pop": "Pop",
    "synth-pop": "Pop",
    "punjabi / bhangra": "Global Sounds",
    "arabic soul / oud": "Global Sounds",
    "global pop": "Global Sounds",
    "pop / r&b": "Global Sounds"
  };

  const releaseOverrides = {
    "5YgrpFXZ92Q": { artist: "Rudii Marka", title: "Marked for War", group: "Dancehall" },
    "zrnWeU7KRS0": { artist: "Mizzy G", title: "Corner To Crown", group: "UK Rap & Grime" },
    "U6lh9buVYHg": { artist: "Reeko", title: "Smile Wid Knife", group: "Dancehall" },
    "oc7Cryy5xTM": { artist: "Reeko", title: "Nuff Man A Watch", group: "Dancehall" },
    "JwFCGCLWw0I": { artist: "Renz Cole", title: "Outside Till Late", group: "UK Rap & Grime" },
    "s0ZS2HJjw2M": { artist: "Renz Cole", title: "False Nine", group: "UK Rap & Grime" },
    "yU4fK6aSqEg": { artist: "Renz Cole", title: "Playmaker", group: "UK Rap & Grime" },
    "Xj806cr_eS4": { artist: "Jay Starks", title: "Queens in My Soul", group: "Hip-Hop / G-Funk" },
    "ESEyLheoF9Q": { artist: "Kastro", title: "Urban Reign", group: "UK Rap & Grime" },
    "ZR6vqKxmngw": { artist: "Kemar Ranka", title: "Top Ranka", group: "Dancehall" },
    "VwLzUxVabSQ": { artist: "Reeko", title: "Mi Call Di Shots", group: "Dancehall" }
  };

  const fallbackReleases = Object.entries(releaseOverrides).map(([id, release]) => ({
    id,
    title: `${release.artist} - ${release.title}`,
    published: ""
  }));

  const year = document.getElementById("releaseYear");
  const sort = document.getElementById("releaseSort");
  const reset = document.getElementById("resetArchive");
  const more = document.getElementById("archiveMore");
  const progress = document.getElementById("archiveProgress");
  const pageSize = () => { const w=innerWidth,h=innerHeight;const cols=w>=1400?6:w>=1000?5:w>=680?3:2;const rows=w>=1000&&h>=650?2:w>=1000?1:3;grid.style.setProperty("--catalogue-cols",cols);grid.style.setProperty("--catalogue-rows",rows);return cols*rows; };
  let page = 0;
  const prev = document.getElementById("prevReleases");
  let catalogue = [];
  let activeFilter = "All";
  let activeCard = null;

  function normaliseText(value) {
    return String(value || "").toLowerCase().replace(/[’‘]/g, "'").trim();
  }

  function findArtist(rawTitle) {
    const haystack = normaliseText(rawTitle);
    return [...artists]
      .sort((a, b) => b.name.length - a.name.length)
      .find(artist => haystack.includes(normaliseText(artist.name))) || null;
  }

  function inferGroup(rawTitle, artist) {
    const title = normaliseText(rawTitle);
    const mapped = artistGroups[normaliseText(artist?.genre)];
    if (mapped) return mapped;
    if (/dancehall|gully/.test(title)) return "Dancehall";
    if (/reggae/.test(title)) return "Reggae";
    if (/uk rap|grime|london rap/.test(title)) return "UK Rap & Grime";
    if (/r&b|rnb|soul/.test(title)) return "R&B & Soul";
    if (/\b(?:us|usa|american) drill\b/i.test(title)) return "US Drill";
    if (/\bpop\b|synth.pop/i.test(title)) return "Pop";
    if (/punjabi|bhangra|arabic|oud|global|afro|latin/.test(title)) return "Global Sounds";
    return "Hip-Hop / G-Funk";
  }

  function cleanReleaseTitle(rawTitle, artistName) {
    const segments = String(rawTitle || "")
      .split("|")
      .map(part => part.trim())
      .filter(Boolean);
    const artistPattern = artistName
      ? new RegExp(artistName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
      : null;
    const bestSegment = artistPattern
      ? (segments.find(segment => artistPattern.test(segment) && /[-–—]/.test(segment)) || segments.find(segment => artistPattern.test(segment)))
      : segments[0];
    let title = bestSegment || String(rawTitle || "NextGen Sessions release").trim();

    if (artistPattern && artistPattern.test(title)) {
      title = title.replace(new RegExp(`^.*?${artistPattern.source}\\s*[-–—:]\\s*`, "i"), "");
      title = title.replace(new RegExp(`^${artistPattern.source}\\s+`, "i"), "");
      if (normaliseText(title) === normaliseText(artistName)) title = "";
    }

    title = title
      .replace(/\s+(uk rap|grime|dancehall|reggae|hip-?hop|r&b|rnb|soul|afro swing|global pop)\s+20\d{2}$/i, "")
      .replace(/\s*(?:[-–—]\s*)?\d{1,2}(?:st|nd|rd|th)?\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)(?:\s+20\d{2})?$/i, "")
      .replace(/\s+(official\s+(music\s+)?video|official\s+audio|visuali[sz]er|lyric\s+video)$/i, "")
      .replace(/\s+\|\s+.*$/i, "")
      .trim();

    return title || segments[0] || "NextGen Sessions release";
  }

  function prepareRelease(release) {
    if (release?.artist && release?.title && release?.group) {
      return {
        ...release,
        rawTitle: release.rawTitle || `${release.artist} - ${release.title}`
      };
    }

    const override = releaseOverrides[release.id];
    if (override) {
      return { ...release, ...override, rawTitle: release.title || override.title };
    }

    const artist = findArtist(release.title);
    if (!artist) return null;

    const title = cleanReleaseTitle(release.title, artist.name);
    if (!title || normaliseText(title) === normaliseText(artist.name)) return null;

    return {
      ...release,
      artist: artist.name,
      title,
      group: inferGroup(release.title, artist),
      rawTitle: release.title || ""
    };
  }

  function uniquePreparedReleases(releases) {
    const seen = new Set();
    return releases.filter(release => {
      const key = normaliseText(`${release.artist}|${release.title}`);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(date);
  }

  function releasePath(release) {
    if (String(release?.url || "").startsWith("/releases/")) return release.url;
    const slug = String(release?.slug || `${release?.artist || "release"}-${release?.title || "track"}`)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[’‘']/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase();
    return `/releases/${slug || "release"}/`;
  }

  function imageForCard(card) {
    const image = document.createElement("img");
    image.loading = "eager";
    image.decoding = "async";
    image.src = card.dataset.imageSrc || "";
    image.alt = card.dataset.imageAlt || "";
    const glow = () => { const art = card.querySelector(".archive-release-art"); if (art && image.src) art.style.setProperty("--release-art", "url(" + JSON.stringify(image.currentSrc || image.src) + ")"); };
    image.addEventListener("load", glow); glow();
    image.addEventListener("error", () => {
      if (!image.dataset.retried && /^[A-Za-z0-9_-]{11}$/.test(card.dataset.videoId)) { image.dataset.retried="1"; image.src="https://i.ytimg.com/vi/"+card.dataset.videoId+"/hqdefault.jpg"; return; }
      image.hidden = true;
      image.closest(".archive-release-art")?.classList.add("image-unavailable");
    });
    return image;
  }

  function restoreCard(card) {
    const art = card?.querySelector(".archive-release-art");
    if (!art) return;

    const details = document.createElement("a");
    details.className = "archive-release-art-link archive-release-detail-link";
    details.href = card.dataset.releaseUrl || "/releases/";
    details.setAttribute("aria-label", `View details for ${card.dataset.videoTitle || "this release"}`);
    details.append(imageForCard(card));

    const play = document.createElement("button");
    play.className = "archive-release-play";
    play.type = "button";
    play.dataset.archivePlay = "";
    play.setAttribute("aria-label", `Play ${card.dataset.videoTitle || "this release"}`);

    art.classList.remove("image-unavailable");
    art.replaceChildren(details, play);
    card.classList.remove("is-playing");
    if (activeCard === card) activeCard = null;
  }

  function stopActiveCard() {
    if (activeCard) restoreCard(activeCard);
  }

  function playCard(card) {
    const videoId = String(card?.dataset.videoId || "").trim();
    const art = card?.querySelector(".archive-release-art");
    if (!art || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;

    if (activeCard && activeCard !== card) restoreCard(activeCard);

    const frame = document.createElement("iframe");
    frame.className = "archive-release-player";
    frame.title = card.dataset.videoTitle || "NextGen Sessions release";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.src = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&autoplay=1&playsinline=1`;

    const close = document.createElement("button");
    close.className = "archive-release-close";
    close.type = "button";
    close.dataset.archiveClose = "";
    close.textContent = "Close";
    close.setAttribute("aria-label", `Stop ${card.dataset.videoTitle || "this release"} and close player`);

    art.replaceChildren(frame, close);
    card.classList.add("is-playing");
    activeCard = card;
    import('/listening-library.js').then(m=>m.recordListening({id:videoId,title:frame.title})).catch(()=>{});
  }

  function createReleaseCard(release) {
    const card = document.createElement("article");
    card.className = "archive-release-card";
    card.dataset.releaseCard = "";
    card.dataset.videoId = release.id;
    card.dataset.videoTitle = `${release.artist} — ${release.title}`;
    card.dataset.releaseUrl = releasePath(release);
    card.dataset.imageSrc = `/api/release-image?id=${encodeURIComponent(release.id)}&size=card`;
    card.dataset.imageAlt = `${release.title} by ${release.artist}`;

    const art = document.createElement("div");
    art.className = "archive-release-art";
    art.dataset.monogram = release.artist
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0])
      .join("")
      .toUpperCase() || "NG";
    card.append(art);
    restoreCard(card);

    const body = document.createElement("div");
    body.className = "archive-release-body";
    const genre = document.createElement("span");
    genre.className = "archive-release-genre";
    genre.textContent = release.group;
    const titleLink = document.createElement("a");
    titleLink.className = "archive-release-title archive-release-detail-link";
    titleLink.href = releasePath(release);
    const title = document.createElement("h3");
    title.textContent = release.title;
    title.title = release.title;
    titleLink.append(title);
    const artist = document.createElement("p");
    artist.className = "archive-release-artist";
    artist.textContent = release.artist;
    const footer = document.createElement("div");
    footer.className = "archive-release-footer";
    const date = document.createElement("span");
    date.textContent = formatDate(release.published) || "Official release";
    const watch = document.createElement("a");
    watch.className = "archive-release-watch archive-release-detail-link";
    watch.href = releasePath(release);
    watch.textContent = "View release →";
    footer.append(date, watch);
    body.append(genre, titleLink, artist, footer);
    card.append(body);
    return card;
  }

  function releaseYear(release) {
    const date = new Date(release.published);
    return Number.isNaN(date.getTime()) ? "" : String(date.getUTCFullYear());
  }

  function populateYears() {
    if (!year) return;
    const years = [...new Set(catalogue.map(releaseYear).filter(Boolean))].sort().reverse();
    for (const value of years) year.add(new Option(value, value));
  }

  function matchesGenre(group) {
    if (activeFilter === "All") return true;
    if (activeFilter === "Reggae") return ["Reggae", "Lovers Rock"].includes(group);
    if (activeFilter === "Global Sounds") return ["Global Sounds", "Asian", "Arabic", "Late Night Afro", "Late Night Vibes"].includes(group);
    return group === activeFilter;
  }

  function render(append = false) {
    if (!append) stopActiveCard();
    const term = normaliseText(search?.value);
    const visible = catalogue.filter(release => matchesGenre(release.group)
      && (!year || year.value === "All" || releaseYear(release) === year.value)
      && (!term || normaliseText([release.title, release.artist, release.group, release.rawTitle].join(" ")).includes(term)));
    const time = item => Date.parse(item.published) || 0;
    visible.sort((a,b) => sort?.value === "artist" ? a.artist.localeCompare(b.artist,"en-GB") || a.title.localeCompare(b.title,"en-GB") : sort?.value === "oldest" ? time(a)-time(b) : time(b)-time(a));
    const size=pageSize();
    page=Math.max(0,Math.min(page,Math.ceil(visible.length/size)-1));
    grid.replaceChildren(...visible.slice(page*size,(page+1)*size).map(createReleaseCard));
    document.body.classList.add("ngs-release-ready");
    grid.classList.remove("is-loading");
    grid.setAttribute("aria-busy", "false");
    empty.hidden = visible.length !== 0;
    if (count) count.textContent = visible.length + (visible.length===1?" release":" releases");
    if (more) more.hidden = visible.length <= size;
    if (prev) prev.disabled = page === 0;
    const next = document.getElementById("loadMoreReleases");
    if (next) next.disabled = (page+1)*size >= visible.length;
    if (progress) progress.textContent = (page*size+1)+"–"+Math.min((page+1)*size,visible.length)+" of "+visible.length;
  }

  function resetFilters() {
    if (search) search.value = "";
    if (year) year.value = "All";
    if (sort) sort.value = "newest";
    setFilter("All");
  }

  function setFilter(value) {
    activeFilter = value;
    page = 0;
    filterButtons.forEach(button => {
      const selected = button.dataset.filter === value;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    render();
  }

  filterButtons.forEach(button => {
    button.addEventListener("click", () => setFilter(button.dataset.filter || "All"));
  });
  grid.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const card = target.closest("[data-release-card]");
    if (!card) return;

    if (target.closest("[data-archive-play]")) {
      event.preventDefault();
      playCard(card);
    } else if (target.closest("[data-archive-close]")) {
      event.preventDefault();
      restoreCard(card);
    }
  });
  controls?.addEventListener("submit", event => event.preventDefault());
  search?.addEventListener("input", () => { page = 0; render(); });
  year?.addEventListener("change", () => { page = 0; render(); });
  sort?.addEventListener("change", () => { page = 0; render(); });
  reset?.addEventListener("click", resetFilters);
  document.getElementById("loadMoreReleases")?.addEventListener("click", () => { page++; render(); });
  prev?.addEventListener("click",()=>{page--;render();});
  let previousSize=pageSize(); window.addEventListener("resize",()=>{if(previousSize!==pageSize()){previousSize=pageSize();page=0;render();}});
  clear?.addEventListener("click", () => {
    resetFilters();
    search?.focus();
  });

  async function loadCatalogue() {
    for (const endpoint of ["/releases.json", "/api/releases"]) {
      try {
        const response = await fetch(endpoint, {
          headers: { Accept: "application/json" },
          cache: "no-store"
        });
        if (!response.ok) continue;
        const payload = await response.json();
        if (Array.isArray(payload?.releases) && payload.releases.length) {
          return payload.releases;
        }
      } catch (_) {
        // Try the next controlled source.
      }
    }
    return [...grid.querySelectorAll("[data-release-card]")].map(card => ({id:card.dataset.videoId, artist:card.querySelector(".archive-release-artist")?.textContent, title:card.querySelector("h3")?.textContent, group:card.querySelector(".archive-release-genre")?.textContent, url:card.dataset.releaseUrl, published:card.querySelector(".archive-release-footer span")?.textContent})).filter(item => item.id && item.artist && item.title && item.group);
  }

  loadCatalogue()
    .then(releases => {
      catalogue = uniquePreparedReleases(releases.map(prepareRelease).filter(Boolean));
      populateYears();
      const popFilter = filterButtons.find(button => button.dataset.filter === "Pop");
      if (popFilter) {
        const livePop = catalogue.some(release => release.group === "Pop");
        popFilter.hidden = !livePop;
        popFilter.style.display = livePop ? "" : "none";
      }
      render();
    })
    .catch(() => {
      // Preserve the complete static catalogue if the enhanced interface fails.
      grid.setAttribute("aria-busy", "false");
    });
})();
