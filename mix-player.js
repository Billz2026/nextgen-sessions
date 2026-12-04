(function () {
  "use strict";

  if (!document.querySelector('script[src="/site-metrics.js"]')) {
    const metrics = document.createElement("script");
    metrics.src = "/site-metrics.js";
    metrics.async = true;
    document.head.append(metrics);
  }

  const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
  const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{10,64}$/;

  function isValid(kind, id) {
    return (
      (kind === "video" && VIDEO_ID_PATTERN.test(id)) ||
      (kind === "playlist" && PLAYLIST_ID_PATTERN.test(id))
    );
  }

  function getEmbedUrl(kind, id, autoplay) {
    const play = autoplay ? "&autoplay=1" : "";
    if (kind === "video") {
      return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1${play}`;
    }
    return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(id)}&rel=0&modestbranding=1${play}`;
  }

  function getYouTubeUrl(kind, id) {
    if (kind === "video") return `https://www.youtube.com/watch?v=${id}`;
    return `https://www.youtube.com/playlist?list=${encodeURIComponent(id)}`;
  }

  function buildPoster(player, title, poster) {
    const button = document.createElement("button");
    button.className = "video-poster";
    button.type = "button";
    button.dataset.mixPlay = "";
    button.setAttribute("aria-label", `Play ${title}`);

    const image = document.createElement("img");
    image.src = poster;
    image.alt = "";
    image.loading = "eager";
    image.decoding = "async";

    const overlay = document.createElement("span");
    overlay.className = "video-poster-overlay";
    overlay.setAttribute("aria-hidden", "true");

    const icon = document.createElement("span");
    icon.className = "video-play-icon";
    const copy = document.createElement("span");
    copy.className = "video-play-copy";
    copy.textContent = "Play on NextGen Sessions";

    overlay.append(icon, copy);
    button.append(image, overlay);
    player.replaceChildren(button);
  }

  function buildFrame(title, src) {
    const frame = document.createElement("iframe");
    frame.title = title;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.src = src;
    return frame;
  }

  function collectionItems(payload, sourceType, group) {
    if (sourceType === "albums") {
      return (Array.isArray(payload.albums) ? payload.albums : []).map(
        (item) => ({
          kind: "video",
          id: String(item.id || "").trim(),
          title: `${String(item.artist || "NextGen Sessions").trim()} — ${String(item.albumTitle || item.rawTitle || "Full Album").trim()}`,
          label: String(item.artist || "Full album").trim(),
          name: String(item.albumTitle || item.rawTitle || "Full Album").trim(),
          poster: String(item.thumbnail || "").trim(),
        }),
      );
    }

    if (sourceType === "mixes") {
      return (Array.isArray(payload.mixes) ? payload.mixes : [])
        .filter((item) => String(item.collection || "").trim() === group)
        .map((item) => ({
          kind: "video",
          id: String(item.id || "").trim(),
          title: String(
            String(item.rawTitle || "").split("|")[0].trim() ||
              item.title ||
              "NextGen Sessions mix",
          ).trim(),
          label: String(item.label || "Full-length mix").trim(),
          name: String(item.name || "NextGen Sessions mix").trim(),
          poster: String(
            item.thumbnail ||
              `https://i.ytimg.com/vi/${String(item.id || "").trim()}/hqdefault.jpg`,
          ).trim(),
        }));
    }

    return (Array.isArray(payload.releases) ? payload.releases : [])
      .filter((item) => String(item.group || "").trim() === group)
      .map((item) => ({
        kind: "video",
        id: String(item.id || "").trim(),
        title: `${String(item.artist || "NextGen Sessions").trim()} — ${String(item.title || "Release").trim()}`,
        label: String(item.artist || "NextGen Sessions").trim(),
        name: String(item.title || "Release").trim(),
        poster: `https://i.ytimg.com/vi/${String(item.id || "").trim()}/hqdefault.jpg`,
      }));
  }

  function buildOption(item, actionLabel, active) {
    const option = document.createElement("button");
    option.className = `mix-option${active ? " is-active" : ""}`;
    option.type = "button";
    option.dataset.mixOption = "";
    option.dataset.kind = item.kind;
    option.dataset.id = item.id;
    option.dataset.title = item.title;
    option.dataset.poster = item.poster;
    option.setAttribute("aria-pressed", String(active));

    const image = document.createElement("img");
    image.src = item.poster;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";

    const copy = document.createElement("span");
    copy.className = "mix-option-copy";
    const label = document.createElement("span");
    label.className = "mix-option-number";
    label.textContent = item.label;
    const name = document.createElement("strong");
    name.textContent = item.title;
    const status = document.createElement("span");
    status.className = "mix-option-status";
    status.dataset.optionStatus = "";
    status.textContent = active ? "Selected" : actionLabel;
    copy.append(label, name, status);
    option.append(image, copy);
    return option;
  }

  document.querySelectorAll("[data-mix-player]").forEach((player) => {
    // Listening pages are player-first: the collection artwork and description
    // support the experience, but must never push playback below the fold.
    const section = player.closest(".mix-player-section");
    const page = section?.closest(".mix-detail-page");
    if (section && page && page.firstElementChild !== section) {
      page.prepend(section);
    }

    const hero=page?.querySelector(".mix-detail-hero");const art=hero?.querySelector(".mix-detail-art img");if(art&&hero)hero.style.setProperty("--collection-art","url("+JSON.stringify(art.getAttribute("src"))+")");
    const originalPoster = player.querySelector("[data-mix-play] img");
    const state = {
      kind: String(player.dataset.kind || "").trim(),
      id: String(player.dataset.id || "").trim(),
      title: String(player.dataset.title || "NextGen Sessions mix").trim(),
      poster: String(
        player.dataset.poster || originalPoster?.getAttribute("src") || "",
      ).trim(),
    };

    if (!isValid(state.kind, state.id) || !state.poster) return;

    let experience = player.closest(
      "[data-mix-collection], .mix-player-experience",
    );
    if (!experience || !experience.querySelector("[data-mix-options]")) {
      experience = document.createElement("div");
      experience.className = "mix-player-experience";
      experience.dataset.mixCollection = "";
      experience.dataset.source = String(player.dataset.source || "").trim();
      experience.dataset.sourceType = String(
        player.dataset.sourceType || "",
      ).trim();
      experience.dataset.group = String(player.dataset.group || "").trim();
      experience.dataset.actionLabel = String(
        player.dataset.actionLabel || "Play mix",
      ).trim();
      experience.dataset.singular = String(
        player.dataset.singular || "mix",
      ).trim();
      experience.dataset.plural = String(
        player.dataset.plural || "mixes",
      ).trim();

      const selector = document.createElement("div");
      selector.className = "mix-selector";
      const heading = document.createElement("div");
      heading.className = "mix-selector-heading";
      const eyebrow = document.createElement("p");
      eyebrow.className = "eyebrow";
      eyebrow.textContent = "All instalments";
      const selectorTitle = document.createElement("h3");
      selectorTitle.textContent = "Choose your mix";
      heading.append(eyebrow, selectorTitle);

      const grid = document.createElement("div");
      grid.className = "mix-option-grid";
      grid.dataset.mixOptions = "";
      grid.append(
        buildOption(
          { ...state, label: "Full-length mix", name: state.title },
          "Play mix",
          true,
        ),
      );
      selector.append(heading, grid);
      const existing = player.closest(".mix-player-experience");
      if(existing){existing.before(experience);experience.append(player,selector);existing.remove();}else{player.before(experience);experience.append(player,selector);}
    }

    const selector=experience.querySelector(".mix-selector");
    if(selector&&!selector.querySelector(".mix-selector-info")){
      const info=document.createElement("div");info.className="mix-selector-info";
      const heading=document.createElement("strong");heading.textContent="About this collection";
      const desc=document.createElement("p");desc.textContent=page?.querySelector(".mix-description")?.textContent||"Explore the NextGen Sessions collection.";
      const help=document.createElement("p");help.textContent="Choose a recording to play. Use the heart to save it to your personal library.";
      const link=document.createElement("a");link.href="/library/";link.textContent="Open My Library";
      info.append(heading,desc,help,link);selector.append(info);
    }
    const optionsRoot =
      experience.querySelector("[data-mix-options]") || document;
    const actionLabel = String(
      experience.dataset.actionLabel || "Play mix",
    ).trim();
    let hasInteracted = false;

    const shell = document.createElement("div");
    shell.className = "mix-player-shell";

    const toolbar = document.createElement("div");
    toolbar.className = "mix-now-playing";

    const copy = document.createElement("div");
    const kicker = document.createElement("span");
    kicker.className = "mix-now-playing-kicker";
    kicker.textContent = "Ready to play";
    const title = document.createElement("h3");
    title.className = "mix-now-playing-title";
    title.setAttribute("aria-live", "polite");
    title.textContent = state.title;
    copy.append(kicker, title);

    const youtubeLink = document.createElement("a");
    youtubeLink.className = "mix-youtube-link";
    youtubeLink.target = "_blank";
    youtubeLink.rel = "noopener";
    youtubeLink.textContent = "Open on YouTube";

    const share=document.createElement("button");share.type="button";share.className="mix-share";share.textContent="Share";share.onclick=async()=>{const url=new URL(location.pathname,location.origin);if(state.kind==="video")url.searchParams.set("mix",state.id);try{if(navigator.share)await navigator.share({title:state.title,url:url.href});else{await navigator.clipboard.writeText(url.href);share.textContent="Copied";}}catch(e){if(e.name!=="AbortError")share.textContent="Share unavailable";}};toolbar.append(copy,youtubeLink,share);
    player.before(shell);
    shell.append(toolbar, player);

    function syncToolbar(status) {
      kicker.textContent = status;
      title.textContent = state.title;
      youtubeLink.href = getYouTubeUrl(state.kind, state.id);
      const note=section?.querySelector(".mix-listen-note"); if(note) note.textContent="Playback uses YouTube’s privacy-enhanced player.";
      youtubeLink.setAttribute("aria-label", `Open ${state.title} on YouTube`);
    }

    let trackData = new Map();
    let renderTracks = () => {};
    function loadCurrent(start = 0, trackTitle = "") {
      if (!isValid(state.kind, state.id)) return;
      hasInteracted = true;
      if(state.kind==="video") import("/listening-library.js").then(m=>m.recordListening({id:state.id,title:state.title})).catch(()=>{});
      syncToolbar("Now playing");
      optionsRoot.querySelectorAll("[data-mix-option]").forEach((item) => {
        const status = item.querySelector("[data-option-status]");
        if (status && item.classList.contains("is-active")) {
          status.textContent = "Now playing";
        }
      });
      player.replaceChildren(
        buildFrame(trackTitle ? state.title + " — " + trackTitle : state.title, getEmbedUrl(state.kind, state.id, true) + (state.kind === "video" && start > 0 ? "&start=" + Math.floor(start) : "")),
      );
    }

    function selectOption(option) {
      const next = {
        kind: String(option.dataset.kind || "").trim(),
        id: String(option.dataset.id || "").trim(),
        title: String(option.dataset.title || "").trim(),
        poster: String(option.dataset.poster || "").trim(),
      };
      if (!isValid(next.kind, next.id) || !next.title || !next.poster) return;

      Object.assign(state, next);
      renderTracks();
      optionsRoot.querySelectorAll("[data-mix-option]").forEach((item) => {
        const active = item === option;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
        const status = item.querySelector("[data-option-status]");
        if (status) status.textContent = active ? "Selected" : actionLabel;
      });
      buildPoster(player, state.title, state.poster);
      loadCurrent();
    }

    player.addEventListener("click", (event) => {
      if (event.target.closest("[data-mix-play]")) loadCurrent();
    });

    optionsRoot.addEventListener("click", (event) => {
      const option = event.target.closest("[data-mix-option]");
      if (option && optionsRoot.contains(option)) selectOption(option);
    });

    syncToolbar("Ready to play");
    const playLink=hero?.querySelector('a[href="#listen"]');
    if(playLink){playLink.textContent="▶ Play collection";playLink.addEventListener("click",event=>{event.preventDefault();loadCurrent();});}
    async function hydrateCollection() {
      const source = String(experience?.dataset.source || "").trim();
      const sourceType = String(experience?.dataset.sourceType || "").trim();
      const group = String(experience?.dataset.group || "").trim();
      if (
        !experience ||
        !source ||
        !sourceType ||
        !optionsRoot.matches("[data-mix-options]")
      )
        return;

      try {
        const response = await fetch(source, { cache: "no-cache" });
        if (!response.ok) return;
        const payload = await response.json();
        if(sourceType === "mixes") for(const item of payload.mixes || []) trackData.set(item.id, item.tracks || []);
        if(sourceType === "albums") {
          try { const response = await fetch("/album-tracks.json"); if(response.ok) for(const [id,rows] of Object.entries(await response.json())) trackData.set(id, rows); } catch {}
        }
        const items = collectionItems(
          payload,
          sourceType,
          group,
        ).filter(
          (item) =>
            isValid(item.kind, item.id) &&
            item.title &&
            item.label &&
            item.name &&
            item.poster,
        );
        if (!items.length) return;

        const selectedId = hasInteracted ? state.id : (new URLSearchParams(location.search).get("mix") || items[0].id);
        const selected =
          items.find((item) => item.id === selectedId) || items[0];
        optionsRoot.replaceChildren(
          ...items.map((item) =>
            buildOption(item, actionLabel, item.id === selected.id),
          ),
        );

        const count = document.querySelector("[data-collection-count]");
        if (count) {
          const singular = String(experience.dataset.singular || "item").trim();
          const plural = String(
            experience.dataset.plural || `${singular}s`,
          ).trim();
          count.textContent = `${items.length} ${items.length === 1 ? singular : plural}`;
        }

        if (!hasInteracted) {
          Object.assign(state, selected);
          buildPoster(player, state.title, state.poster);
          syncToolbar("Ready to play");
        }
        renderTracks();
      } catch (_error) {
        // Keep the server-rendered choices usable if catalogue loading fails.
      }
    }

    // Keep the listening workspace in view; secondary information stays accessible.
    if(page && selector && optionsRoot.matches("[data-mix-options]")){
      const info=selector.querySelector(".mix-selector-info");
      const extras=Array.from(page.querySelectorAll(":scope > .mix-related"));
      const tabs=document.createElement("nav");tabs.className="mix-dashboard-tabs";tabs.setAttribute("aria-label","Collection sections");
      const views=[];
      function addTab(label,node){
        if(!node)return;
        const panel=document.createElement("div");panel.className="mix-dashboard-panel";panel.id="mix-dashboard-panel-"+views.length;
        node.before(panel);panel.append(node);
        const button=document.createElement("button");button.type="button";button.textContent=label;button.setAttribute("aria-controls",panel.id);
        button.addEventListener("click",()=>selectView(panel));tabs.append(button);views.push({panel,button});
      }
      function selectView(target){views.forEach(({panel,button})=>{panel.hidden=panel!==target;button.setAttribute("aria-pressed",String(panel===target));});}
      addTab("Listen",optionsRoot);
      if(["mixes","albums"].includes(experience.dataset.sourceType)){
        const tracklist=document.createElement("div");tracklist.className="mix-tracklist";
        selector.append(tracklist);
        addTab("Tracklist",tracklist);
        const trackPanel=views[views.length-1].panel;
        let trackPage=0,trackSize=6,lastId="",selectedStart=null;
        const fmt=seconds=>{const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s).padStart(2,"0");};
        const trackPager=document.createElement("nav");trackPager.className="mix-dashboard-pager";trackPager.setAttribute("aria-label","Tracklist pages");
        const previous=document.createElement("button"),nextTrack=document.createElement("button"),trackStatus=document.createElement("span");
        previous.type=nextTrack.type="button";previous.textContent="‹ Previous";nextTrack.textContent="Next ›";trackStatus.setAttribute("aria-live","polite");trackPager.append(previous,trackStatus,nextTrack);trackPanel.append(trackPager);
        renderTracks=()=>{
          if(lastId!==state.id){lastId=state.id;trackPage=0;selectedStart=null;}
          const rows=(trackData.get(state.id)||[]).filter(row=>Number.isInteger(row.start)&&row.start>=0&&typeof row.title==="string"&&row.title.trim());
          const h=trackPanel.clientHeight;
          if(h>0)trackSize=Math.max(1,Math.floor((h-75)/42));
          const pages=Math.max(1,Math.ceil(rows.length/trackSize));trackPage=Math.min(Math.max(0,trackPage),pages-1);
          tracklist.replaceChildren();
          const heading=document.createElement("h4");heading.textContent=state.title;tracklist.append(heading);
          if(!rows.length){const p=document.createElement("p");p.textContent="No verified tracklist is available for this recording yet. You can still play the full recording.";tracklist.append(p);}
          rows.slice(trackPage*trackSize,(trackPage+1)*trackSize).forEach((row,i)=>{
            const button=document.createElement("button");button.type="button";button.className="mix-track-row";
            const number=document.createElement("span"),name=document.createElement("span"),clock=document.createElement("span");
            number.textContent=String(trackPage*trackSize+i+1).padStart(2,"0");name.textContent=row.title;clock.textContent=fmt(row.start);
            button.append(number,name,clock);button.setAttribute("aria-label","Play "+row.title+" at "+fmt(row.start));button.setAttribute("aria-pressed",String(selectedStart===row.start));
            button.onclick=()=>{selectedStart=row.start;loadCurrent(row.start,row.title);tracklist.querySelectorAll(".mix-track-row").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));};
            tracklist.append(button);
          });
          trackPager.hidden=pages<=1;previous.disabled=trackPage===0;nextTrack.disabled=trackPage===pages-1;trackStatus.textContent=rows.length?(trackPage*trackSize+1)+"–"+Math.min((trackPage+1)*trackSize,rows.length)+" of "+rows.length:"";
        };
        previous.onclick=()=>{trackPage--;renderTracks();};nextTrack.onclick=()=>{trackPage++;renderTracks();};
        tabs.addEventListener("click",()=>requestAnimationFrame(renderTracks));
        window.addEventListener("resize",()=>renderTracks(),{passive:true});
        renderTracks();
      }
      addTab("About",info);
      extras.forEach((node,i)=>{
        selector.append(node);
        addTab(node.hasAttribute("data-static-mix-catalogue")?"Full catalogue":i?"More music":"Discover",node);
      });
      selector.querySelector(".mix-selector-heading")?.after(tabs);
      selectView(views[0].panel);
      const back=page.querySelector(":scope > .mix-back");
      if(back)hero?.querySelector(".mix-detail-copy")?.prepend(back);
      const pager=document.createElement("nav");pager.className="mix-dashboard-pager";pager.setAttribute("aria-label","Recording pages");
      const prev=document.createElement("button"),next=document.createElement("button"),status=document.createElement("span");
      prev.type=next.type="button";prev.textContent="‹ Previous";next.textContent="Next ›";status.setAttribute("aria-live","polite");pager.append(prev,status,next);
      views[0].panel.append(pager);
      let index=0,size=4;
      function render(){
        const rows=Array.from(optionsRoot.querySelectorAll("[data-mix-option]"));
        const total=Math.max(1,Math.ceil(rows.length/size));index=Math.max(0,Math.min(index,total-1));
        rows.forEach((row,i)=>{const hidden=i<index*size||i>=(index+1)*size;row.hidden=hidden;const wrap=row.closest(".ngs-mix-option-wrap");if(wrap)wrap.hidden=hidden;});
        prev.disabled=index===0;next.disabled=index===total-1;pager.hidden=total<=1;
        const label=rows.length?(index*size+1)+"–"+Math.min((index+1)*size,rows.length)+" of "+rows.length:"";
        if(status.textContent!==label)status.textContent=label;
      }
      function fit(){
        const old=size;
        const fitted=matchMedia("(min-width:1000px) and (min-height:650px)").matches;
        const height=views[0].panel.clientHeight;
        const count=optionsRoot.querySelectorAll("[data-mix-option]").length;
        if(fitted&&height>0){const capacity=Math.max(1,Math.floor((height+5)/59));size=count<=capacity?capacity:Math.max(1,Math.floor((height-35+5)/59));}else if(!fitted)size=5;
        if(old!==size)index=Math.floor(index*old/size);
        render();
      }
      prev.onclick=()=>{index--;render();};next.onclick=()=>{index++;render();};
      tabs.addEventListener("click",()=>requestAnimationFrame(fit));
      new MutationObserver(()=>{const rows=Array.from(optionsRoot.querySelectorAll("[data-mix-option]"));const active=rows.findIndex(row=>row.classList.contains("is-active"));if(active>=0)index=Math.floor(active/size);fit();}).observe(optionsRoot,{childList:true,subtree:true});
      if(typeof ResizeObserver==="function")new ResizeObserver(()=>fit()).observe(views[0].panel);
      window.addEventListener("resize",fit,{passive:true});
      document.body.classList.add("ngs-mix-detail","ngs-mix-dashboard-ready");
      fit();
    }
    hydrateCollection();
  });
})();
