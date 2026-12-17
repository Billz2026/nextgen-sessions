import test from "node:test";
import assert from "node:assert/strict";
import {openConfig,onRequest,digest,declarations} from "../functions/api/producer-submissions.js";
import {onRequest as admin} from "../functions/api/producer-admin.js";
const origin="https://nextgensessions.com";
const terms="TEST FIXTURE ONLY: Fictional Operator. "+ "This is a synthetic agreement for tests and does not grant any actual rights. ".repeat(4);
const privacy="TEST FIXTURE ONLY: "+ "Synthetic privacy notice. ".repeat(6);
const contents=new Map();
const bucket={
  async put(key,value,opts){if(opts?.onlyIf && contents.has(key))return null;contents.set(key,value);return {key};},
  async delete(key){contents.delete(key);},
  async get(key){const v=contents.get(key);return v===undefined?null:{json:async()=>JSON.parse(v),body:v};},
  async list({prefix}){return {objects:[...contents.keys()].filter(x=>x.startsWith(prefix)).map(key=>({key})),truncated:false};}
};
const env={PRODUCER_OPEN:"true",PRODUCER_LEGAL_REVIEWED:"true",PRODUCER_BUCKET:bucket,PRODUCER_ADMIN_KEY:"test-key-".repeat(5),
  PRODUCER_OPERATOR_NAME:"Fictional Operator",PRODUCER_TERMS_VERSION:"test-1",PRODUCER_TERMS_TEXT:terms,
  PRODUCER_TERMS_SHA256:await digest(terms),PRODUCER_PRIVACY_TEXT:privacy,PRODUCER_PRIVACY_SHA256:await digest(privacy),
  PRODUCER_TURNSTILE_SITE_KEY:"test-site",PRODUCER_TURNSTILE_SECRET:"test-secret"};
const publicReq=(method="GET",body,headers={})=>new Request(origin+"/api/producer-submissions",{method,body,headers});
const privateReq=(query="",opts={})=>new Request(origin+"/api/producer-admin"+query,{...opts,headers:{Authorization:"Bearer "+env.PRODUCER_ADMIN_KEY,...opts.headers}});
const makeForm=()=>{
  const f=new FormData();for(const [k,v] of Object.entries({legalName:"Test Person",producerName:"Test Producer",title:"Test track",tiktok:"@test.producer",signature:"Test Person",captcha:"synthetic-token",termsHash:env.PRODUCER_TERMS_SHA256,privacyHash:env.PRODUCER_PRIVACY_SHA256,version:env.PRODUCER_TERMS_VERSION}))f.set(k,v);
  for(const k of declarations)f.set(k,"yes");
  const a=new Uint8Array(60);a.set(new TextEncoder().encode("RIFF"));a.set(new TextEncoder().encode("WAVE"),8);
  f.set("beat",new File([a],"test.wav",{type:"audio/wav"}));return f;
};
test("fail-closed gate, exact consent evidence, private review",async()=>{
  const originalNow=Date.now,originalFetch=globalThis.fetch;
  try{
    assert.equal(await openConfig(env,Date.parse("2026-12-31T23:59:59Z")),null);
    Date.now=()=>Date.parse("2027-01-15T10:00:00Z");
    assert.equal(await openConfig({...env,PRODUCER_OPEN:"false"}),null);
    assert.equal(await openConfig({...env,PRODUCER_TERMS_SHA256:"wrong"}),null);
    assert.equal((await onRequest({request:publicReq("POST","garbage"),env:{}})).status,423);
    assert.deepEqual(await (await onRequest({request:publicReq(),env:{}})).json(),{open:false});
    assert.equal((await (await onRequest({request:publicReq(),env})).json()).open,true);
    const post=(f,extra=env,orig=origin)=>onRequest({request:publicReq("POST",f,{Origin:orig}),env:extra});
    const missing=makeForm();missing.delete("samples");assert.equal((await post(missing)).status,400);
    const changed=makeForm();changed.set("termsHash","bad");assert.equal((await post(changed)).status,409);
    const wrong=makeForm();wrong.set("signature","other person");assert.equal((await post(wrong)).status,400);
    assert.equal((await post(makeForm(),env,"https://evil.example")).status,403);
    const bad=makeForm();bad.set("beat",new File(["not an audio file"],"test.wav",{type:"audio/wav"}));
    assert.equal((await post(bad)).status,400);
    globalThis.fetch=async()=>Response.json({success:false});assert.equal((await post(makeForm())).status,403);
    assert.equal(contents.size,0);
    globalThis.fetch=async()=>Response.json({success:true,hostname:"nextgensessions.com",action:"producer_submit"});
    const accepted=await post(makeForm());assert.equal(accepted.status,201);
    const {receipt}=await accepted.json();assert.equal(receipt.terms.text,terms);assert.equal(receipt.terms.sha256,await digest(terms));
    assert.equal(receipt.declarations.oneSong,true);assert.equal(receipt.declarations.aiConsent,true);
    assert.equal(receipt.audio.sha256,await digest(contents.get("audio/"+receipt.id)));
    assert.equal(contents.size,2);
    assert.equal((await admin({request:new Request(origin+"/api/producer-admin"),env})).status,401);
    assert.equal((await admin({request:privateReq("?id="+receipt.id+"&action=audio"),env})).status,200);
    assert.equal((await (await admin({request:privateReq(),env})).json()).entries.length,1);
    const review=()=>admin({request:privateReq("?id="+receipt.id+"&action=review",{method:"POST",headers:{Origin:origin},body:JSON.stringify({status:"approved",song:"One song",rightsVerified:true})}),env});
    assert.equal((await review()).status,200);assert.equal((await review()).status,409);
    assert.equal(JSON.parse(contents.get("records/"+receipt.id+".json")).status,"pending-review");
  }finally{Date.now=originalNow;globalThis.fetch=originalFetch;}
});
