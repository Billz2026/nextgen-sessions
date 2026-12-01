(() => {
  "use strict";
  const page = document.querySelector(".ngs-division-2027");
  if (!page) return;
  const lanes = {
    dancehall: { album: /\bdancehall\b/i, mix: "dancehall" },
    "hip-hop-g-funk": { album: /\b(?:hip[\s-]?hop|g[\s-]?funk)\b/i, mix: "hip-hop" },
    "uk-rap-grime": { album: /\b(?:UK rap|grime)\b/i, mix: "uk-rap" },
    "reggae-lovers-rock": { album: /\b(?:reggae|lovers rock)\b/i },
    "rnb-soul": { album: /\b(?:R&B|soul)\b/i },
    "us-drill": {}, pop: {},
    "global-sounds": { mix: "bhangra" }
  };
  const lane = lanes[page.dataset.genreSlug];
  if (!lane) return;
  const valid = item => /^[A-Za-z0-9_-]{11}$/.test(item?.id || "") && Number.isFinite(Date.parse(item.published)) && Date.parse(item.published) <= Date.now();
  const newest = items => items.filter(valid).sort((a,b) => Date.parse(b.published)-Date.parse(a.published))[0];
  const set = (selector,value) => {const el=page.querySelector(selector);if(el && value) el.textContent=value;};
  const image = (selector,item,alt) => {const el=page.querySelector(selector);if(!el)return;el.src="https://i.ytimg.com/vi/"+item.id+"/maxresdefault.jpg";el.alt=alt;el.onerror=()=>{el.onerror=null;el.src="https://i.ytimg.com/vi/"+item.id+"/hqdefault.jpg";};};
  async function load(path,key){const res=await fetch(path,{cache:"no-cache"});if(!res.ok)throw Error("Catalogue unavailable");const data=await res.json();return Array.isArray(data[key])?data[key]:[];}
  load("/albums.json","albums").then(items=>{
    const album=newest(items.filter(a=>lane.album?.test(a.rawTitle||"")&&a.albumTitle&&a.artist));
    if(!album)return;
    set("[data-division-album-title]",album.albumTitle);set("[data-division-album-artist]",album.artist);image("[data-division-album-image]",album,album.albumTitle+" by "+album.artist);
  }).catch(()=>{});
  load("/mixes.json","mixes").then(items=>{
    const mix=newest(items.filter(m=>m.collection===lane.mix&&m.title));
    if(!mix)return;set("[data-division-mix-title]",mix.title);image("[data-division-mix-image]",mix,mix.title);
  }).catch(()=>{});
})();