/* Postal API: server-issued access token, USPS OAuth and Lob print/mail. */
const crypto=require("node:crypto");
const uspsBase="https://apis.usps.com";
const lobBase="https://api.lob.com/v1";
const bounded=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const env=k=>process.env[k]||"";
const enabled=()=>env("FLIPIT_POSTAL_LIVE")==="true"&&env("LOB_LIVE_API_KEY").startsWith("live_");
const testEnabled=()=>env("LOB_TEST_API_KEY").startsWith("test_");
const uspsEnabled=()=>!!(env("USPS_CLIENT_ID")&&env("USPS_CLIENT_SECRET"));
function fail(message,status=400){const e=Error(message);e.status=status;throw e}
async function ownerOk(token){
 if(!token||token.length>2000)return false;
 try{const r=await fetch("https://hsw365-chat.onrender.com/owner",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({a:"verify",token}),signal:AbortSignal.timeout(15000)});const d=await r.json().catch(()=>({}));return !!(r.ok&&d&&d.ok)}catch{return false}
}
async function auth(req,res,next){
 res.set("Cache-Control","no-store");
 // The owner's PIN sign-in (X-Owner-Token) is enough; a separate server token still works if set.
 if(await ownerOk(req.get("X-Owner-Token")))return next();
 const secret=env("FLIPIT_POSTAL_ACCESS_TOKEN");
 if(secret.length<32)return res.status(401).json({ok:false,error:"Owner sign-in required."});
 const candidate=req.get("Authorization")||"";
 const a=Buffer.from(candidate),b=Buffer.from("Bearer "+secret);
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({ok:false,error:"Owner sign-in required."});
 next()
}
function address(a){
 if(!a||typeof a!=="object")fail("Missing mailing address.");
 const out={};for(const [k,max] of Object.entries({name:100,address_line1:100,address_line2:100,address_city:60,address_state:2,address_zip:10}))out[k]=bounded(a[k],max);
 out.address_state=out.address_state.toUpperCase();
 if(!out.name||!out.address_line1||!out.address_city||!/^[A-Z]{2}$/.test(out.address_state)||!/^\d{5}(-\d{4})?$/.test(out.address_zip))fail("Provide complete US sender and recipient mailing addresses.");
 if(!out.address_line2)delete out.address_line2;
 return out
}
async function json(url,opts,provider){
 let r;
 try{r=await fetch(url,{...opts,signal:AbortSignal.timeout(25000)})}catch{fail(provider+" request failed or timed out; the outcome may be uncertain.",502)}
 const data=await r.json().catch(()=>null);
 if(!r.ok||!data)fail(provider+" request was not accepted (HTTP "+r.status+"). Check configuration, balance, address and provider dashboard.",502);
 return data
}
let cache={token:"",until:0};
async function uspsToken(){
 if(!uspsEnabled())fail("USPS developer credentials are not configured.",503);
 if(cache.until>Date.now())return cache.token;
 const r=await json(uspsBase+"/oauth2/v3/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({grant_type:"client_credentials",client_id:env("USPS_CLIENT_ID"),client_secret:env("USPS_CLIENT_SECRET")})},"USPS OAuth");
 if(!r.access_token)fail("USPS OAuth did not return a token.",502);
 cache={token:r.access_token,until:Date.now()+Math.max(0,Number(r.expires_in||0)-60)*1000};return cache.token
}
async function verify(a){
 const q=new URLSearchParams({streetAddress:a.address_line1,city:a.address_city,state:a.address_state,ZIPCode:a.address_zip.slice(0,5)});
 if(a.address_line2)q.set("secondaryAddress",a.address_line2);
 const result=await json(uspsBase+"/addresses/v3/address?"+q,{headers:{Authorization:"Bearer "+await uspsToken()}},"USPS address verification");
 const x=result.address;if(!x?.streetAddress||!x?.ZIPCode)fail("USPS did not return a standardized address.",422);
 return {address_line1:x.streetAddress,address_line2:x.secondaryAddress||"",address_city:x.city,address_state:x.state,address_zip:x.ZIPCode+(x.ZIPPlus4?"-"+x.ZIPPlus4:"")};
}
const esc=s=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function letterHtml(subject,body){
 return '<html><head><style>@page{size:letter;margin:0}body{margin:0;font:12pt Arial;color:#111}.page{padding:2.7in .65in .65in;white-space:pre-wrap;overflow-wrap:anywhere}h1{font-size:15pt;margin:0 0 15px}</style></head><body><div class="page"><h1>'+esc(subject)+'</h1>'+esc(body)+'</div></body></html>'
}
function lobKey(mode){if(mode==="test"&&testEnabled())return env("LOB_TEST_API_KEY");if(mode==="live"&&enabled())return env("LOB_LIVE_API_KEY");fail("Requested postal mode is not configured or enabled.",503)}
const lobHeaders=key=>({Authorization:"Basic "+Buffer.from(key+":").toString("base64"),"Content-Type":"application/json"});
function receipt(r,mode){return {ok:true,id:r.id,mode,status:r.tracking_events?.at(-1)?.type||r.status||"accepted",tracking_number:r.tracking_number||null}}
let attempts=[];
function register(app){
 const route=(path,fn)=>app.post("/api/postal/"+path,auth,async(req,res)=>{try{res.json(await fn(req.body||{}))}catch(e){res.status(e.status||500).json({ok:false,error:e.status?e.message:"Postal operation failed."})}});
 route("config",()=>({ok:true,usps:uspsEnabled(),test:testEnabled(),live:enabled()}));
 route("verify",async b=>({ok:true,address:await verify(address(b.address))}));
 route("send",async b=>{
  if(b.approved!==true)fail("Explicit review and approval are required.");
  const from=address(b.from),to=address(b.to),subject=bounded(b.subject,180),body=bounded(b.body,10000),service=b.service,mode=b.mode;
  if(!subject||!body||typeof b.body!=="string"||b.body.length>10000||!["first_class","certified","certified_return_receipt"].includes(service))fail("Invalid letter content or service.");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.requestId||""))fail("Valid idempotency request ID required.");
  const key=lobKey(mode);
  // Limit accidental submissions per running instance; provider billing controls remain necessary.
  const now=Date.now();attempts=attempts.filter(t=>t>now-60000);if(attempts.length>=5)fail("Postal submission limit reached. Wait one minute.",429);attempts.push(now);
  const payload={to,from,file:letterHtml(subject,body),color:false,mail_type:"usps_first_class",description:"FLIPIT reviewed letter"};
  if(service!=="first_class")payload.extra_service=service;
  const r=await json(lobBase+"/letters",{method:"POST",headers:{...lobHeaders(key),"Idempotency-Key":b.requestId},body:JSON.stringify(payload)},"Lob");
  if(!r.id)fail("Provider returned no receipt ID; check the provider dashboard before retrying.",502);
  return receipt(r,mode)
 });
 route("status",async b=>{
  if(!/^ltr_[a-zA-Z0-9]+$/.test(b.id||""))fail("Invalid letter ID.");
  const key=lobKey(b.mode);
  return receipt(await json(lobBase+"/letters/"+b.id,{headers:lobHeaders(key)},"Lob"),b.mode)
 });
}
module.exports={register,address,letterHtml,receipt};