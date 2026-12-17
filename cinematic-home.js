(() => {
  "use strict";

  const hero = document.getElementById("home-feature");
  if (!hero) return;

  const play = document.getElementById("home-feature-play");
  const secondary = document.getElementById("home-feature-link");
  const artwork = document.getElementById("home-feature-art");
  const artist = document.getElementById("home-feature-artist");
  const genre = document.getElementById("home-feature-genre");
  const title = document.getElementById("hero-title");
  const youtube = id => `https://www.youtube.com/watch?v=${id}`;
  const validId = id => /^[A-Za-z0-9_-]{11}$/.test(id || "");
  const normalize = value => String(value || "").trim().toLowerCase();
  const types = {
    single: { catalogue: "releases", kind: "Official release", play: "Play on site" },
    album: { catalogue: "albums", kind: "Official full album", play: "Play album" },
    mix: { catalogue: "mixes", kind: "Full mix", play: "Play mix" },
  };

  play.addEventListener("click", event => {
    if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (!document.querySelector("[data-ngs-albums]") || !validId(hero.dataset.videoId)) return;
    event.preventDefault();
    document.dispatchEvent(new CustomEvent("ngs:play-docked", {
      detail: {
        id: hero.dataset.videoId, card: hero, trigger: play,
        title: title.textContent, artist: artist.textContent, kind: hero.dataset.kind,
        details: hero.dataset.details
      }
    }));
  });


  const mixSpot = document.getElementById("dashMixSpotlight");
  const mixName = document.getElementById("dash-mix-name");
  const mixMeta = document.getElementById("dash-mix-meta");
  const mixImage = mixSpot?.querySelector("img");

  function fallbackMixArt() {
    if (!mixImage || mixImage.dataset.fallback || !validId(mixSpot?.dataset.videoId)) return;
    mixImage.dataset.fallback = "1";
    mixImage.src = "https://i.ytimg.com/vi/" + mixSpot.dataset.videoId + "/hqdefault.jpg";
  }
  mixImage?.addEventListener("error", fallbackMixArt);
  if (mixImage?.complete && !mixImage.naturalWidth) fallbackMixArt();

  function syncMixSpotlight(mixes) {
    if (!mixSpot || !mixName || !mixMeta || !mixImage) return;
    const latest = (Array.isArray(mixes) ? mixes : []).filter(m => {
      const published = Date.parse(m?.published);
      return m?.contentType === "long-mix" && validId(m.id) &&
        Number(m.durationSeconds) >= 600 && Number.isFinite(published) && published <= Date.now() &&
        !/\b(?:shorts?|teaser|trailer|promo|preview|announcement|coming soon|out tomorrow|out tonight)\b/i.test(m.rawTitle || m.title || "");
    }).sort((a,b) => Date.parse(b.published) - Date.parse(a.published))[0];
    if (!latest || Date.parse(latest.published) < Date.parse(mixSpot.dataset.published)) return;
    if (latest.id === mixSpot.dataset.videoId) return;
    let name = String(latest.title || latest.rawTitle || "NextGen Sessions mix").split("|")[0]
      .replace(/^nextgen\s*sessions\s*presents\s*:\s*/i, "").trim();
    const part = String(latest.rawTitle || "").match(/\bpart\s+(\d+)\b/i);
    if (part && !/\bpart\s+\d+\b/i.test(name)) name += " — Part " + part[1];
    mixSpot.dataset.videoId = latest.id;
    mixSpot.dataset.published = latest.published;
    mixName.textContent = name;
    mixMeta.textContent = Math.round(Number(latest.durationSeconds) / 60) + " min · Full mix";
    delete mixImage.dataset.fallback;
    mixImage.src = "/api/release-image?id=" + latest.id + "&size=card";
    mixSpot.querySelectorAll("a").forEach(a => { a.href = youtube(latest.id); });
    mixSpot.querySelector(".home-mix-art")?.setAttribute("aria-label", "Play " + name);
  }
  mixSpot?.addEventListener("click", event => {
    const trigger = event.target.closest("[data-mix-play]");
    if (!trigger || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        !validId(mixSpot.dataset.videoId) || !document.querySelector("[data-ngs-albums]")) return;
    event.preventDefault();
    document.dispatchEvent(new CustomEvent("ngs:play-docked", {detail:{
      id:mixSpot.dataset.videoId, card:mixSpot, trigger, title:mixName.textContent, artist:"NextGen Sessions",kind:"Full mix"
    }}));
  });

  async function getJson(path) {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return response.json();
  }

  let displayedPublished = 0;
  let displayedId = "";
  let lastDetails = "";
  let refreshing = false;

  async function loadFeature() {
    // Keep the saved catalogue as a fallback, but the live endpoint can discover
    // a public single or mix before the static catalogue has been regenerated.
    const [catalogue, mixes, feed, live] = await Promise.all([
      getJson("/releases.json").catch(() => ({})),
      getJson("/mixes.json").catch(() => ({})),
      getJson("/latest-feed.json").catch(() => ({})),
      getJson("/api/latest").catch(() => ({}))
    ]);
    const valid = item => validId(item?.id) && ["full-release", "long-mix"].includes(item.contentType) &&
      (item.contentType !== "long-mix" || Number(item.durationSeconds) >= 600) &&
      Number.isFinite(Date.parse(item.published)) && Date.parse(item.published) <= Date.now() &&
      !/\b(?:shorts?|teaser|trailer|promo|preview|announcement|coming soon|out tomorrow|out tonight|out now)\b/i.test(item.rawTitle || item.title || "");
    const verifiedFeed = feed.source === "verified-youtube-channel-uploads" && valid(feed.latest) && Number(feed.latest.durationSeconds) >= 181 ? feed.latest : null;
    const liveReleases = live.policy === "songs-albums-mixes-no-shorts"
      ? [ ...(Array.isArray(live.releases) ? live.releases : []), ...(Array.isArray(live.items) ? live.items : []), live.latest ] : [];
    // Catalogue records take precedence for identical IDs; an uncatalogued
    // live record must be independently verified as longer than a Short.
    const canonical = new Map();
    for (const item of Array.isArray(catalogue.releases) ? catalogue.releases : []) {
      if (valid(item)) canonical.set(item.id, item);
    }
    if (mixes.source === "youtube-mix-archives-and-channel-uploads" && mixes.contentPolicy?.shortsAllowed === false) {
      for (const item of Array.isArray(mixes.mixes) ? mixes.mixes : []) {
        if (valid(item) && item.contentType === "long-mix") canonical.set(item.id, item);
      }
    }
    for (const item of [...liveReleases, verifiedFeed]) {
      if (valid(item) && Number(item.durationSeconds) >= 181 && !canonical.has(item.id)) canonical.set(item.id, item);
    }
    syncMixSpotlight([...canonical.values()]);
    const match = [...canonical.values()].sort((a,b) => Date.parse(b.published) - Date.parse(a.published))[0];
    if (!match || Date.parse(match.published) < displayedPublished) return;
    const details = match.url || "";
    if (displayedId === match.id && lastDetails === details) return;
    const feature = match.contentType === "long-mix"
      ? {type:"mix", artist:"NextGen Sessions", title:match.rawTitle?.split("|")[0].trim() || match.title, genre:"Full mix"}
      : {type:"single", artist:match.artist, title:match.trackTitle || match.title, genre:match.group, artistPath:match.artistPath};
    const type = types[feature.type];

    const id = match.id;
    const album = feature.type === "album";
    const releasePath = feature.type === "single" && /^\/releases\/[a-z0-9-]+\/$/.test(match.url) ? match.url : "";
    const artistPath = /^\/artists\/[a-z0-9-]+\/$/.test(feature.artistPath) ? feature.artistPath : "";
    const customArt = /^\/assets\/[a-zA-Z0-9/_-]+\.(?:webp|jpg|png)$/.test(feature.artwork) ? feature.artwork : "";
    const image = new Image();
    const cover = `/assets/covers/${id}.jpg`;
    const alternateCover = `/assets/covers/${id}-cover.jpg`;
    const images = [...new Set([cover, alternateCover, customArt,
      album ? `/assets/albums/${id}.webp` : feature.type === "single" ? `/api/release-image?id=${id}` : "",
      `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
      `https://i.ytimg.com/vi/${id}/hqdefault.jpg`].filter(Boolean))];

    let selected = "";
    // Keep the published fallback visible until the chosen artwork has loaded.
    for (const src of images) {
      image.src = src;
      try {
        await image.decode();
        if (image.naturalWidth >= 200) { selected = src; break; }
      } catch {
        continue;
      }
    }
    if (!selected) return;

    if (artwork.src !== image.src) artwork.src = image.src;
    displayedPublished = Date.parse(match.published);
    displayedId = id;
    lastDetails = details;
    hero.dataset.videoId = id;
    hero.dataset.kind = type.kind;
    hero.dataset.details = releasePath;
    hero.dataset.layout = (selected === cover || selected === alternateCover) ? "cover" : album && !customArt ? "album" : "landscape";
    hero.style.setProperty("--feature-landscape", `url("${selected}")`);
    hero.style.setProperty("--feature-cover", (selected === cover || selected === alternateCover) ? `url("${selected}")` : "none");
    title.textContent = feature.title || match.albumTitle || match.trackTitle || match.title;
    artist.textContent = feature.artist || match.artist || "NextGen Sessions";
    artist.href = artistPath || (album ? "/albums/" : feature.type === "mix" ? "/mixes/" : "/artists/");
    genre.textContent = feature.genre || match.group || (album ? "Full album" : feature.type === "mix" ? "Mix" : "");
    genre.hidden = !genre.textContent;
    play.href = youtube(id);
    play.toggleAttribute("data-release-play", feature.type === "single");
    play.querySelector("span").textContent = type.play;
    secondary.textContent = album ? "View tracklist" : "Watch on YouTube";
    secondary.href = album ? `/albums/view/?id=${id}` : youtube(id);
    if (album) secondary.removeAttribute("target");
    document.dispatchEvent(new CustomEvent("ngs:homepage-feature", { detail: { albumId: album ? id : "" } }));
  }

  async function refresh() {
    if (refreshing || document.hidden) return;
    refreshing = true;
    try { await loadFeature(); }
    catch (_) { /* The HTML includes a playable fallback release. */ }
    finally { refreshing = false; }
  }

  refresh();
  setInterval(refresh, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
})();
