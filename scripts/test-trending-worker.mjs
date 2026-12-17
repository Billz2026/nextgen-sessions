import assert from "node:assert/strict";
import worker from "../.worker/index.js";
const releases=[
 {id:"aaaaaaaaaaa",contentType:"full-release",artist:"A",title:"One",published:"2025-01-01",url:"/releases/a-one/"},
 {id:"bbbbbbbbbbb",contentType:"full-release",artist:"B",title:"Two",published:"2025-01-01",url:"/releases/b-two/"},
 {id:"ccccccccccc",contentType:"full-release",artist:"C",title:"Future",published:"2999-01-01",url:"/releases/c-future/"},
 {id:"ddddddddddd",contentType:"long-mix",artist:"D",title:"Mix",published:"2025-01-01",url:"/releases/d-mix/"}
];
const makeRow=(label,total,event="release_play")=>({label,total,event});
let rows=[], recent=[], calls=0;
globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
globalThis.fetch=async (url,options)=>{
 assert.match(String(url),/analytics_engine\/sql$/);
 calls++;
 return Response.json({data:String(options.body).includes("INTERVAL '1' DAY")?recent:rows});
};
const env={CF_ACCOUNT_ID:"a".repeat(32),CF_ANALYTICS_READ_TOKEN:"x".repeat(24),ASSETS:{fetch:async request=>{
 assert.equal(new URL(request.url).pathname,"/releases.json");
 return Response.json({source:"curated-youtube-playlists",releases});
}}};
const request=async (override={})=>{
 const res=await worker.fetch(new Request("https://nextgensessions.com/api/trending"),{...env,...override},{waitUntil(){}});
 assert.equal(res.status,200);
 return res.json();
};
rows=[makeRow("aaaaaaaaaaa",5),makeRow("b-two",3),makeRow("ccccccccccc",999),makeRow("ddddddddddd",999),makeRow("unknown", 999)];
recent=[makeRow("b-two",4)];
let payload=await request();
assert.equal(payload.active,true);
assert.deepEqual(payload.releases.map(x=>[x.rank,x.url]),[[1,"/releases/b-two/"],[2,"/releases/a-one/"]]);
assert(!("score" in payload.releases[0]));
assert.equal(calls,2);
rows=[makeRow("aaaaaaaaaaa",1)];recent=[];
payload=await request();assert.equal(payload.active,false);assert.deepEqual(payload.releases,[]);
const log=console.error;console.error=()=>{};
try{payload=await request({CF_ANALYTICS_READ_TOKEN:""});assert.equal(payload.active,false);}finally{console.error=log;}
console.log("Trending Worker integration, recency boost, public release filter, low-signal and missing-credentials checks passed.");

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source=readFileSync(new URL("../site.js",import.meta.url),"utf8");
const shelf=source.slice(source.indexOf("  function renderHomeShelf("),source.indexOf("\n  function updateLatest("));
function element(){return {hidden:true,textContent:"",innerHTML:"",attrs:{},setAttribute(k,v){this.attrs[k]=v},toggleAttribute(k,v){this.attrs[k]=v}};}
const valid=releases.slice(0,2);
async function shelfTest(feed){
 const grid=element(),heading=element(),personal=element(),trending=element();
 const sandbox={releaseGrid:grid,document:{getElementById:id=>({"releases-title":heading,homeDiscoveryToggle:personal,homeTrendingToggle:trending})[id]},localStorage:{getItem:()=>null,setItem:()=>{}},homeRecommendations:()=>[],dedicatedReleasePath:url=>url,safeVideoId:()=>true,releaseCard:x=>x.id,fetchJson:async()=>feed};
 runInNewContext(shelf+";renderHomeShelf(releases,releases);",{...sandbox,releases:valid});
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(heading.textContent,"Latest releases");
 if(!feed.active){assert.equal(trending.hidden,true);return;}
 assert.equal(trending.hidden,false);
 trending.onclick();
 assert.equal(heading.textContent,"Trending this week");
 assert.equal(grid.innerHTML,"bbbbbbbbbbbaaaaaaaaaaa");
 assert.equal(grid.attrs["data-trending-feed"],true);
 trending.onclick();assert.equal(heading.textContent,"Latest releases");
 assert.equal(grid.attrs["data-trending-feed"],false);
}
await shelfTest({active:false,releases:[]});
await shelfTest({active:true,releases:[{rank:2,url:"/releases/a-one/"},{rank:1,url:"/releases/b-two/"},{rank:3,url:"/releases/unknown/"}]});
console.log("Trending homepage switch and inactive fallback checks passed.");
