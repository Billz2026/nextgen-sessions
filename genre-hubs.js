(function () {
  "use strict";

  if (!document.querySelector('script[src="/site-metrics.js"]')) {
    const metrics = document.createElement("script");
    metrics.src = "/site-metrics.js";
    metrics.async = true;
    document.head.append(metrics);
  }

  const LANES = {
    "uk-rap-grime": { name: "UK Rap & Grime", groups: ["UK Rap & Grime"], artistTerms: ["uk rap", "grime"] },
    "hip-hop-g-funk": { name: "Hip-Hop & G-Funk", groups: ["Hip-Hop / G-Funk"], artistTerms: ["hip-hop", "g-funk"] },
    "us-drill": { name: "US Drill", groups: ["US Drill"], artistTerms: ["us drill"] },
    "pop": { name: "Pop", groups: ["Pop"], artistTerms: ["pop"] },
    dancehall: { name: "Dancehall", groups: ["Dancehall"], artistTerms: ["dancehall"] },
    "reggae-lovers-rock": { name: "Reggae & Lovers Rock", groups: ["Reggae", "Lovers Rock"], artistTerms: ["reggae", "lovers rock"] },
    "rnb-soul": { name: "R&B & Soul", groups: ["R&B & Soul"], artistTerms: ["r&b"] },
    "global-sounds": { name: "Global Sounds", groups: ["Asian", "Arabic", "Late Night Afro", "Late Night Vibes"], artistTerms: ["punjabi", "south asian", "arabic", "afro"] },
  };

  const artists = Array.isArray(window.NGS_ARTISTS) ? window.NGS_ARTISTS : [];
  const images = window.NGS_ARTIST_IMAGES && typeof window.NGS_ARTIST_IMAGES === "object" ? window.NGS_ARTIST_IMAGES : {};

  function esc(value) {
    return String(value || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  function laneReleases(releases, lane) {
    return releases.filter(item => lane.groups.includes(String(item.group || "").trim()));
  }

  function laneArtists(lane) {
    return artists.filter(artist => {
      const genre = String(artist.genre || "").toLowerCase();
      return lane.artistTerms.some(term => genre.includes(term));
    });
  }

  function formatDate(value) {
    if (!value) return "Official release";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Official release";
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
  }

  function releaseCard(item, featured = false) {
    const artist = esc(item.artist);
    const title = esc(item.title);
    const group = esc(item.group);
    const id = encodeURIComponent(String(item.id || ""));
    const url = esc(item.url || "/releases/");
    return `<a class="genre-release-card" href="${url}" data-video-id="${esc(item.id)}"><div class="genre-release-art"><img loading="lazy" decoding="async" src="/api/release-image?id=${id}&amp;size=card" alt="${title} by ${artist}"></div><div class="genre-release-body"><span class="tag">${group}</span><h3>${title}</h3><p>${artist}</p><span class="genre-release-date">${esc(formatDate(item.published))}</span>${featured ? '<span class="genre-feature-action">Listen Now →</span>' : ""}</div></a>`;
  }

  function artistCard(artist, featured = false) {
    const image = images[artist.slug];
    const hasImage = Boolean(image?.src);
    const imageMarkup = hasImage ? `<img loading="lazy" decoding="async" src="${esc(image.src)}"${image.srcset ? ` srcset="${esc(image.srcset)}" sizes="(max-width: 700px) calc(100vw - 40px), (max-width: 1000px) 50vw, 25vw"` : ""} alt="${esc(artist.name)} portrait" style="--artist-position:${esc(image.position || "50% 38%")}">` : "";
    return `<a class="genre-artist-card${hasImage ? "" : " no-image"}" href="/artists/${esc(artist.slug)}/">${imageMarkup}<div class="genre-artist-copy"><span>${esc(artist.genre)}</span><h3>${esc(artist.name)}</h3><p>${esc(artist.summary)}</p>${featured ? '<span class="genre-feature-action">Explore Artist →</span>' : ""}</div></a>`;
  }

  function updateIndex(releases, catalogueLoaded) {
    Object.entries(LANES).forEach(([slug, lane]) => {
      const lanePeople = laneArtists(lane);
      const laneItems = catalogueLoaded ? laneReleases(releases, lane) : [];
      document.querySelectorAll(`[data-lane-count="${slug}"]`).forEach(node => {
        node.textContent = catalogueLoaded ? `${laneItems.length} ${laneItems.length===1?"release":"releases"} · ${lanePeople.length} ${lanePeople.length===1?"artist":"artists"}` : `${lanePeople.length} ${lanePeople.length===1?"artist":"artists"}`;
      });
      if (catalogueLoaded) {
        const image = document.querySelector(`[data-lane-image="${slug}"]`);
        if (image && laneItems[0]?.id) {
          image.src = `/api/release-image?id=${encodeURIComponent(laneItems[0].id)}&size=card`;
          image.alt = `${lane.name} latest release artwork`;
        }
      }
    });

    const releaseTotal = document.querySelector("[data-genre-total-releases]");
    const artistTotal = document.querySelector("[data-genre-total-artists]");
    if (releaseTotal && catalogueLoaded) releaseTotal.textContent = String(releases.length);
    if (artistTotal) artistTotal.textContent = String(artists.length);
  }

  function installJourney(page,lane,items){
    const actions=page.querySelector(".genre-hero-actions");if(!actions||actions.querySelector("[data-genre-journey]"))return;
    const valid=x=>/^[A-Za-z0-9_-]{11}$/.test(x?.id)&&Number.isFinite(Date.parse(x.published))&&Date.parse(x.published)<=Date.now();
    const singles=items.filter(x=>valid(x)&&x.contentType==="full-release").sort((a,b)=>Date.parse(b.published)-Date.parse(a.published));
    if(!singles.length)return;
    const status=document.createElement("span");status.className="sr-only";status.setAttribute("role","status");
    const button=(label,shuffle)=>{const b=document.createElement("button");b.type="button";b.className="button button-secondary";b.textContent=label;b.dataset.genreJourney=shuffle?"shuffle":"start";b.onclick=async()=>{
      const buttons=[...actions.querySelectorAll("[data-genre-journey]")];buttons.forEach(x=>x.disabled=true);status.textContent="Building listening journey";
      try{
        const norm=x=>String(x||"").trim().toLowerCase();
        const artistNames=new Set([...laneArtists(lane).map(x=>norm(x.name)),...singles.map(x=>norm(x.artist))]);
        const collectionMap={"Dancehall":["dancehall"],"UK Rap & Grime":["uk-rap","grime"],"Hip-Hop & G-Funk":["hip-hop"],"Global Sounds":["bhangra"]};
        async function load(url,key,source){try{const r=await fetch(url,{cache:"no-cache"});if(!r.ok)return [];const data=await r.json();return data.source===source&&Array.isArray(data[key])?data[key]:[];}catch{return [];}}
        const [albums,mixes,library]=await Promise.all([load("/albums.json","albums","youtube-album-playlist"),load("/mixes.json","mixes","youtube-mix-archives-and-channel-uploads"),import("/listening-library.js?v=20261204-journey34")]);
        const pool=[...singles];if(shuffle)for(let i=pool.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[pool[i],pool[k]]=[pool[k],pool[i]];}
        const diverse=[],remaining=[],seen=new Set();for(const x of pool){const artist=norm(x.artist);if(!seen.has(artist)){seen.add(artist);diverse.push(x);}else remaining.push(x);}
        const journey=[...diverse,...remaining].slice(0,12).map(x=>({id:x.id,title:x.artist+" — "+x.title}));
        const album=albums.filter(x=>valid(x)&&artistNames.has(norm(x.artist))&&x.albumTitle).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published))[0];
        const mix=mixes.filter(x=>valid(x)&&x.contentType==="long-mix"&&(collectionMap[lane.name]||[]).includes(x.collection)).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published))[0];
        if(album)journey.push({id:album.id,title:album.artist+" — "+album.albumTitle+" (Full album)"});
        if(mix)journey.push({id:mix.id,title:mix.title});
        const result=library.appendJourney(journey);if(!result)throw Error("Storage unavailable");
        if(!result.added){status.textContent="Already queued or queue full. Opening your queue.";location.href="/library/?view=queue";return;}
        location.href="/library/?view=queue"+(result.wasEmpty?"&journey="+encodeURIComponent(result.firstId):"");
      }catch{status.textContent="Unable to prepare journey. Please try again.";b.textContent="Try again";buttons.forEach(x=>x.disabled=false);}
    };return b;};
    actions.append(button("Start journey",false),button("Shuffle journey",true),status);
  }

  function renderHub(releases, catalogueLoaded) {
    const page = document.querySelector("[data-genre-slug]");
    if (!page) return;
    const slug = String(page.dataset.genreSlug || "").trim();
    const lane = LANES[slug];
    if (!lane) return;

    const lanePeople = laneArtists(lane);
    const laneItems = catalogueLoaded ? laneReleases(releases, lane) : [];
    if(catalogueLoaded)installJourney(page,lane,laneItems);
    const releaseCount = document.querySelector("[data-hub-release-count]");
    const artistCount = document.querySelector("[data-hub-artist-count]");
    if (releaseCount && catalogueLoaded) releaseCount.textContent = String(laneItems.length);
    if (artistCount) artistCount.textContent = String(lanePeople.length);
    const smallDivision = slug === "pop" || slug === "us-drill";
    const updateCountLabel = (node, noun) => {
      if (node?.nextElementSibling) node.nextElementSibling.textContent = noun + (Number(node.textContent) === 1 ? "" : "s");
    };
    updateCountLabel(releaseCount, "Release");
    updateCountLabel(artistCount, "Artist");

    if (catalogueLoaded && laneItems[0]) {
      const heroImage = document.querySelector("[data-genre-hero-image]");
      const latestLink = document.querySelector("[data-genre-latest-link]");
      if (heroImage) {
        heroImage.src = `/api/release-image?id=${encodeURIComponent(laneItems[0].id)}`;
        heroImage.alt = `${laneItems[0].title} by ${laneItems[0].artist}`;
      }
      if (latestLink) {
        latestLink.href = laneItems[0].url || "/releases/";
        latestLink.textContent = `Latest: ${laneItems[0].title}`;
      }
    }

    const releaseGrid = document.querySelector("[data-genre-release-grid]");
    if (releaseGrid && catalogueLoaded) {
      releaseGrid.innerHTML = laneItems.length ? laneItems.map(item => releaseCard(item, smallDivision && laneItems.length === 1)).join("") : '<p class="genre-loading">No releases are currently published in this lane.</p>';
    }

    const artistGrid = document.querySelector("[data-genre-artist-grid]");
    if (artistGrid) {
      artistGrid.innerHTML = lanePeople.length ? lanePeople.map(artist => artistCard(artist, smallDivision && lanePeople.length === 1)).join("") : '<p class="genre-loading">Artist profiles for this lane are being prepared.</p>';
    }

    const relatedGrid = document.querySelector("[data-related-genres]");
    if (relatedGrid) {
      relatedGrid.innerHTML = Object.entries(LANES).filter(([key]) => key !== slug).slice(0, 3).map(([key, item]) => `<a class="genre-related-card" href="/genres/${key}/"><span>Genre hub</span><strong>${esc(item.name)}</strong></a>`).join("");
    }
  }

  async function init() {
    let releases = [];
    let catalogueLoaded = false;
    try {
      const response = await fetch("/releases.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`Catalogue request failed: ${response.status}`);
      const payload = await response.json();
      releases = payload.source==="curated-youtube-playlists"&&Array.isArray(payload.releases) ? payload.releases : [];
      catalogueLoaded = releases.length > 0;
      if (!catalogueLoaded) throw new Error("Catalogue returned no releases");
    } catch (_error) {
      // Retain server-rendered fallback releases if the catalogue is unavailable.
    }

    updateIndex(releases, catalogueLoaded);
    renderHub(releases, catalogueLoaded);
  }

  init();
})();
