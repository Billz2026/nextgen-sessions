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

  async function getJson(path) {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return response.json();
  }

  async function loadFeature() {
    // Latest single belongs in the hero; albums have their own spotlight.
    const [catalogue, feed] = await Promise.all([
      getJson("/releases.json").catch(() => ({})),
      getJson("/latest-feed.json").catch(() => ({}))
    ]);
    const valid = item => validId(item?.id) && item.contentType === "full-release" &&
      Number.isFinite(Date.parse(item.published)) && Date.parse(item.published) <= Date.now() &&
      !/\b(?:shorts?|teaser|trailer|promo|preview|announcement|coming soon|out tomorrow|out tonight|out now)\b/i.test(item.rawTitle || item.title || "");
    const verifiedFeed = valid(feed.latest) && Number(feed.latest.durationSeconds) >= 181 ? feed.latest : null;
    const match = [...(catalogue.releases || []), verifiedFeed].filter(valid)
      .sort((a,b) => Date.parse(b.published) - Date.parse(a.published))[0];
    if (!match) return;
    const feature = {type:"single", artist:match.artist, title:match.trackTitle || match.title, genre:match.group};
    const type = types.single;

    const id = match.id;
    const album = feature.type === "album";
    const releasePath = feature.type === "single" && /^\/releases\/[a-z0-9-]+\/$/.test(match.url) ? match.url : "";
    const artistPath = /^\/artists\/[a-z0-9-]+\/$/.test(feature.artistPath) ? feature.artistPath : "";
    const customArt = /^\/assets\/[a-zA-Z0-9/_-]+\.(?:webp|jpg|png)$/.test(feature.artwork) ? feature.artwork : "";
    const image = new Image();
    const cover = `/assets/covers/${id}.jpg`;
    const images = [...new Set([cover, customArt,
      album ? `/assets/albums/${id}.webp` : `/api/release-image?id=${id}`,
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
    hero.dataset.videoId = id;
    hero.dataset.kind = type.kind;
    hero.dataset.details = releasePath;
    hero.dataset.layout = selected === cover ? "cover" : album && !customArt ? "album" : "landscape";
    hero.style.setProperty("--feature-cover", selected === cover ? `url("${cover}")` : "none");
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

  loadFeature().catch(() => { /* The HTML includes a playable fallback release. */ });
})();
