// Private review API. Never exposes a public audio URL, nor replaces the acceptance record.
import {json, digest} from "./producer-submissions.js";
const ORIGIN = "https://nextgensessions.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
async function authorized(request, env) {
  if (typeof env.PRODUCER_ADMIN_KEY !== "string" || env.PRODUCER_ADMIN_KEY.length < 32) return false;
  const value = request.headers.get("Authorization") || "";
  if (!value.startsWith("Bearer ") || value.length > 1024) return false;
  const [a,b] = await Promise.all([digest(value.slice(7)),digest(env.PRODUCER_ADMIN_KEY)]);
  let diff = 0; for (let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i);
  return diff === 0;
}
async function read(bucket,key) {const o = await bucket.get(key); return o ? await o.json() : null;}
export async function onRequest({request,env}) {
  try {
    if (!await authorized(request,env)) return json({error:"Unauthorized"},401);
    const url = new URL(request.url);
    if (url.origin !== ORIGIN || !env.PRODUCER_BUCKET) return json({error:"Unavailable"},503);
    const bucket = env.PRODUCER_BUCKET, id = url.searchParams.get("id"), action = url.searchParams.get("action");
    if (request.method === "GET" && !id) {
      const list = await bucket.list({prefix:"records/",limit:50,cursor:url.searchParams.get("cursor") || undefined});
      const entries = await Promise.all(list.objects.map(async obj=>{
        const r=await read(bucket,obj.key);
        return r ? {id:r.id,title:r.title,producerName:r.producer.producerName,acceptedAt:r.acceptedAt,
          review:await read(bucket,"reviews/"+r.id+".json")} : null;
      }));
      return json({entries:entries.filter(Boolean),cursor:list.truncated?list.cursor:null});
    }
    if (!UUID.test(id || "")) return json({error:"Invalid reference"},400);
    const record=await read(bucket,"records/"+id+".json");
    if (!record) return json({error:"Not found"},404);
    const reviewKey="reviews/"+id+".json";
    if (request.method === "GET" && action === "audio") {
      const file=await bucket.get("audio/"+id);
      if (!file) return json({error:"Audio missing"},404);
      return new Response(file.body,{headers:{"Content-Type":"application/octet-stream","Cache-Control":"no-store",
        "Content-Disposition":'attachment; filename="'+id+'.'+record.audio.format+'"',"X-Content-Type-Options":"nosniff"}});
    }
    if (request.method === "GET") return json({record,review:await read(bucket,reviewKey)});
    if (request.method === "POST" && request.headers.get("Origin") === ORIGIN && action === "review") {
      // Tiny form; no client-supplied HTML; final approval is immutable.
      if (Number(request.headers.get("Content-Length")) > 4096) return json({error:"Too large"},413);
      const reader=request.body?.getReader(); if(!reader) return json({error:"Missing body"},400);
      const decoder=new TextDecoder();let body="",size=0;
      try {for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;
        if(size>4096){await reader.cancel();return json({error:"Too large"},413);}
        body+=decoder.decode(part.value,{stream:true});}body+=decoder.decode();}finally{reader.releaseLock();}
      let value;try{value=JSON.parse(body);}catch{return json({error:"Invalid review"},400);}
      if(!value || typeof value!=="object") return json({error:"Invalid review"},400);
      if (!["approved","rejected"].includes(value.status)) return json({error:"Choose a disposition"},400);
      if (value.status==="approved" && (typeof value.song !== "string" || !value.song.trim() ||
          value.song.length>150 || value.rightsVerified !== true)) return json({error:"Specify the single song and confirm rights verification"},400);
      const review={status:value.status,song:value.status==="approved"?value.song.trim():null,
        rightsVerified:value.status==="approved",reviewedAt:new Date().toISOString()};
      const result=await bucket.put(reviewKey,JSON.stringify(review),{onlyIf:{etagDoesNotMatch:"*"}});
      if (!result) return json({error:"Already decided. A second song requires fresh permission."},409);
      return json({review});
    }
    return json({error:"Method or origin not permitted"},405);
  } catch {return json({error:"Service unavailable"},503);}
}
