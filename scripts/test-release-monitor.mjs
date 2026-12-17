import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";
import {verifyVideo,ReleaseState} from "../workers/release-monitor/index.mjs";

const channel="UCJdBLa1mf6yxk7xaOzSpBjg";
const video={id:"X5OGlFlVLBE",snippet:{channelId:channel,title:"Renz Cole - Still Got Smoke | UK Rap 2026 | NextGen Sessions",publishedAt:"2026-12-09T18:00:39Z",liveBroadcastContent:"none"},status:{privacyStatus:"public",uploadStatus:"processed",embeddable:true},contentDetails:{duration:"PT3M38S"}};
const now=Date.parse("2026-12-10T00:00:00Z");
const valid=verifyVideo(video,now);
assert.equal(valid.id,video.id);
assert.equal(valid.title,"Still Got Smoke");
for(const v of [
 {...video,status:{...video.status,privacyStatus:"private"}},
 {...video,status:{...video.status,privacyStatus:"unlisted"}},
 {...video,snippet:{...video.snippet,channelId:"different"}},
 {...video,snippet:{...video.snippet,publishedAt:"2099-01-01T00:00:00Z"}},
 {...video,snippet:{...video.snippet,title:"Renz Cole - Promo | UK Rap 2026 | NextGen Sessions"}},
 {...video,contentDetails:{duration:"PT2M59S"}},
 {...video,snippet:{...video.snippet,liveBroadcastContent:"upcoming"}}
])assert.equal(verifyVideo(v,now),null);
assert.equal(verifyVideo({...video,snippet:{...video.snippet,title:"NextGen Sessions - Dancehall Mashup | NextGen Sessions"},contentDetails:{duration:"PT30M"}},now).contentType,"long-mix");

const originalDate=Date.now;
Date.now=()=>now;
const data = new Map(), dispatches=[];
const storage={get:async k=>data.get(k),put:async(k,v)=>data.set(k,v)};
const originalFetch=globalThis.fetch;
globalThis.fetch=async (input,opts={})=>{
  const url=String(input);
  if(url.includes("googleapis.com")&&url.includes("playlistItems"))return Response.json({items:[{contentDetails:{videoId:video.id}}]});
  if(url.includes("googleapis.com")&&url.includes("/videos?"))return Response.json({items:[video]});
  if(url.includes("nextgensessions.com/latest-feed"))return Response.json({latest:{id:"OldRelease1"}});
  if(url.includes("nextgensessions.com/releases.json"))return Response.json({releases:[]});
  if(url.includes("api.github.com")&&opts.method==="POST"){dispatches.push(url);return new Response(null,{status:204});}
  throw new Error("Unexpected network call: "+url);
};
try{
  const state=new ReleaseState({storage},{YOUTUBE_API_KEY:"test",GITHUB_ACTIONS_TOKEN:"test"});
  assert.equal((await state.fetch(new Request("https://test/refresh",{method:"POST"}))).status,204);
  const payload=await (await state.fetch(new Request("https://test/latest"))).json();
  assert.equal(payload.latest.id,video.id);
  assert.equal(payload.latestSingle.id,video.id);
  assert.equal(dispatches.length,2);
  await state.fetch(new Request("https://test/refresh",{method:"POST"}));
  assert.equal(dispatches.length,2,"Duplicate checks must not dispatch again");
}finally{globalThis.fetch=originalFetch;Date.now=originalDate;}

