(() => {
  "use strict";
  const idOK = id => /^[A-Za-z0-9_-]{11}$/.test(id || "");
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = document.getElementById("latestVideoFrame");
  const releaseGrid = document.getElementById("releaseGrid");
  const albumGrid = document.querySelector(".ngs-album-grid");
  // Keep player wiring immediate; fetch hidden shelves only when opened.
  function whenShelfNeeded(grid,load){
    const details=grid.closest("details");
    if(!details||details.open){load();return;}
    const onToggle=()=>{if(details.open){details.removeEventListener("toggle",onToggle);load();}};
    details.addEventListener("toggle",onToggle);
  }
  let active = null;
  let sharedPanel = null;
  const dockStyle = document.createElement("style");
  dockStyle.textContent = `
body.ngs-player-open{--ngs-dock-width:clamp(350px,25vw,440px)}
.ngs-docked-player.ngs-shelf-player{position:fixed;z-index:10000;box-sizing:border-box;right:12px;bottom:12px;width:min(410px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:0;display:flex;flex-direction:column;overflow:auto;overscroll-behavior:contain;color-scheme:dark;color:#f6f3eb;background:#121214;border:1px solid #40392d;border-radius:16px;box-shadow:0 16px 48px #0009;scrollbar-width:thin;scrollbar-color:#4b463c transparent}
.ngs-docked-player[hidden],.ngs-docked-player [hidden]{display:none!important}
.ngs-docked-player .media-label{position:sticky;top:0;z-index:2;display:flex;flex:none;align-items:center;gap:8px;padding:8px 14px;background:#19191b;border-bottom:1px solid #ffffff12}
.ngs-docked-player .media-label strong{display:flex;align-items:center;gap:8px;flex:1;font-size:.75rem;letter-spacing:.12em;color:#e6c477}
.ngs-docked-player .ngs-shelf-expand,.ngs-docked-player .ngs-shelf-close{display:grid;place-items:center;width:38px;height:38px;min-height:38px;padding:0;border:0;border-radius:8px;background:transparent;color:#ddd;cursor:pointer}
.ngs-docked-player .ngs-shelf-expand:hover,.ngs-docked-player .ngs-shelf-close:hover{background:#ffffff12}
.ngs-docked-player .video-frame{position:relative;flex:none;width:100%;height:auto;min-height:200px;aspect-ratio:16/9;padding:0;background:#080808;border-radius:0;overflow:hidden}
.ngs-docked-player .video-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.ngs-docked-player .ngs-shelf-info{position:relative;isolation:isolate;flex:none;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:13px 16px 8px;background:#1b1917}
.ngs-docked-player .ngs-shelf-info:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#19191bee,#19191bbb),var(--ngs-player-art) center/cover;opacity:.65;pointer-events:none}
.ngs-docked-player .ngs-now-art{display:none}
.ngs-docked-player .ngs-shelf-info h3{font-size:1.35rem;font-weight:800;line-height:1.15;letter-spacing:-.035em;margin:4px 0;color:#faf7ef}
.ngs-docked-player .ngs-shelf-info p{font-size:.82rem;color:#bdb9b1;margin:0}
.ngs-docked-player .ngs-shelf-info .eyebrow{font-size:.65rem;color:#d5b578;letter-spacing:.1em}
.ngs-docked-player .ngs-shelf-links{display:flex;flex-direction:column;gap:4px}
.ngs-docked-player .ngs-shelf-external{font-size:.7rem;color:#aaa;min-height:24px}
.ngs-docked-player .ngs-transport{flex:none;display:flex;align-items:center;justify-content:center;gap:18px;padding:7px 12px 11px;background:#19191b;border-bottom:1px solid #ffffff10}
.ngs-docked-player .ngs-transport button{display:grid;place-items:center;width:38px;height:38px;border:0;background:transparent;color:#ddd;border-radius:50%;padding:0;cursor:pointer}
.ngs-docked-player .ngs-transport button[data-toggle-play]{width:44px;height:44px;background:#e5c478;color:#13110c}
.ngs-docked-player .ngs-transport button:disabled{opacity:.35;cursor:default}
.ngs-docked-player .ngs-tracklist{flex:1;min-height:0;display:flex;flex-direction:column;padding:12px 10px;background:#121214}
.ngs-docked-player .ngs-tracklist h4{flex:none;display:flex;align-items:center;justify-content:space-between;font-size:1.05rem;margin:0 6px 8px;letter-spacing:-.02em}
.ngs-docked-player .ngs-tracklist h4 span{font-size:.75rem;font-weight:500;color:#a8a49a}
.ngs-docked-player [data-track-rows]{overflow:auto;min-height:0;scrollbar-width:thin;scrollbar-color:#4b463c transparent}
.ngs-docked-player .ngs-track-row{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:8px;width:100%;min-height:34px;padding:7px 8px;border:0;border-radius:6px;background:transparent;color:#e7e3db;text-align:left;font:inherit;font-size:.87rem;cursor:pointer}
.ngs-docked-player .ngs-track-row:hover{background:#ffffff0c}
.ngs-docked-player .ngs-track-row[aria-current=true]{background:#d5b5781b;box-shadow:inset 2px 0 #d5b578;color:#e6c477}
.ngs-docked-player .ngs-track-index,.ngs-docked-player .ngs-track-row small{font-size:.74rem;color:#aaa;font-variant-numeric:tabular-nums}
.ngs-docked-player .ngs-track-row[aria-current=true] .ngs-track-index{font-size:0;color:#e6c477}
.ngs-docked-player .ngs-track-row[aria-current=true] .ngs-track-index:after{content:"";display:inline-block;width:15px;height:14px;background:linear-gradient(currentColor,currentColor) left bottom/3px 55% no-repeat,linear-gradient(currentColor,currentColor) center bottom/3px 100% no-repeat,linear-gradient(currentColor,currentColor) right bottom/3px 75% no-repeat}
.ngs-docked-player button:focus-visible,.ngs-docked-player a:focus-visible{outline:2px solid #e6c477;outline-offset:2px}
@media(min-width:1200px){body.ngs-player-open{padding-right:calc(var(--ngs-dock-width) + 24px);box-sizing:border-box}.ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){width:var(--ngs-dock-width);top:80px;bottom:12px;max-height:calc(100dvh - 92px);overflow:hidden}}
@media(min-width:1200px) and (max-height:650px){.ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){overflow:auto}.ngs-docked-player:not(.ngs-expanded) .ngs-tracklist{flex:none}.ngs-docked-player:not(.ngs-expanded) [data-track-rows]{overflow:visible}}
@media(max-width:1199px){.ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){max-height:75dvh}.ngs-docked-player:not(.ngs-expanded) .ngs-tracklist{flex:none}.ngs-docked-player:not(.ngs-expanded) [data-track-rows]{overflow:visible}}
body.ngs-player-expanded{overflow:hidden}
.ngs-docked-player.ngs-shelf-player.ngs-expanded{inset:0;width:100%;height:100dvh;max-height:none;max-width:none;border:0;border-radius:0;overflow:auto;background:radial-gradient(ellipse at 20% 10%,#33291c,#121214 60%);padding:0;display:flex}
.ngs-docked-player.ngs-expanded .media-label{padding:12px clamp(16px,3vw,44px);background:#111113;top:0}
.ngs-docked-player.ngs-expanded .media-label strong{font-size:.9rem}
.ngs-docked-player.ngs-expanded .ngs-shelf-info h3{font-size:clamp(1.6rem,3vw,2.6rem)}
.ngs-docked-player.ngs-expanded .ngs-tracklist{flex:none}
.ngs-docked-player.ngs-expanded .ngs-track-row{min-height:44px;font-size:1rem}
.ngs-docked-player.ngs-expanded [data-track-rows]{overflow:visible}
@media(min-width:900px){
.ngs-docked-player.ngs-shelf-player.ngs-expanded{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(300px,1fr);grid-template-rows:64px auto auto 1fr;column-gap:clamp(24px,4vw,64px);padding:0 clamp(24px,4vw,64px) 24px;align-content:start;align-items:start}
.ngs-docked-player.ngs-expanded .media-label{grid-column:1/-1;margin-inline:calc(-1 * clamp(24px,4vw,64px));height:64px}
.ngs-docked-player.ngs-expanded .video-frame{grid-column:1;grid-row:2;margin-top:18px;max-height:45dvh;aspect-ratio:16/9}
.ngs-docked-player.ngs-expanded .ngs-shelf-info{grid-column:1;grid-row:3;padding:20px 0;background:transparent}
.ngs-docked-player.ngs-expanded .ngs-transport{grid-column:1;grid-row:4;background:transparent;align-self:start}
.ngs-docked-player.ngs-expanded .ngs-tracklist{grid-column:2;grid-row:2/5;align-self:stretch;margin-top:18px;padding:22px;background:#18181b;border-radius:14px;max-height:calc(100dvh - 110px);overflow:hidden}
.ngs-docked-player.ngs-expanded [data-track-rows]{overflow:auto;flex:1}
.ngs-docked-player.ngs-expanded .ngs-tracklist h4{font-size:1.5rem;margin-bottom:14px}
}
@media(max-width:899px){.ngs-docked-player.ngs-expanded .video-frame{max-height:45dvh}.ngs-docked-player.ngs-expanded .ngs-tracklist{padding:16px}}
@media(prefers-reduced-motion:no-preference){.ngs-docked-player.ngs-playing .ngs-track-row[aria-current=true] .ngs-track-index:after{animation:ngsEq .8s alternate infinite ease-in-out}@keyframes ngsEq{to{transform:scaleY(.55)}}}
`;
  dockStyle.textContent += `
.ngs-docked-player .ngs-song-progress{flex:none;background:#19191b;padding:7px 16px 0;display:grid;gap:3px}
.ngs-docked-player .ngs-progress-label,.ngs-docked-player .ngs-progress-times{display:flex;justify-content:space-between;color:#aaa;font-size:.7rem;font-variant-numeric:tabular-nums}
.ngs-docked-player .ngs-song-progress input{appearance:none;width:100%;height:5px;margin:5px 0;background:linear-gradient(to right,#e5c478 0 var(--fill,0%),#414141 var(--fill,0%) 100%);border:0;border-radius:8px;cursor:pointer}
.ngs-docked-player .ngs-song-progress input::-webkit-slider-thumb{appearance:none;background:#e5c478;width:12px;height:12px;border-radius:50%}
.ngs-docked-player .ngs-song-progress input::-moz-range-thumb{background:#e5c478;width:12px;height:12px;border:0;border-radius:50%}
.ngs-docked-player .ngs-song-progress input:disabled{cursor:default;opacity:.5}
.ngs-docked-player .ngs-song-progress input:focus-visible{outline:2px solid #e5c478;outline-offset:5px}
.ngs-docked-player:not(.ngs-expanded) .ngs-shelf-info{padding:9px 14px 5px}
.ngs-docked-player:not(.ngs-expanded) .ngs-transport{padding:3px 12px 6px}
.ngs-docked-player:not(.ngs-expanded) .ngs-tracklist{padding:8px 10px}
.ngs-docked-player:not(.ngs-expanded) .ngs-track-row{min-height:30px;padding:5px 7px}
@media(min-width:1200px){.ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){top:86px;max-height:calc(100dvh - 98px)}.ngs-docked-player:not(.ngs-expanded) .video-frame{height:200px;aspect-ratio:auto}}
@media(min-width:900px){.ngs-docked-player.ngs-shelf-player.ngs-expanded{grid-template-rows:64px auto auto auto 1fr}.ngs-docked-player.ngs-expanded .ngs-song-progress{grid-column:1;grid-row:4;background:transparent;padding:8px 0}.ngs-docked-player.ngs-expanded .ngs-transport{grid-row:5}.ngs-docked-player.ngs-expanded .ngs-tracklist{grid-row:2/6}.ngs-docked-player.ngs-expanded .video-frame{max-height:48dvh}}
`;
  dockStyle.textContent += `.ngs-docked-player .ngs-volume{display:flex;align-items:center;gap:10px;padding:5px 16px 9px;background:#19191b;color:#aaa;font-size:.72rem;flex:none}.ngs-docked-player .ngs-volume input{flex:1;min-width:0;accent-color:#e5c478}.ngs-docked-player .ngs-shelf-links .button{font-size:.7rem;padding:5px 8px;min-height:28px}@media(min-width:900px){.ngs-docked-player.ngs-expanded .ngs-volume{grid-column:1;grid-row:6;background:transparent}.ngs-docked-player.ngs-expanded .ngs-tracklist{grid-row:2/7}.ngs-docked-player.ngs-shelf-player.ngs-expanded{grid-template-rows:64px auto auto auto auto 1fr}}`;
  document.head.append(dockStyle);
  function playerFor(grid) {
    if (sharedPanel) return sharedPanel;
    const panel = document.createElement("section");
    panel.className = "ngs-shelf-player media-shell";
    panel.dataset.playerVersion="7";
    panel.hidden = true;
    panel.setAttribute("aria-label", "NextGen Sessions player");
    panel.innerHTML = '<div class="media-label"><strong><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/></svg> Now playing</strong><button class="ngs-shelf-expand" type="button" aria-label="Expand player" title="Expand player" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg></button><button class="ngs-shelf-close" type="button" aria-label="Close player" title="Close player"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><div class="video-frame"></div><div class="ngs-shelf-info"><img class="ngs-now-art" alt="" width="48" height="48"><div><p class="eyebrow" data-player-kind></p><h3 data-player-title tabindex="-1"></h3><p data-player-artist></p></div><div class="ngs-shelf-links"><a class="button button-secondary" data-player-details hidden>Release details</a><a class="ngs-shelf-external" target="_blank" rel="noopener noreferrer">YouTube ↗</a></div></div><div class="ngs-song-progress" hidden><div class="ngs-progress-label"><span>Song progress</span><span data-song-duration>—</span></div><input type="range" data-song-seek min="0" max="1" value="0" step="1" aria-label="Seek within current song" disabled><div class="ngs-progress-times"><span data-song-elapsed>0:00</span><span data-song-remaining>—</span></div></div><div class="ngs-track-controls ngs-transport" hidden><button type="button" data-prev-track aria-label="Previous track"><svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zm13 0L9 12l10 7z"/></svg></button><button type="button" data-toggle-play aria-label="Play" disabled><svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l12-7z"/></svg></button><button type="button" data-next-track aria-label="Next track"><svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 5h2v14h-2zM5 5l10 7-10 7z"/></svg></button></div><div class="ngs-volume" hidden><label for="ngs-volume-slider">Volume</label><input id="ngs-volume-slider" type="range" min="0" max="100" value="100" aria-label="Playback volume" disabled></div><section class="ngs-tracklist" hidden aria-label="Album tracklist"><h4 data-track-heading>Album tracklist</h4><div data-track-rows></div></section>';
    document.body.append(panel);
    panel.classList.add("ngs-docked-player");
    panel.querySelector(".ngs-shelf-expand").addEventListener("click", e => { const expanded = panel.classList.toggle("ngs-expanded"); document.body.classList.toggle("ngs-player-expanded",expanded); panel.scrollTop=0; e.currentTarget.querySelector("path").setAttribute("d",expanded?"M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5":"M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"); e.currentTarget.setAttribute("aria-label", expanded ? "Dock player" : "Expand player"); e.currentTarget.title = expanded ? "Dock player" : "Expand player"; e.currentTarget.setAttribute("aria-pressed", String(expanded)); });
    panel.querySelector(".ngs-shelf-close").addEventListener("click", () => stop(true));
    sharedPanel = panel;
    return panel;
  }
  let apiPromise;
  function youtubeAPI(){ if(window.YT?.Player) return Promise.resolve(window.YT); if(!apiPromise) apiPromise=new Promise((resolve,reject)=>{const prior=window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady=()=>{try{prior?.();}finally{resolve(window.YT);}}; if(!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')){const tag=document.createElement("script");tag.src="https://www.youtube.com/iframe_api";tag.onerror=reject;document.head.append(tag);} setTimeout(()=>reject(new Error("Player API unavailable")),15000);}).catch(e=>{apiPromise=null;throw e;}); return apiPromise; }
  async function attachTracks(session,data,frame){
    const section=session.panel.querySelector(".ngs-tracklist");
    const rows=section.querySelector("[data-track-rows]");
    const summary=section.querySelector("[data-track-heading]");
    const title=session.panel.querySelector("[data-player-title]");
    const artist=session.panel.querySelector("[data-player-artist]");
    const prev=session.panel.querySelector("[data-prev-track]"),next=session.panel.querySelector("[data-next-track]");
    const toggle=session.panel.querySelector("[data-toggle-play]");
    const volumeBox=session.panel.querySelector(".ngs-volume"),volume=volumeBox.querySelector("input");volumeBox.hidden=false;volume.disabled=true;volume.oninput=()=>{if(active===session&&session.yt)try{session.yt.setVolume(Number(volume.value));}catch{}};
    session.panel.querySelector(".ngs-transport").hidden=false;toggle.disabled=true;
    function syncTransport(state){const playing=state===1;toggle.innerHTML=playing?"<svg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M6 5h4v14H6zm8 0h4v14h-4z\"/></svg>":"<svg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M8 5v14l12-7z\"/></svg>";toggle.setAttribute("aria-label",playing?"Pause":"Play");session.panel.classList.toggle("ngs-playing",playing);}
    syncTransport(-1);toggle.onclick=()=>{if(!ready||!session.yt)return;try{if(session.yt.getPlayerState()===1)session.yt.pauseVideo();else session.yt.playVideo();}catch{}};
    section.hidden=false;summary.textContent="Album tracklist";
    rows.textContent="Loading tracks…";prev.disabled=true;next.disabled=true;
    let tracks;
    try {
      const response=await fetch("/album-tracks.json",{cache:"no-cache"});
      if(!response.ok)throw Error("Track catalogue unavailable");
      tracks=(await response.json())[data.id];
      if(!Array.isArray(tracks)||tracks.length<2||tracks.some((t,i)=>!t.title||!Number.isFinite(t.start)||t.start<0||(i&&t.start<=tracks[i-1].start)))throw Error("Invalid tracklist");
    } catch {
      if(active===session)rows.textContent="Tracklist unavailable for this album. You can still use the video chapters.";
      return;
    }
    if(active!==session)return;
    const format=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
    let current=-1,ready=false, scrubbing=false, songLength=0;
    const progress=session.panel.querySelector(".ngs-song-progress"), seek=progress.querySelector("[data-song-seek]");
    const elapsed=progress.querySelector("[data-song-elapsed]"),remaining=progress.querySelector("[data-song-remaining]"),durationLabel=progress.querySelector("[data-song-duration]");
    progress.hidden=false;seek.disabled=true;seek.value=0;elapsed.textContent="0:00";remaining.textContent="—";durationLabel.textContent="—";seek.style.setProperty("--fill","0%");
    function paintProgress(t,total){if(current<0)return;const end=tracks[current+1]?.start||total;songLength=Math.max(0,end-tracks[current].start);if(!songLength)return;const position=Math.max(0,Math.min(songLength,t-tracks[current].start));seek.disabled=!ready;seek.max=String(Math.floor(songLength));durationLabel.textContent=format(songLength);if(!scrubbing){seek.value=String(Math.floor(position));elapsed.textContent=format(position);remaining.textContent="−"+format(songLength-position);seek.style.setProperty("--fill",(position/songLength*100)+"%");}}
    seek.oninput=()=>{scrubbing=true;const v=Number(seek.value);elapsed.textContent=format(v);remaining.textContent="−"+format(Math.max(0,songLength-v));seek.style.setProperty("--fill",(v/Math.max(1,songLength)*100)+"%");};
    seek.onchange=()=>{if(active===session&&ready&&current>=0){try{session.yt.seekTo(tracks[current].start+Math.min(Number(seek.value),Math.max(0,songLength-.25)),true);}catch{}}scrubbing=false;};seek.onblur=()=>{scrubbing=false;};
    const buttons=tracks.map((track,i)=>{
      const b=document.createElement("button");b.type="button";b.className="ngs-track-row";
      const index=document.createElement("span");index.className="ngs-track-index";index.textContent=String(i+1).padStart(2,"0");index.setAttribute("aria-hidden","true");
      const name=document.createElement("span");name.className="ngs-track-name";name.textContent=track.title;
      const time=document.createElement("small");time.textContent=tracks[i+1]?format(tracks[i+1].start-track.start):"—";
      b.title="Play from "+format(track.start);b.append(index,name,time);
      b.addEventListener("click",()=>select(i));return b;
    });
    function mark(i){
      current=i;document.dispatchEvent(new CustomEvent("ngs:active-track",{detail:{id:data.id,start:tracks[i]?.start??null}}));scrubbing=false;prev.disabled=i<=0;next.disabled=i>=tracks.length-1;
      buttons.forEach((b,j)=>b.setAttribute("aria-current",j===i?"true":"false"));
      const row=buttons[i];if(row&&rows.scrollHeight>rows.clientHeight){const offset=row.getBoundingClientRect().top-rows.getBoundingClientRect().top;if(offset<0||offset+row.offsetHeight>rows.clientHeight)rows.scrollTop+=offset-rows.clientHeight/2+row.offsetHeight/2;}
    }
    function select(i){
      if(active!==session||!tracks[i])return;
      if(ready&&session.yt){try{session.yt.seekTo(tracks[i].start,true);session.yt.playVideo();mark(i);title.textContent=tracks[i].title;artist.textContent=[data.artist,data.title].filter(Boolean).join(" · ");return;}catch{}}
      // Direct embed timestamp fallback keeps listening on this page.
      ready=false;toggle.disabled=true;seek.disabled=true;volume.disabled=true;clearInterval(session.timer);
      try{session.yt?.destroy();}catch{}
      session.yt=null;
      const replacement=frame.cloneNode(false);
      replacement.src="https://www.youtube-nocookie.com/embed/"+data.id+"?autoplay=1&playsinline=1&rel=0&enablejsapi=1&start="+Math.floor(tracks[i].start)+"&origin="+encodeURIComponent(location.origin);
      session.panel.querySelector(".video-frame").replaceChildren(replacement);
      frame=replacement;mark(i);title.textContent=tracks[i].title;artist.textContent=[data.artist,data.title].filter(Boolean).join(" · ");
      connect();
    }
    let generation=0;
    async function connect(){
      const token=++generation, target=frame;
      try{
        const YT=await youtubeAPI();
        if(active!==session||token!==generation||!target.isConnected)return;
        session.yt=new YT.Player(target,{events:{onReady:event=>{
          if(active!==session||token!==generation)return;
          ready=true;toggle.disabled=false;volume.disabled=false;volume.value=String(event.target.getVolume());syncTransport(event.target.getPlayerState());clearInterval(session.timer);
          session.timer=setInterval(()=>{
            if(active!==session||token!==generation)return;
            try{
              syncTransport(event.target.getPlayerState());
              const t=event.target.getCurrentTime();
              let i=-1;for(let j=0;j<tracks.length;j++){if(tracks[j].start<=t)i=j;else break;}
              if(i!==current){mark(i);title.textContent=i<0?data.title:tracks[i].title;artist.textContent=[data.artist,data.title].filter(Boolean).join(" · ");}
              const duration=event.target.getDuration();
              if(session.library && (event.target.getPlayerState()===0 || Date.now()-(session.lastProgress||0)>=5000)){session.lastProgress=Date.now();session.library.savePlaybackProgress(data.id,t,duration,event.target.getPlayerState()===0);}
              paintProgress(t,duration);
              if(Number.isFinite(duration)&&duration>0&&session.reportedDuration!==duration){session.reportedDuration=duration;document.dispatchEvent(new CustomEvent("ngs:active-track",{detail:{id:data.id,start:tracks[current]?.start??null,duration}}));}
              if(duration>tracks[tracks.length-1].start)buttons[buttons.length-1].querySelector("small").textContent=format(duration-tracks[tracks.length-1].start);
            }catch{}
          },500);
        }}});
      }catch{}
    }
    summary.replaceChildren(document.createTextNode("Tracklist"));const count=document.createElement("span");count.textContent=tracks.length+" tracks";summary.append(count);
    rows.replaceChildren(...buttons);
    prev.onclick=()=>select(current-1);next.onclick=()=>select(current+1);
    const initial=tracks.findIndex(t=>t.start===Number(data.start||0));mark(initial);if(initial>=0){title.textContent=tracks[initial].title;artist.textContent=[data.artist,data.title].filter(Boolean).join(" · ");}connect();
  }
  function stop(restoreFocus = false) {
    if (!active) return;
    const previous = active;
    active = null;
    if(previous.library&&previous.yt){try{previous.library.savePlaybackProgress(previous.id,previous.yt.getCurrentTime(),previous.yt.getDuration(),previous.yt.getPlayerState()===0);}catch{}}
    clearInterval(previous.timer);
    try{previous.yt?.destroy();}catch{}
    previous.panel.querySelector(".ngs-tracklist").hidden=true;
    previous.panel.querySelector(".ngs-transport").hidden=true;
    previous.panel.querySelector(".ngs-song-progress").hidden=true;
    previous.panel.querySelector(".ngs-volume").hidden=true;
    document.dispatchEvent(new CustomEvent("ngs:active-track",{detail:{id:previous.id,start:null}}));
    previous.panel.classList.remove("ngs-playing");
    previous.panel.querySelector(".video-frame").replaceChildren();
    previous.panel.hidden = true;
    document.body.classList.remove("ngs-player-open","ngs-player-expanded");
    previous.panel.classList.remove("ngs-expanded");
    const expand=previous.panel.querySelector(".ngs-shelf-expand");expand.setAttribute("aria-pressed","false");expand.setAttribute("aria-label","Expand player");expand.title="Expand player";expand.querySelector("path").setAttribute("d","M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5");
    previous.card.classList.remove("ngs-is-playing");
    previous.card.querySelector(".ngs-album-play")?.setAttribute("aria-pressed","false");
    if (restoreFocus && previous.trigger.isConnected) previous.trigger.focus({preventScroll:true});
  }
  function play(grid, card, trigger, data) {
    if (!idOK(data.id)) return;
    stop();
    document.dispatchEvent(new Event("ngs:stop-hero"));
    const panel = playerFor(grid);
    const artwork=panel.querySelector(".ngs-now-art");
    artwork.onerror=()=>{artwork.onerror=null;artwork.src="https://i.ytimg.com/vi/"+data.id+"/hqdefault.jpg";};
    artwork.src=/album/i.test(data.kind)?"/assets/albums/"+data.id+".webp":"https://i.ytimg.com/vi/"+data.id+"/hqdefault.jpg";
    panel.style.setProperty("--ngs-player-art",`url("${artwork.src}")`);
    panel.querySelector("[data-player-title]").textContent = data.title;
    panel.querySelector("[data-player-kind]").textContent = data.kind;
    panel.querySelector("[data-player-artist]").textContent = data.artist || "";
    const details = panel.querySelector("[data-player-details]");
    const isAlbum=/album/i.test(data.kind);
    details.hidden = !isAlbum&&!/^\/releases\/[a-z0-9-]+\/$/.test(data.details || "");
    details.textContent=isAlbum?"View album":"Release details";
    if (!details.hidden) details.href = isAlbum?"/albums/view/?id="+data.id:data.details;
    panel.querySelector(".ngs-shelf-external").href = "https://www.youtube.com/watch?v=" + data.id;
    const frame = document.createElement("iframe");
    frame.title = data.title + " — NextGen Sessions";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = "https://www.youtube-nocookie.com/embed/" + data.id + "?autoplay=1&playsinline=1&rel=0&enablejsapi=1&start="+Math.max(0,Math.floor(Number(data.start)||0))+"&origin="+encodeURIComponent(location.origin);
    panel.querySelector(".video-frame").replaceChildren(frame);
    card.classList.add("ngs-is-playing");
    card.querySelector(".ngs-album-play")?.setAttribute("aria-pressed","true");
    active = {panel,card,trigger,id:data.id};
    const session=active;
    import('/listening-library.js').then(m=>{if(active!==session)return;m.recordListening({id:data.id,title:[data.artist,data.title].filter(Boolean).join(' — ')});session.library=m;}).catch(()=>{});
    panel.hidden = false;
    document.body.classList.add("ngs-player-open");
    if(/album/i.test(data.kind)) attachTracks(active,data,frame);

  }
  document.addEventListener("ngs:hero-play", () => stop());
  document.addEventListener("ngs:play-docked", e => { const d = e.detail; if (d && d.card && d.trigger) play(null,d.card,d.trigger,d); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && active && !e.defaultPrevented) { if(active.panel.classList.contains("ngs-expanded"))active.panel.querySelector(".ngs-shelf-expand").click();else stop(true); } });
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
    new MutationObserver(() => { prepareReleaseCards(grid); }).observe(grid,{childList:true});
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
      if (art) { art.href="/albums/view/?id="+card.dataset.albumId;art.setAttribute("aria-label","View album: " + title); art.removeAttribute("target"); }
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
      const trigger = e.target.closest(".ngs-album-play,.ngs-album-link");
      const card = trigger?.closest("[data-album-id]");
      if (!card || !plainClick(e) || !idOK(card.dataset.albumId)) return;
      e.preventDefault();
      play(albumGrid,card,trigger,{id:card.dataset.albumId,title:card.querySelector("h3")?.textContent || "Full album",artist:card.querySelector(".ngs-album-copy p")?.textContent,kind:"Official full album"});
    });
    if (hero) {
      // The full album archive is maintained by the existing catalogue workflow.
      // Append only newly published archive cards; keep the original shelf if offline.
      whenShelfNeeded(albumGrid,()=>fetch("/albums/", {cache:"no-cache"}).then(r => {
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
      }).catch(() => {}));
    }
  }
  if (hero) {
    const mixGrid = document.getElementById("ngsMixGrid");
    if (mixGrid) {
      wireReleaseGrid(mixGrid);
      whenShelfNeeded(mixGrid,()=>fetch("/mixes.json",{cache:"no-cache"}).then(r => {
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
      }).catch(() => {}));
    }
  }
})();