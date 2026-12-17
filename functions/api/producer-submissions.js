// Public intake is fail-closed. No user content is read until the launch gate passes.
const ORIGIN = "https://nextgensessions.com";
const JANUARY = Date.parse("2027-01-01T00:00:00Z");
const MAX_AUDIO = 20 * 1024 * 1024;
const MAX_BODY = MAX_AUDIO + 128 * 1024;
export const declarations = [
  "adult", "rights", "samples", "oneSong", "aiConsent", "termsAccepted", "privacyRead"
];
export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff"}
});
export const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest(
  "SHA-256", typeof value === "string" ? new TextEncoder().encode(value) : value
)), x => x.toString(16).padStart(2, "0")).join("");
const sameOrigin = request => new URL(request.url).origin === ORIGIN && request.headers.get("Origin") === ORIGIN;
const present = (value, n = 1) => typeof value === "string" && value.trim().length >= n;
export async function openConfig(env, now = Date.now()) {
  if (now < JANUARY || env.PRODUCER_OPEN !== "true" || env.PRODUCER_LEGAL_REVIEWED !== "true" ||
      !env.PRODUCER_BUCKET || !present(env.PRODUCER_ADMIN_KEY, 32) ||
      !present(env.PRODUCER_OPERATOR_NAME) || !present(env.PRODUCER_TERMS_VERSION) ||
      !present(env.PRODUCER_TERMS_TEXT, 200) || !present(env.PRODUCER_PRIVACY_TEXT, 100) ||
      !present(env.PRODUCER_TURNSTILE_SITE_KEY) || !present(env.PRODUCER_TURNSTILE_SECRET)) return null;
  if (!env.PRODUCER_TERMS_TEXT.includes(env.PRODUCER_OPERATOR_NAME)) return null;
  const termsHash = await digest(env.PRODUCER_TERMS_TEXT);
  const privacyHash = await digest(env.PRODUCER_PRIVACY_TEXT);
  if (termsHash !== env.PRODUCER_TERMS_SHA256 || privacyHash !== env.PRODUCER_PRIVACY_SHA256) return null;
  return {open:true, terms:env.PRODUCER_TERMS_TEXT, version:env.PRODUCER_TERMS_VERSION,
    termsHash, privacy:env.PRODUCER_PRIVACY_TEXT, privacyHash,
    operator:env.PRODUCER_OPERATOR_NAME, siteKey:env.PRODUCER_TURNSTILE_SITE_KEY, maxAudio:MAX_AUDIO};
}
async function boundedForm(request) {
  const type = request.headers.get("Content-Type") || "";
  if (!type.startsWith("multipart/form-data;")) throw new Error("multipart");
  const length = Number(request.headers.get("Content-Length"));
  if (length > MAX_BODY) throw new Error("size");
  if (!request.body) throw new Error("body");
  const reader = request.body.getReader();
  const parts = []; let total = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY) { await reader.cancel(); throw new Error("size"); }
      parts.push(value);
    }
    return await new Response(new Blob(parts), {headers:{"Content-Type":type}}).formData();
  } finally {reader.releaseLock();}
}
function field(form, name, max) {
  const values = form.getAll(name);
  const value = values[0];
  if (values.length !== 1 || typeof value !== "string" || !value.trim() || value.length > max ||
      /[\u0000-\u001f\u007f]/.test(value)) throw new Error("field");
  return value.trim();
}
function audioType(bytes, file) {
  const str = (s,e) => String.fromCharCode(...bytes.slice(s,e));
  if (bytes.length >= 44 && str(0,4) === "RIFF" && str(8,12) === "WAVE" &&
      ["audio/wav","audio/x-wav","audio/wave","application/octet-stream",""].includes(file.type)) return "wav";
  if (bytes.length >= 10 && (str(0,3) === "ID3" || (bytes[0] === 255 && (bytes[1] & 224) === 224)) &&
      ["audio/mpeg","audio/mp3","application/octet-stream",""].includes(file.type)) return "mp3";
  return null;
}
async function verifyCaptcha(token, env) {
  const body = new URLSearchParams({secret:env.PRODUCER_TURNSTILE_SECRET,response:token});
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {method:"POST",body});
    const check = await r.json();
    return r.ok && check.success === true && check.hostname === "nextgensessions.com" && check.action === "producer_submit";
  } catch {return false;}
}
export async function onRequest({request,env}) {
  try {
    const config = await openConfig(env);
    if (request.method === "GET") return json(config || {open:false});
    if (request.method !== "POST") return json({error:"Method not allowed"},405);
    if (!config) return json({error:"Submissions are locked."},423);
    if (!sameOrigin(request)) return json({error:"Origin not permitted"},403);
    let form; try {form = await boundedForm(request);} catch (e) {
      return json({error:"Invalid upload or maximum size exceeded."}, e.message === "size" ? 413 : 400);
    }
    let legalName, producerName, title, tiktok, signature, token;
    try {
      legalName = field(form,"legalName",120); producerName = field(form,"producerName",100);
      title = field(form,"title",150); tiktok = field(form,"tiktok",80);
      signature = field(form,"signature",120); token = field(form,"captcha",2048);
    } catch {return json({error:"Complete all required details."},400);}
    if (!/^@[a-zA-Z0-9_.]{2,40}$/.test(tiktok)) return json({error:"Enter a valid TikTok @handle."},400);
    if (signature.normalize("NFKC") !== legalName.normalize("NFKC")) return json({error:"Signature must match your legal name."},400);
    if (declarations.some(key => form.getAll(key).length !== 1 || form.get(key) !== "yes"))
      return json({error:"Every declaration must be accepted before submission."},400);
    if (form.get("termsHash") !== config.termsHash || form.get("privacyHash") !== config.privacyHash ||
        form.get("version") !== config.version) return json({error:"Agreement updated. Reload and review it again."},409);
    const file = form.get("beat");
    if (form.getAll("beat").length !== 1 || !(file instanceof File) || !file.size || file.size > MAX_AUDIO)
      return json({error:"Attach one WAV or MP3 beat, up to 20 MB."},400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const format = audioType(bytes,file);
    if (!format) return json({error:"Unrecognised WAV or MP3 file."},400);
    if (!await verifyCaptcha(token,env)) return json({error:"Verification failed. Please retry."},403);
    const id = crypto.randomUUID();
    const receipt = {id, acceptedAt:new Date().toISOString(), producer:{legalName,producerName,tiktok},
      title, signature, operator:config.operator, declarations:Object.fromEntries(declarations.map(k=>[k,true])),
      terms:{version:config.version,sha256:config.termsHash,text:config.terms},
      privacy:{sha256:config.privacyHash,text:config.privacy},
      audio:{format,bytes:bytes.length,sha256:await digest(bytes)}, status:"pending-review"};
    const bucket = env.PRODUCER_BUCKET;
    const audioKey = "audio/"+id;
    try {
      await bucket.put(audioKey,bytes,{httpMetadata:{contentType:format==="wav"?"audio/wav":"audio/mpeg"}});
      await bucket.put("records/"+id+".json",JSON.stringify(receipt),{httpMetadata:{contentType:"application/json"}});
    } catch {
      try {await bucket.delete(audioKey);} catch {}
      return json({error:"We could not save your submission. Please try again later."},503);
    }
    return json({receipt},201);
  } catch {return json({error:"Service unavailable."},503);}
}
