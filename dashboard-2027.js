(() => {
  "use strict";
  const spot = document.getElementById("dashAlbumSpotlight");
  const shelf = document.querySelector(".ngs-album-grid");
  const catalogue = document.getElementById("music-catalogue");
  if (!spot || !shelf || !catalogue) return;
  const idOK = id => /^[A-Za-z0-9_-]{11}$/.test(id || "");
  let featuredId = "";
  let heroAlbumId = "";
  function sync() {
    const card = [...shelf.querySelectorAll("[data-album-id]")].find(item => item.dataset.albumId !== heroAlbumId);
    if (!card || !idOK(card.dataset.albumId)) return;
    if (featuredId === card.dataset.albumId) return;
    featuredId = card.dataset.albumId;
    const clone = card.cloneNode(true);
    clone.classList.remove("ngs-is-playing");
    const link = clone.querySelector(".ngs-album-link");
    if (link) {
      link.textContent = "Play album";
      link.setAttribute("aria-label", "Play full album: " + (clone.querySelector("h3")?.textContent || "Album"));
      link.removeAttribute("target");
    }
    const art = clone.querySelector(".ngs-album-art > a");
    if (art) { art.href="/albums/view/?id="+featuredId; art.setAttribute("aria-label", "View album: " + (clone.querySelector("h3")?.textContent || "Album")); }
    const title=clone.querySelector("h3");if(title){const view=document.createElement("a");view.href="/albums/view/?id="+featuredId;view.textContent=title.textContent;view.style.color="inherit";view.style.textDecoration="none";title.replaceChildren(view);}
    clone.querySelector(".ngs-album-play")?.remove();
    if (link) {
      const actions = document.createElement("div");
      actions.className = "home-spotlight-actions";
      const tracklist = document.createElement("a");
      tracklist.className = "home-spotlight-tracklist";
      tracklist.href = "/albums/view/?id=" + featuredId;
      tracklist.textContent = "View tracklist";
      link.before(actions);
      actions.append(link, tracklist);
    }
    const image = clone.querySelector("img");
    if (image) {
      image.loading = "eager";
      image.addEventListener("error", () => {
        if (!image.dataset.spotFallback) {
          image.dataset.spotFallback = "1";
          image.src = "https://i.ytimg.com/vi/" + featuredId + "/hqdefault.jpg";
        }
      });
    }
    spot.replaceChildren(clone);
    if (image) spot.closest(".dash-album").style.setProperty("--dash-album-art", `url("${image.src.replace(/["\\]/g, "")}")`);
  }
  document.addEventListener("ngs:homepage-feature", event => {
    heroAlbumId = event.detail.albumId;
    sync();
  });
  sync();
  new MutationObserver(sync).observe(shelf, {childList:true});
  spot.addEventListener("click", e => {
    const trigger = e.target.closest("a.ngs-album-link");
    if (!trigger || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const card = [...shelf.querySelectorAll("[data-album-id]")].find(c => c.dataset.albumId === featuredId);
    const play = card?.querySelector(".ngs-album-play");
    if (!play || play.hidden) return;
    e.preventDefault();
    document.dispatchEvent(new CustomEvent("ngs:play-docked", {detail:{id:featuredId,card:spot.querySelector("[data-album-id]") || card,trigger,title:card.querySelector("h3")?.textContent || "Full album",artist:card.querySelector(".ngs-album-copy p")?.textContent,kind:"Official full album"}}));
  });
  // A collapsed catalogue must never continue playing a hidden video.
  catalogue.addEventListener("toggle", () => {
    if (!catalogue.open) {
      catalogue.querySelector(".ngs-shelf-player:not([hidden]) .ngs-shelf-close")?.click();
    }
  });
  function openAnchor() {
    const id = location.hash.slice(1);
    if (id === "about" || id === "about-nextgen") { location.replace("/about/"); return; }
    if (id === "music-catalogue") { const panel = document.getElementById(id); if (panel) { panel.open = true; panel.scrollIntoView(); } }
    if (["latestVideoFrame","featured-artists","mixes","ngs-albums-title"].includes(id)) {
      catalogue.open = true;
      document.getElementById(id)?.scrollIntoView();
    }
  }
  document.querySelectorAll("[data-dash-open]").forEach(link => link.addEventListener("click", () => { const panel = document.getElementById(link.dataset.dashOpen); if (panel) panel.open = true; }));
  document.querySelectorAll(".dash-portrait").forEach(img => img.addEventListener("error", () => { if (img.closest(".dash-division")?.getAttribute("href") === "/genres/reggae-lovers-rock/" && !img.dataset.fallback) { img.dataset.fallback = "1"; img.src = "/assets/artists/omari-v-card.webp"; } else img.hidden = true; }));
  window.addEventListener("hashchange", openAnchor);
  openAnchor();
})();