const apiSource=await readFile(new URL("../functions/api/latest.js",import.meta.url),"utf8");
const api=await import("data:text/javascript;base64,"+Buffer.from(apiSource).toString("base64"));
const released={...valid,published:"2025-01-01T00:00:00Z"};
const future={...released,id:"Future00001",published:"2099-01-01T00:00:00Z"};
const short={...released,id:"Short000001",durationSeconds:120};
const contexts=[];globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
const request=new Request("https://nextgensessions.com/api/latest");
const context={request,env:{RELEASE_MONITOR:{fetch:async()=>Response.json({source:"verified-youtube-release-monitor",items:[future,short,released],latestSingle:released})},ASSETS:{fetch:async()=>Response.json({})}},waitUntil:promise=>contexts.push(promise)};
const output=await api.onRequestGet(context);
assert.equal(output.status,200);
assert.equal(output.headers.get("cache-control"),"public, max-age=15, s-maxage=15");
const payload=await output.json();
assert.equal(payload.source,"verified-catalogues-plus-release-monitor");
assert.equal(payload.latest.id,released.id);
assert.deepEqual(payload.releases.map(x=>x.id),[released.id]);
await Promise.all(contexts);

const heroCode=await readFile(new URL("../cinematic-home.js",import.meta.url),"utf8");
const nodes=new Map();
function n(id){if(!nodes.has(id))nodes.set(id,{dataset:{},style:{setProperty(){}},addEventListener(){},toggleAttribute(){},querySelector(){return {textContent:"",dataset:{},addEventListener(){},setAttribute(){}}},querySelectorAll(){return []},removeAttribute(){}});return nodes.get(id);}
const old={...released,id:"OldRelease1",published:"2024-01-01T00:00:00Z",title:"Old"};
let live=[released], mixCatalogue=[], interval;
const doc={hidden:false,getElementById:n,querySelector(){return null},dispatchEvent(){},addEventListener(){}};
vm.runInNewContext(heroCode,{document:doc,fetch:async path=>({ok:true,json:async()=>path==="/api/latest"?{policy:"songs-albums-mixes-no-shorts",releases:live.filter(item=>item.contentType==="full-release"),items:live,latest:live[0]}:path==="/releases.json"?{releases:[old]}:path==="/mixes.json"?{source:"youtube-mix-archives-and-channel-uploads",contentPolicy:{shortsAllowed:false},mixes:mixCatalogue}:{latest:old}}),Image:class{naturalWidth=400;decode(){return Promise.resolve();}},CustomEvent:class{},setInterval:f=>{interval=f;}});
await new Promise(r=>setImmediate(r));
assert.equal(n("home-feature").dataset.videoId,released.id);
assert.equal(n("hero-title").textContent,released.title);
live=[old];await interval();assert.equal(n("home-feature").dataset.videoId,released.id,"A lagging endpoint must not roll back the hero");
const mix={id:"MixExample1",contentType:"long-mix",title:"Full Mix",rawTitle:"Full Mix | NextGen Sessions",published:"2025-01-02T00:00:00Z",durationSeconds:1800};
live=[{...mix,id:"FutureMix01",published:"2099-01-01T00:00:00Z"},{...mix,id:"ShortMix001",durationSeconds:120},{...mix,id:"PromoMix001",rawTitle:"Full Mix promo"},mix,released];
await interval();
assert.equal(n("home-feature").dataset.videoId,mix.id,"A newer verified mix from the live API must win");
assert.equal(n("home-feature").dataset.kind,"Full mix");
assert.equal(n("home-feature-play").href,"https://www.youtube.com/watch?v="+mix.id);
assert.equal(n("home-feature-artist").href,"/mixes/");
const cataloguedMix={...mix,id:"CatalogMix1",published:"2025-01-03T00:00:00Z"};
mixCatalogue=[cataloguedMix];live=[released];
await interval();
assert.equal(n("home-feature").dataset.videoId,cataloguedMix.id,"A newer verified static mix must win even if live API lags");
const newestSingle={...released,id:"LatestSong1",published:"2025-01-04T00:00:00Z"};
live=[newestSingle];
await interval();
assert.equal(n("home-feature").dataset.videoId,newestSingle.id,"A newer single must replace the mix");
assert.equal(n("home-feature").dataset.kind,"Official release");
console.log("Release monitor and live homepage safety tests passed.");
