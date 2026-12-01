(() => {
  "use strict";
  const idOK = id => /^[A-Za-z0-9_-]{11}$/.test(id || "");
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = document.getElementById("latestVideoFrame");
  const releaseGrid = document.getElementById("releaseGrid");
  const albumGrid = document.querySelector(".ngs-album-grid");
  let active = null;
  let sharedPanel = null;
  const dockStyle = document.createElement("style");
  dockStyle.textContent = `.ngs-docked-player.ngs-shelf-player{position:fixed;z-index:10000;right:18px;bottom:18px;width:min(420px,calc(100vw - 36px));max-width:none;margin:0;max-height:calc(100dvh - 36px);overflow:auto;box-shadow:0 16px 60px #000c;border-radius:16px}.ngs-docked-player.ngs-shelf-player .video-frame{position:relative;width:100%;height:auto;min-height:200px;aspect-ratio:16/9;padding:0}.ngs-docked-player .video-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.ngs-docked-player .media-label{gap:8px;padding:10px 12px}.ngs-docked-player .media-label strong{flex:1;font-size:.68rem}.ngs-docked-player .ngs-shelf-expand,.ngs-docked-player .ngs-shelf-close{background:#24221e;border:1px solid #655536;border-radius:8px;color:#e6cf9a;min-height:36px;padding:6px 10px;font:inherit;font-size:.75rem;cursor:pointer}.ngs-docked-player .ngs-shelf-info{padding:12px 16px;gap:6px}.ngs-docked-player .ngs-shelf-info h3{font-size:1rem;margin:4px 0}.ngs-docked-player .ngs-shelf-links{gap:10px}.ngs-docked-player.ngs-expanded{width:min(820px,calc(100vw - 36px))}.ngs-docked-player .ngs-shelf-expand:focus-visible{outline:2px solid white;outline-offset:2px}@media(max-width:600px){.ngs-docked-player.ngs-shelf-player{right:8px;bottom:max(8px,env(safe-area-inset-bottom));width:min(420px,calc(100vw - 16px));max-height:calc(100dvh - 16px)}.ngs-docked-player.ngs-expanded{width:calc(100vw - 16px)}.ngs-docked-player .ngs-shelf-info{padding:8px 12px}.ngs-docked-player .ngs-shelf-links a{min-height:32px}}`;
  dockStyle.textContent += `.ngs-docked-player .media-label strong{display:flex;align-items:center;gap:8px;letter-spacing:.12em}.ngs-docked-player.ngs-shelf-player .ngs-shelf-expand,.ngs-docked-player.ngs-shelf-player .ngs-shelf-close{display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;background:transparent;color:#c6c3bd}.ngs-docked-player .ngs-shelf-expand:hover,.ngs-docked-player .ngs-shelf-close:hover{background:#35312a;color:#f1d28d}.ngs-docked-player .ngs-shelf-info{background:linear-gradient(120deg,#201d18,#151515);align-items:center}.ngs-docked-player .ngs-shelf-info h3{font-size:1.12rem;letter-spacing:-.02em}.ngs-docked-player .ngs-shelf-info .eyebrow{font-size:.64rem}.ngs-docked-player .ngs-shelf-external{font-size:.7rem;opacity:.75}.ngs-tracklist{padding:10px 14px;border-top:1px solid #ffffff15}.ngs-tracklist[hidden]{display:none}.ngs-tracklist summary{cursor:pointer;font-weight:700;color:#d9ba75;font-size:.84rem}.ngs-tracklist [data-track-rows]{max-height:160px;overflow:auto;margin-top:10px}.ngs-track-row{display:flex;justify-content:space-between;gap:12px;width:100%;text-align:left;padding:9px 6px;background:transparent;border:0;border-bottom:1px solid #ffffff12;color:#ddd;font:inherit;font-size:.8rem;cursor:pointer}.ngs-track-row[aria-current=true]{color:#e4c477;background:#d4af3712}.ngs-track-row small{color:#aaa}@media(prefers-reduced-motion:no-preference){.ngs-docked-player:not([hidden]){animation:ngsDockIn .2s ease-out}@keyframes ngsDockIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}}`;
  dockStyle.textContent += `@media(min-width:1200px){body.ngs-player-open{padding-right:380px;box-sizing:border-box}body.ngs-player-open .ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){right:12px;top:90px;bottom:12px;width:356px;max-height:calc(100dvh - 102px);border-radius:14px;overflow:auto;display:flex;flex-direction:column}body.ngs-player-open .ngs-docked-player:not(.ngs-expanded) .video-frame{flex:none;min-height:200px}body.ngs-player-open .ngs-docked-player:not(.ngs-expanded) .ngs-tracklist [data-track-rows]{max-height:340px}}.ngs-docked-player .ngs-track-controls{display:flex;justify-content:center;gap:12px;padding:6px 0 10px}.ngs-track-controls button{border:1px solid #4b4130;background:#22201b;color:#e4c477;border-radius:8px;padding:8px 12px;font:inherit;cursor:pointer}.ngs-track-controls button:disabled{opacity:.35;cursor:default}.ngs-track-row:focus-visible,.ngs-track-controls button:focus-visible{outline:2px solid #e4c477;outline-offset:2px}@media(max-width:1199px){body.ngs-player-open{padding-bottom:390px}.ngs-docked-player.ngs-shelf-player{max-height:70dvh}}`;
  dockStyle.textContent += `.ngs-docked-player .ngs-tracklist{flex:none;background:#151515}.ngs-docked-player .ngs-tracklist [data-track-rows]{max-height:clamp(140px,30vh,340px)}.ngs-docked-player .ngs-track-row{min-height:38px}.ngs-docked-player .ngs-track-row span{overflow-wrap:anywhere}.ngs-docked-player .ngs-track-row small{flex:none;font-variant-numeric:tabular-nums}.ngs-docked-player .media-label{flex:none}.ngs-docked-player .ngs-shelf-info{flex:none}@media(min-width:1000px) and (max-width:1199px){body.ngs-player-open{padding-right:340px;padding-bottom:0;box-sizing:border-box}body.ngs-player-open .ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){right:10px;top:80px;bottom:10px;width:320px;max-height:calc(100dvh - 90px)}}`;
  dockStyle.textContent += ` 
.ngs-docked-player.ngs-shelf-player{color-scheme:dark;scrollbar-width:thin;scrollbar-color:#49443a #171717;background:#141414;border:1px solid #514731;box-shadow:0 12px 40px #0008}
.ngs-docked-player .media-label{padding:8px 14px;background:#191919;border-bottom:1px solid #ffffff0d}
.ngs-docked-player .ngs-shelf-info{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:10px;padding:12px 14px;background:#181818}
.ngs-docked-player .ngs-now-art{width:48px;height:48px;object-fit:cover;border-radius:6px;background:#24211b}
.ngs-docked-player .ngs-shelf-info h3{font-size:1.16rem;line-height:1.2;margin:3px 0;letter-spacing:-.025em}
.ngs-docked-player .ngs-shelf-info p:not(.eyebrow){font-size:.78rem;line-height:1.4}
.ngs-docked-player .ngs-shelf-links{justify-content:flex-end;gap:5px}
.ngs-docked-player .ngs-shelf-external{min-height:32px;color:#aaa;font-size:.68rem}
.ngs-docked-player .ngs-tracklist{padding:12px 10px;background:#141414}
.ngs-docked-player .ngs-tracklist summary{margin:0 4px 6px;font-size:.86rem;letter-spacing:0;color:#f0ede5}
.ngs-docked-player .ngs-track-controls{gap:16px;padding:4px 0 8px}
.ngs-docked-player .ngs-track-controls button{display:grid;place-items:center;width:42px;height:36px;padding:0;background:#24211c;border:1px solid #55472f;border-radius:9px}
.ngs-docked-player .ngs-track-controls button:not(:disabled):hover{background:#3a3020}
.ngs-docked-player .ngs-track-row{display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:9px;min-height:38px;padding:8px 7px;border:0;border-radius:6px;font-size:.83rem;line-height:1.3;color:#e5e1d9}
.ngs-docked-player .ngs-track-row:hover{background:#ffffff0b}
.ngs-docked-player .ngs-track-row[aria-current=true]{background:#d4af3717;color:#e6c77d}
.ngs-docked-player .ngs-track-index{font-size:.72rem;color:#999;text-align:center;font-variant-numeric:tabular-nums}
.ngs-docked-player .ngs-track-row[aria-current=true] .ngs-track-index{font-size:0;color:#e6c77d}
.ngs-docked-player .ngs-track-row[aria-current=true] .ngs-track-index:after{content:"▮▮▮";font-size:9px;letter-spacing:1px}
.ngs-docked-player .ngs-track-row small{font-size:.72rem;color:#a6a29a}
.ngs-docked-player .ngs-tracklist [data-track-rows]{scrollbar-width:thin;scrollbar-color:#49443a transparent;overscroll-behavior:contain}
.ngs-docked-player::-webkit-scrollbar,.ngs-docked-player [data-track-rows]::-webkit-scrollbar{width:6px}
.ngs-docked-player::-webkit-scrollbar-thumb,.ngs-docked-player [data-track-rows]::-webkit-scrollbar-thumb{background:#49443a;border-radius:8px}
.ngs-docked-player::-webkit-scrollbar-track,.ngs-docked-player [data-track-rows]::-webkit-scrollbar-track{background:transparent}
@media(min-width:1200px){body.ngs-player-open{padding-right:400px}body.ngs-player-open .ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){width:376px;top:80px;max-height:calc(100dvh - 92px)}}
@media(min-width:1000px) and (min-height:650px){body.ngs-player-open .ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){display:flex;flex-direction:column;overflow:hidden}body.ngs-player-open .ngs-docked-player:not(.ngs-expanded) .ngs-tracklist:not([hidden]){flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}body.ngs-player-open .ngs-docked-player:not(.ngs-expanded) .ngs-tracklist:not([open]){flex:0}body.ngs-player-open .ngs-docked-player:not(.ngs-expanded) .ngs-tracklist[open] [data-track-rows]{flex:1;min-height:0;max-height:none;overflow:auto;margin-top:3px}}
@media(max-width:999px),(max-height:649px){.ngs-docked-player .ngs-tracklist [data-track-rows]{max-height:none;overflow:visible}}
`;
  dockStyle.textContent += `
.ngs-docked-player.ngs-shelf-player{background:#111113;border:1px solid #3c3528;border-radius:18px;box-shadow:0 12px 48px #0007;isolation:isolate}
.ngs-docked-player .media-label{background:#171719;padding:10px 16px}
.ngs-docked-player .media-label strong{font-size:.75rem;letter-spacing:.13em;color:#e6c477}
.ngs-docked-player .video-frame{border-radius:0}
.ngs-docked-player .ngs-shelf-info{position:relative;isolation:isolate;grid-template-columns:minmax(0,1fr) auto;gap:6px 8px;padding:18px 18px 12px;background:linear-gradient(150deg,#292219,#18181a 75%)}
.ngs-docked-player .ngs-shelf-info:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#18181aee,#18181acc),var(--ngs-player-art) center/cover;opacity:.55;pointer-events:none}
.ngs-docked-player .ngs-now-art{display:none}
.ngs-docked-player .ngs-shelf-info h3{font-size:clamp(1.3rem,1.5vw,1.65rem);font-weight:800;letter-spacing:-.035em;line-height:1.12;margin:5px 0 7px;color:#faf7ef}
.ngs-docked-player .ngs-shelf-info .eyebrow{font-size:.65rem;letter-spacing:.13em;color:#cfb16d}
.ngs-docked-player .ngs-shelf-info p:not(.eyebrow){font-size:.83rem;color:#c2beb5}
.ngs-docked-player .ngs-transport{flex:none;display:flex;align-items:center;justify-content:center;gap:20px;padding:9px 12px 16px;background:#18181a;border-bottom:1px solid #ffffff0e}
.ngs-docked-player .ngs-transport[hidden]{display:none!important}
.ngs-docked-player .ngs-transport button{border:0;background:transparent;border-radius:50%;width:40px;height:40px;color:#ddd}
.ngs-docked-player .ngs-transport button[data-toggle-play]{width:48px;height:48px;background:#e5c478;color:#13110c}
.ngs-docked-player .ngs-transport button[data-toggle-play]:not(:disabled):hover{background:#ffe1a1}
.ngs-docked-player .ngs-tracklist{background:#111113;padding:13px 12px}
.ngs-docked-player .ngs-tracklist h4{display:flex;align-items:center;justify-content:space-between;margin:0 5px 10px;font-size:1.05rem;font-weight:750;letter-spacing:-.025em;color:#f2efe8}
.ngs-docked-player .ngs-tracklist h4 span{font-size:.72rem;font-weight:500;color:#a5a29c;letter-spacing:0}
.ngs-docked-player .ngs-track-row{grid-template-columns:23px minmax(0,1fr) auto;gap:10px;min-height:40px;padding:8px 8px;border-radius:7px;font-size:.86rem}
.ngs-docked-player .ngs-track-row[aria-current=true]{background:linear-gradient(90deg,#d4af3720,#d4af3708);box-shadow:inset 2px 0 #e3c477}
.ngs-docked-player .ngs-track-row[aria-current=true] .ngs-track-name{font-weight:700}
.ngs-docked-player .ngs-track-row[aria-current=true] .ngs-track-index:after{content:"";display:inline-block;width:15px;height:15px;background:linear-gradient(currentColor,currentColor) left bottom/3px 55% no-repeat,linear-gradient(currentColor,currentColor) center bottom/3px 100% no-repeat,linear-gradient(currentColor,currentColor) right bottom/3px 75% no-repeat}
@media(prefers-reduced-motion:no-preference){.ngs-docked-player.ngs-playing .ngs-track-row[aria-current=true] .ngs-track-index:after{animation:ngsEqualizer .85s ease-in-out infinite alternate}@keyframes ngsEqualizer{to{transform:scaleY(.55)}}}
@media(min-width:1200px){body.ngs-player-open{padding-right:clamp(380px,24vw,444px)}body.ngs-player-open .ngs-docked-player.ngs-shelf-player:not(.ngs-expanded){width:calc(clamp(380px,24vw,444px) - 24px);top:80px}}
@media(min-width:1000px) and (min-height:650px){body.ngs-player-open .ngs-docked-player:not(.ngs-expanded) .ngs-tracklist:not([hidden]){flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}body.ngs-player-open .ngs-docked-player:not(.ngs-expanded) .ngs-tracklist [data-track-rows]{flex:1;min-height:0;max-height:none;overflow:auto}}
@media(min-width:1000px){.ngs-docked-player.ngs-expanded{top:80px;bottom:16px;width:min(940px,calc(100vw - 32px));display:grid;grid-template-columns:minmax(0,1.4fr) minmax(260px,1fr);grid-template-rows:auto minmax(200px,auto) auto 1fr;align-content:start;overflow:auto}.ngs-docked-player.ngs-expanded .media-label{grid-column:1/-1}.ngs-docked-player.ngs-expanded .video-frame{grid-column:1;grid-row:2}.ngs-docked-player.ngs-expanded .ngs-shelf-info{grid-column:1;grid-row:3}.ngs-docked-player.ngs-expanded .ngs-transport{grid-column:1;grid-row:4;align-self:start}.ngs-docked-player.ngs-expanded .ngs-tracklist{grid-column:2;grid-row:2/5}.ngs-docked-player.ngs-expanded [data-track-rows]{max-height:none;overflow:visible}}
.ngs-docked-player[hidden],.ngs-docked-player .ngs-tracklist[hidden]{display:none!important}
`;
  document.head.append(dockStyle);
  function playerFor(grid) {
    if (sharedPanel) return sharedPanel;
    const panel = document.createElement("section");
    panel.className = "ngs-shelf-player media-shell";
    panel.hidden = true;
    panel.setAttribute("aria-label", "NextGen Sessions player");
    panel.innerHTML = '<div class="media-label"><strong><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/></svg> Now playing</strong><button class="ngs-shelf-expand" type="button" aria-label="Expand player" title="Expand player" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg></button><button class="ngs-shelf-close" type="button" aria-label="Close player" title="Close player"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><div class="video-frame"></div><div class="ngs-shelf-info"><img class="ngs-now-art" alt="" width="48" height="48"><div><p class="eyebrow" data-player-kind></p><h3 data-player-title tabindex="-1"></h3><p data-player-artist></p></div><div class="ngs-shelf-links"><a class="button button-secondary" data-player-details hidden>Release details</a><a class="ngs-shelf-external" target="_blank" rel="noopener noreferrer">YouTube ↗</a></div></div><div class="ngs-track-controls ngs-transport" hidden><button type="button" data-prev-track aria-label="Previous track"><svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zm13 0L9 12l10 7z"/></svg></button><button type="button" data-toggle-play aria-label="Play" disabled><svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l12-7z"/></svg></button><button type="button" data-next-track aria-label="Next track"><svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 5h2v14h-2zM5 5l10 7-10 7z"/></svg></button></div><section class="ngs-tracklist" hidden aria-label="Album tracklist"><h4 data-track-heading>Album tracklist</h4><div data-track-rows></div></section>';
    document.body.append(panel);
    panel.classList.add("ngs-docked-player");
    panel.querySelector(".ngs-shelf-expand").addEventListener("click", e => { const expanded = panel.classList.toggle("ngs-expanded"); e.currentTarget.setAttribute("aria-label", expanded ? "Dock player" : "Expand player"); e.currentTarget.title = expanded ? "Dock player" : "Expand player"; e.currentTarget.setAttribute("aria-pressed", String(expanded)); });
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
    let current=-1,ready=false;
    const buttons=tracks.map((track,i)=>{
      const b=document.createElement("button");b.type="button";b.className="ngs-track-row";
      const index=document.createElement("span");index.className="ngs-track-index";index.textContent=String(i+1).padStart(2,"0");index.setAttribute("aria-hidden","true");
      const name=document.createElement("span");name.className="ngs-track-name";name.textContent=track.title;
      const time=document.createElement("small");time.textContent=tracks[i+1]?format(tracks[i+1].start-track.start):"—";
      b.title="Play from "+format(track.start);b.append(index,name,time);
      b.addEventListener("click",()=>select(i));return b;
    });
    function mark(i){
      current=i;prev.disabled=i<=0;next.disabled=i>=tracks.length-1;
      buttons.forEach((b,j)=>b.setAttribute("aria-current",j===i?"true":"false"));
    }
    function select(i){
      if(active!==session||!tracks[i])return;
      if(ready&&session.yt){try{session.yt.seekTo(tracks[i].start,true);session.yt.playVideo();mark(i);title.textContent=tracks[i].title;artist.textContent=[data.artist,data.title].filter(Boolean).join(" · ");return;}catch{}}
      // Direct embed timestamp fallback keeps listening on this page.
      ready=false;toggle.disabled=true;clearInterval(session.timer);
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
          ready=true;toggle.disabled=false;syncTransport(event.target.getPlayerState());clearInterval(session.timer);
          session.timer=setInterval(()=>{
            if(active!==session||token!==generation)return;
            try{
              syncTransport(event.target.getPlayerState());
              const t=event.target.getCurrentTime();
              let i=-1;for(let j=0;j<tracks.length;j++){if(tracks[j].start<=t)i=j;else break;}
              if(i!==current){mark(i);title.textContent=i<0?data.title:tracks[i].title;artist.textContent=[data.artist,data.title].filter(Boolean).join(" · ");}
              const duration=event.target.getDuration();
              if(duration>tracks[tracks.length-1].start)buttons[buttons.length-1].querySelector("small").textContent=format(duration-tracks[tracks.length-1].start);
            }catch{}
          },500);
        }}});
      }catch{}
    }
    summary.replaceChildren(document.createTextNode("Tracklist"));const count=document.createElement("span");count.textContent=tracks.length+" tracks";summary.append(count);
    rows.replaceChildren(...buttons);
    prev.onclick=()=>select(current-1);next.onclick=()=>select(current+1);
    mark(-1);connect();
  }
  function stop(restoreFocus = false) {
    if (!active) return;
    const previous = active;
    active = null;
    clearInterval(previous.timer);
    try{previous.yt?.destroy();}catch{}
    previous.panel.querySelector(".ngs-tracklist").hidden=true;
    previous.panel.querySelector(".ngs-transport").hidden=true;
    previous.panel.classList.remove("ngs-playing");
    previous.panel.querySelector(".video-frame").replaceChildren();
    previous.panel.hidden = true;
    document.body.classList.remove("ngs-player-open");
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
    details.hidden = !/^\/releases\/[a-z0-9-]+\/$/.test(data.details || "");
    if (!details.hidden) details.href = data.details;
    panel.querySelector(".ngs-shelf-external").href = "https://www.youtube.com/watch?v=" + data.id;
    const frame = document.createElement("iframe");
    frame.title = data.title + " — NextGen Sessions";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = "https://www.youtube-nocookie.com/embed/" + data.id + "?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin="+encodeURIComponent(location.origin);
    panel.querySelector(".video-frame").replaceChildren(frame);
    card.classList.add("ngs-is-playing");
    card.querySelector(".ngs-album-play")?.setAttribute("aria-pressed","true");
    active = {panel,card,trigger};
    import('/listening-library.js').then(m=>m.recordListening({id:data.id,title:[data.artist,data.title].filter(Boolean).join(' — ')})).catch(()=>{});
    panel.hidden = false;
    document.body.classList.add("ngs-player-open");
    if(/album/i.test(data.kind)) attachTracks(active,data,frame);

  }
  document.addEventListener("ngs:hero-play", () => stop());
  document.addEventListener("ngs:play-docked", e => { const d = e.detail; if (d && d.card && d.trigger) play(null,d.card,d.trigger,d); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && active && !e.defaultPrevented) stop(true); });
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