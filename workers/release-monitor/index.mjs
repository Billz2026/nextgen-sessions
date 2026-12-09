// Independent YouTube release monitor. Secrets live in Cloudflare, never Git.
const CHANNEL = "UCJdBLa1mf6yxk7xaOzSpBjg";
const TOPIC = "https://www.youtube.com/xml/feeds/videos.xml?channel_id=" + CHANNEL;
const HUB = "https://pubsubhubbub.appspot.com/subscribe";
const REPO = "Billz2026/nextgen-sessions";
const ID = /^[A-Za-z0-9_-]{11}$/;
const BLOCK = /\b(?:shorts?|teaser|trailer|promo|preview|incoming|announcement|announcing|new\s+drop|coming soon|out tomorrow|out tonight|out now)\b|#shorts/i;
const MIX = /\b(?:mash\s*up|mashup|riddim|mix|qawwali\s+nights?|desi\s+junction)\b/i;
const SEP = /^(.*?)\s+[-–—]\s+(.+)$/;
const WORKFLOWS = {"full-release":"update-catalogue.yml",album:"update-albums.yml","long-mix":"update-mixes.yml"};

export function verifyVideo(video, now = Date.now()) {
  const s = video?.snippet || {};
  const rawTitle = String(s.title || "");
  const pub = Date.parse(s.publishedAt);
  if (!ID.test(video?.id || "") || s.channelId !== CHANNEL ||
      video?.status?.privacyStatus !== "public" || (video.status.uploadStatus && video.status.uploadStatus !== "processed") ||
      video.status.embeddable === false || ["live","upcoming"].includes(s.liveBroadcastContent) ||
      !Number.isFinite(pub) || pub > now || BLOCK.test(rawTitle) || !/NextGen Sessions/i.test(rawTitle)) return null;
  const parts = rawTitle.split("|").map(x => x.trim()).filter(Boolean);
  const album = /\balbum\b/i.test(rawTitle);
  const mix = MIX.test((parts[0] || "").replace(/\([^)]*\)/g, " "));
  if (!(parts.length >= 3 || album || MIX.test(rawTitle) || (parts.length >= 2 && SEP.test(parts[0])))) return null;
  const type = album ? "album" : mix ? "long-mix" : "full-release";
  const match = String(video?.contentDetails?.duration || "").match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  const duration = match ? Number(match[1] || 0)*3600 + Number(match[2] || 0)*60 + Number(match[3] || 0) : 0;
  if (duration < (type === "long-mix" ? 600 : 181)) return null;
  const parsed = parts.map(p => p.match(SEP)).find(Boolean);
  const title = (parsed?.[2] || parts[0] || rawTitle).replace(/\s+(?:usa? drill|uk drill|drill|uk rap|grime|dancehall|reggae|hip-?hop|r&b|rnb|soul|afro swing)\s+20\d{2}$/i,"").trim();
  const artist = parsed?.[1]?.trim() || "NextGen Sessions";
  if (!title || !artist) return null;
  return {id:video.id,contentType:type,artist,title,rawTitle,published:s.publishedAt,durationSeconds:duration,
    url:type==="album"?"/mixes/full-albums/":type==="long-mix"?"/mixes/":"/releases/",discoverySource:"verified-youtube-release-monitor"};
}
async function json(url, options = {}) {
  const r = await fetch(url, {...options, signal:AbortSignal.timeout(12000)});
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
async function api(env, resource, params) {
  if (!env.YOUTUBE_API_KEY) throw new Error("Missing YouTube API key");
  const url = new URL("https://www.googleapis.com/youtube/v3/" + resource);
  for (const [k,v] of Object.entries({...params,key:env.YOUTUBE_API_KEY})) url.searchParams.set(k,v);
  return json(url);
}
async function discover(env) {
  const uploads = await api(env,"playlistItems",{part:"contentDetails",playlistId:"UU"+CHANNEL.slice(2),maxResults:"50"});
  const ids = [...new Set((uploads.items || []).map(x=>x.contentDetails?.videoId).filter(x=>ID.test(x||"")))];
  if (!ids.length) throw new Error("No uploads returned");
  const data = await api(env,"videos",{part:"snippet,status,contentDetails",id:ids.join(",")});
  return (data.items || []).map(x=>verifyVideo(x)).filter(Boolean).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published));
}
async function dispatch(env, workflow) {
  const r = await fetch("https://api.github.com/repos/"+REPO+"/actions/workflows/"+workflow+"/dispatches",{
    method:"POST",headers:{Authorization:"Bearer "+env.GITHUB_ACTIONS_TOKEN,Accept:"application/vnd.github+json","User-Agent":"NextGenReleaseMonitor","Content-Type":"application/json"},
    body:JSON.stringify({ref:"main"}),signal:AbortSignal.timeout(12000)
  });
  if (!r.ok) throw new Error("GitHub dispatch HTTP "+r.status);
}
async function signed(request, body, secret) {
  if (!secret) return false;
  const signature = request.headers.get("X-Hub-Signature") || "";
  const match = signature.match(/^sha1=([a-f0-9]{40})$/i);
  if (!match) return false;
  const bytes = Uint8Array.from(match[1].match(/../g),x=>parseInt(x,16));
  const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-1"},false,["verify"]);
  return crypto.subtle.verify("HMAC",key,bytes,body);
}
export class ReleaseState {
  constructor(ctx, env) { this.ctx=ctx; this.env=env; this.inflight=null; }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/latest") return Response.json(await this.ctx.storage.get("snapshot") || {items:[]},{headers:{"Cache-Control":"no-store"}});
    if (path !== "/refresh" || request.method !== "POST") return new Response("Not found",{status:404});
    if (!this.inflight) this.inflight = this.refresh().finally(()=>{this.inflight=null;});
    try { await this.inflight; return new Response(null,{status:204}); }
    catch (e) { console.warn("Release monitor refresh failed"); return new Response("Refresh failed",{status:503}); }
  }
  async refresh() {
    const env=this.env, now=Date.now(), storage=this.ctx.storage;
    const renewal = await storage.get("renewAfter") || 0;
    if (now >= renewal && env.WEBSUB_SECRET && env.CALLBACK_URL) {
      try {
        const response = await fetch(HUB,{method:"POST",body:new URLSearchParams({"hub.callback":env.CALLBACK_URL,"hub.topic":TOPIC,"hub.mode":"subscribe","hub.verify":"async","hub.secret":env.WEBSUB_SECRET,"hub.lease_seconds":"432000"}),signal:AbortSignal.timeout(12000)});
        if (response.ok) await storage.put("renewAfter",now+24*3600*1000);
      } catch (_) { console.warn("YouTube subscription renewal failed"); }
    }
    // Rate-limit webhook bursts; the independent one-minute cron is the safety net.
    if (now-(await storage.get("lastAttempt")||0)<20000) return;
    await storage.put("lastAttempt",now);
    const items=await discover(env);
    if (!items.length) throw new Error("No verified releases");
    const snapshot={source:"verified-youtube-release-monitor",generatedAt:new Date().toISOString(),items:items.slice(0,12),latest:items[0],latestSingle:items.find(x=>x.contentType==="full-release")||null};
    // Only advance from verified metadata, never from unauthenticated webhooks.
    await storage.put("snapshot",snapshot);
    const latest=snapshot.latest;
    const [feed, catalogue]=await Promise.all([
      json("https://nextgensessions.com/latest-feed.json?monitor="+now).catch(()=>null),
      json("https://nextgensessions.com/"+({"full-release":"releases.json",album:"albums.json","long-mix":"mixes.json"}[latest.contentType])+"?monitor="+now).catch(()=>null)
    ]);
    const collection=catalogue?.[{"full-release":"releases",album:"albums","long-mix":"mixes"}[latest.contentType]];
    // A network outage is not evidence of stale deployment.
    if (!feed || !Array.isArray(collection)) return;
    const feedStale=feed.latest?.id!==latest.id;
    const catalogueStale=!collection.some(x=>x.id===latest.id);
    if (!feedStale&&!catalogueStale) return;
    // If both files are already current in GitHub, the issue is deployment, not discovery.
    let repoReady=false;
    if (env.CLOUDFLARE_DEPLOY_HOOK) {
      const base="https://raw.githubusercontent.com/"+REPO+"/main/";
      const name={"full-release":"releases.json",album:"albums.json","long-mix":"mixes.json"}[latest.contentType];
      const [repoFeed,repoCat]=await Promise.all([json(base+"latest-feed.json?monitor="+now).catch(()=>null),json(base+name+"?monitor="+now).catch(()=>null)]);
      repoReady=repoFeed?.latest?.id===latest.id&&Array.isArray(repoCat?.[name.split(".")[0]])&&repoCat[name.split(".")[0]].some(x=>x.id===latest.id);
    }
    const attemptKey="recovery:"+latest.id;
    const last=await storage.get(attemptKey)||0;
    if (now-last<10*60*1000) return;
    // Record before invoking external systems to avoid duplicate recovery loops.
    await storage.put(attemptKey,now);
    if (repoReady) {
      const response=await fetch(env.CLOUDFLARE_DEPLOY_HOOK,{method:"POST",signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error("Cloudflare deploy hook failed");
    } else if (env.GITHUB_ACTIONS_TOKEN) {
      if (feedStale) await dispatch(env,"update-latest-feed.yml");
      if (catalogueStale) await dispatch(env,WORKFLOWS[latest.contentType]);
    }
  }
}
function state(env) { return env.RELEASE_STATE.get(env.RELEASE_STATE.idFromName(CHANNEL)); }
export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (url.pathname==="/latest" && request.method==="GET") return state(env).fetch("https://state.internal/latest");
    if (url.pathname!=="/youtube-webhook") return new Response("Not found",{status:404});
    if (request.method==="GET") {
      const p=url.searchParams;
      const challenge=p.get("hub.challenge");
      if (p.get("hub.mode")!=="subscribe" || p.get("hub.topic")!==TOPIC || !challenge || challenge.length>1000) return new Response("Invalid challenge",{status:400});
      return new Response(challenge,{headers:{"Content-Type":"text/plain"}});
    }
    if (request.method!=="POST") return new Response("Method not allowed",{status:405});
    if (Number(request.headers.get("content-length")||0)>262144) return new Response("Too large",{status:413});
    const body=await request.arrayBuffer();
    if (body.byteLength>262144) return new Response("Too large",{status:413});
    if (!await signed(request,body,env.WEBSUB_SECRET)) return new Response("Unauthorized",{status:401});
    // Push is a hint only; the official API is always the publication authority.
    ctx.waitUntil(state(env).fetch("https://state.internal/refresh",{method:"POST"}));
    return new Response(null,{status:204});
  },
  scheduled(_event,env,ctx) { ctx.waitUntil(state(env).fetch("https://state.internal/refresh",{method:"POST"})); }
};
