(() => {
  "use strict";
  const idOK = id => /^[A-Za-z0-9_-]{11}$/.test(id || "");
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = document.getElementById("latestVideoFrame");
  const releaseGrid = document.getElementById("releaseGrid");
  const albumGrid = document.querySelector(".ngs-album-grid");
  let active = null;
  const players = new Map();
  function playerFor(grid) {
    if (players.has(grid)) return players.get(grid);
    const panel = document.createElement("section");
    panel.className = "ngs-shelf-player media-shell";
    panel.hidden = true;
    panel.setAttribute("aria-label", "NextGen Sessions player");
    panel.innerHTML = '<div class="media-label"><strong>NextGen Sessions · Player</strong><button class="ngs-shelf-close" type="button">Close player ×</button></div><div class="video-frame"></div><div class="ngs-shelf-info"><div><p class="eyebrow" data-player-kind></p><h3 data-player-title tabindex="-1"></h3><p data-player-artist></p></div><div class="ngs-shelf-links"><a class="button button-secondary" data-player-details hidden>Release details</a><a class="ngs-shelf-external" target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a></div></div>';
    grid.before(panel);
    panel.querySelector(".ngs-shelf-close").addEventListener("click", () => stop(true));
    players.set(grid, panel);
    return panel;
  }
  function stop(restoreFocus = false) {
    if (!active) return;
    const previous = active;
    active = null;
    previous.panel.querySelector(".video-frame").replaceChildren();
    previous.panel.hidden = true;
    previous.card.classList.remove("ngs-is-playing");
    previous.card.querySelector(".ngs-album-play")?.setAttribute("aria-pressed","false");
    if (restoreFocus && previous.trigger.isConnected) previous.trigger.focus({preventScroll:true});
  }
  function play(grid, card, trigger, data) {
    if (!idOK(data.id)) return;
    stop();
    document.dispatchEvent(new Event("ngs:stop-hero"));
    const panel = playerFor(grid);
    panel.querySelector("[data-player-title]").textContent = data.title;
    panel.querySelector("[data-player-kind]").textContent = data.kind;
    panel.querySelector("[data-player-artist]").textContent = data.artist || "";
    const details = panel.querySelector("[data-player-details]");
    details.hidden = !/^\/releases\/[a-z0-9-]+\/$/.test(data.details || "");
    if (!details.hidden) details.href = data.details;
    panel.querySelector(".ngs-shelf-external").href = "https://www.youtube.com/watch?v=" + data.id;
    const frame = document.createElement("iframe");
    frame.title = data.title + " — NextGen Sessions";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = "https://www.youtube-nocookie.com/embed/" + data.id + "?autoplay=1&playsinline=1&rel=0";
    panel.querySelector(".video-frame").replaceChildren(frame);
    card.classList.add("ngs-is-playing");
    card.querySelector(".ngs-album-play")?.setAttribute("aria-pressed","true");
    active = {panel,card,trigger};
    import('/listening-library.js').then(m=>m.recordListening({id:data.id,title:[data.artist,data.title].filter(Boolean).join(' — ')})).catch(()=>{});
    panel.hidden = false;
    panel.querySelector("[data-player-title]").focus({preventScroll:true});
    panel.scrollIntoView({behavior:reduced() ? "instant" : "smooth",block:"start"});
  }
  document.addEventListener("ngs:hero-play", () => stop());
  function videoFromImage(card) {
    const image = card.querySelector("img");
    if (!image) return "";
    try { const u = new URL(image.getAttribute("src"), location.origin);
      return u.searchParams.get("id") || u.pathname.match(/\/vi\/([A-Za-z0-9_-]{11})\//)?.[1] || "";
    } catch { return ""; }
  }
  function plainClick(e) { return e.button === 0 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey; }
  function prepareReleaseCards(grid) {
    for (const card of grid.querySelectorAll("a.release-card")) {
      if (card.dataset.ngsReady) continue;
      const id = card.dataset.videoId || videoFromImage(card);
      if (!idOK(id)) continue;
      card.dataset.videoId = id;
      card.dataset.ngsReady = "1";
      const img = card.querySelector("img");
      if (img && !img.parentElement.classList.contains("ngs-release-art")) {
        const art = document.createElement("span");
        art.className = "ngs-release-art";
        img.before(art); art.append(img);
        const icon = document.createElement("span");
        icon.className = "ngs-card-play"; icon.setAttribute("aria-hidden","true");
        art.append(icon);
      }
      const label = card.querySelector(".release-meta p");
      if (label) label.textContent = grid.id === "ngsMixGrid" ? "Play full mix" : "Play here";
      card.setAttribute("aria-label", "Play " + (card.querySelector("h3")?.textContent || "release"));
    }
  }
  function wireReleaseGrid(grid) {
    if (!grid) return;
    prepareReleaseCards(grid);
    new MutationObserver(() => { if (active && active.panel === players.get(grid) && !active.card.isConnected) stop(); prepareReleaseCards(grid); }).observe(grid,{childList:true});
    grid.addEventListener("click", e => {
      const card = e.target.closest("a.release-card");
      if (!card || !grid.contains(card) || !plainClick(e)) return;
      const id = card.dataset.videoId || videoFromImage(card);
      if (!idOK(id)) return;
      e.preventDefault();
      play(grid,card,card,{id,title:card.querySelector("h3")?.textContent || "NextGen Sessions",kind:grid.id === "ngsMixGrid" ? "Full mix" : "Official release",details:card.getAttribute("href")});
    });
  }
  wireReleaseGrid(releaseGrid);
  function prepareAlbums() {
    if (!albumGrid) return;
    for (const card of albumGrid.querySelectorAll("[data-album-id]")) {
      if (card.dataset.ngsReady || !idOK(card.dataset.albumId)) continue;
      card.dataset.ngsReady = "1";
      const title = card.querySelector("h3")?.textContent || "Full album";
      const art = card.querySelector(".ngs-album-art > a");
      if (art) { art.setAttribute("aria-label","Play full album: " + title); art.removeAttribute("target"); }
      const button = card.querySelector(".ngs-album-play");
      if (button) button.hidden = false;
      const link = card.querySelector(".ngs-album-link");
      if (link) { link.classList.add("ngs-album-play-link"); link.textContent = "Play album"; link.setAttribute("aria-label","Play full album: " + title); link.title = "Play full album"; link.removeAttribute("target"); }
      const image = card.querySelector("img");
      if (image) {
        const fallback = () => {
          if (image.dataset.ngsFallback) { image.hidden = true; return; }
          image.dataset.ngsFallback = "1";
          image.src = "https://i.ytimg.com/vi/" + card.dataset.albumId + "/hqdefault.jpg";
        };
        image.addEventListener("error",fallback);
        if (image.complete && (!image.naturalWidth || image.naturalWidth < 200)) fallback();
      }
    }
  }
  if (albumGrid) {
    prepareAlbums();
    albumGrid.addEventListener("click", e => {
      const trigger = e.target.closest(".ngs-album-art > a,.ngs-album-play,.ngs-album-link");
      const card = trigger?.closest("[data-album-id]");
      if (!card || !plainClick(e) || !idOK(card.dataset.albumId)) return;
      e.preventDefault();
      play(albumGrid,card,trigger,{id:card.dataset.albumId,title:card.querySelector("h3")?.textContent || "Full album",artist:card.querySelector(".ngs-album-copy p")?.textContent,kind:"Official full album"});
    });
    if (hero) {
      // The full album archive is maintained by the existing catalogue workflow.
      // Append only newly published archive cards; keep the original shelf if offline.
      fetch("/albums/", {cache:"no-store"}).then(r => {
        if (!r.ok) throw new Error("Album archive unavailable");
        return r.text();
      }).then(html => {
        const parsed = new DOMParser().parseFromString(html,"text/html");
        const cards = [...parsed.querySelectorAll(".ngs-album-grid [data-album-id]")].filter(c => idOK(c.dataset.albumId));
        if (!cards.length) return;
        const existing = new Map([...albumGrid.querySelectorAll("[data-album-id]")].map(c => [c.dataset.albumId,c]));
        // Reconcile in archive order without rebuilding an active card.
        for (const card of cards) {
          const current = existing.get(card.dataset.albumId);
          if (current) albumGrid.append(current);
          else albumGrid.append(document.importNode(card,true));
        }
        prepareAlbums();
      }).catch(() => {});
    }
  }
  if (hero) {
    const mixGrid = document.getElementById("ngsMixGrid");
    if (mixGrid) {
      wireReleaseGrid(mixGrid);
      fetch("/mixes.json",{cache:"no-store"}).then(r => {
        if (!r.ok) throw new Error("Mix catalogue unavailable");
        return r.json();
      }).then(data => {
        const seen = new Set();
        const mixes = (Array.isArray(data.mixes) ? data.mixes : []).filter(m => {
          const time = Date.parse(m.published);
          if (m.contentType !== "long-mix" || !idOK(m.id) || !Number.isFinite(time) || time > Date.now() || seen.has(m.id)) return false;
          seen.add(m.id); return true;
        }).sort((a,b) => Date.parse(b.published)-Date.parse(a.published));
        for (const mix of mixes.slice(0,6)) {
          const card = document.createElement("a");
          card.className = "release-card"; card.href = "/mixes/"; card.dataset.videoId = mix.id;
          const image = document.createElement("img"); image.src = "https://i.ytimg.com/vi/" + mix.id + "/hqdefault.jpg"; image.loading = "lazy"; image.decoding = "async"; image.alt = "";
          const meta = document.createElement("div"); meta.className = "release-meta";
          const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = "Full mix";
          const title = document.createElement("h3"); title.textContent = mix.title || "NextGen Sessions mix";
          const label = document.createElement("p"); label.textContent = "Play full mix";
          meta.append(tag,title,label); card.append(image,meta);
          mixGrid.append(card);
        }
        prepareReleaseCards(mixGrid);
        mixGrid.hidden = !mixGrid.children.length;
      }).catch(() => {});
    }
  }
})();