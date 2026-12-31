/* FLIPIT acquisition and postal workspace. No automatic offers or mail. */
(function(){
const $=id=>document.getElementById(id);
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
const wk=()=>get("flipit_workspace_v2",{deals:[],docs:[],buyers:[],settings:{}});
const key="flipit_acquisition_v1";
let model=get(key,{profile:{},watches:[],mail:[]});
const save=()=>localStorage.setItem(key,JSON.stringify(model));
const val=id=>$(id).value.trim();
const n=id=>Number(val(id))||0;
const cash=x=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(x);
const stamp=()=>new Date().toLocaleDateString();
const msg=s=>$("faStatus").textContent=s;
function fields(prefix,title){return '<h3>'+title+'</h3><div class="formgrid">'+[["Name","name"],["Street","address_line1"],["Suite / unit","address_line2"],["City","address_city"],["State (2 letters)","address_state"],["ZIP","address_zip"]].map(([label,id])=>'<div><label for="'+prefix+id+'">'+label+'</label><input id="'+prefix+id+'" '+(id==="address_state"?'maxlength="2"':'')+' autocomplete="off"></div>').join("")+'</div>'}
function addr(prefix){const o={};for(const k of ["name","address_line1","address_line2","address_city","address_state","address_zip"])o[k]=val(prefix+k);return o}
function valid(a){return !!(a.name&&a.address_line1&&a.address_city&&/^[A-Z]{2}$/i.test(a.address_state)&&/^\d{5}(-\d{4})?$/.test(a.address_zip))}
function apply(prefix,obj){for(const k of Object.keys(addr(prefix)))$(prefix+k).value=obj[k]||""}
function sourceList(){
 const options=[];
 for(const d of wk().deals||[])options.push({address:d.address,price:d.lead?0:(d.analysis?.price||d.price),arv:d.analysis?.arv,rep:d.analysis?.rep,cost:d.analysis?.cost,rent:d.analysis?.rent,opex:d.analysis?.opex,url:d.url,kind:d.lead?"Public record lead":d.autopilot?"Auction listing":"Saved deal",name:d.lead?.defendant,phone:d.lead?.attorneyPhone});
 for(const d of get("flipit_autopilot_v2",{}).deals||[])options.push({address:d.address,price:d.openingBid,arv:d.estimatedValue,url:d.sourceUrl,kind:"Auction listing"});
 for(const d of get("flipit_leads_v2",{}).leads||[])options.push({address:d.address,url:d.sourceUrl,kind:"Sheriff case — debt is not purchase price",name:d.defendant});
 return options;
}
let sources=[];
function refresh(){sources=sourceList();const select=$("faSource");select.replaceChildren(new Option("Enter manually",""));sources.forEach((d,i)=>select.add(new Option(d.kind+" · "+d.address,String(i))));const docs=$("faDoc");docs.replaceChildren(new Option("Compose manually",""));(wk().docs||[]).forEach((d,i)=>docs.add(new Option(d.type+" · "+new Date(d.date).toLocaleDateString(),String(i))));}
function numbers(){
 const price=n("faPrice"),arv=n("faArv"),assessed=n("faAssessed"),rep=n("faRepair"),cost=n("faCosts"),debt=n("faDebt"),rent=n("faRent"),op=n("faOpex"),payment=n("faPayment");
 $("faSpread").textContent=assessed?cash(assessed-price):"Not entered";
 $("faFlip").textContent=arv?cash(arv-price-rep-cost-debt):"Not entered";
 $("faCash").textContent=cash(rent-op-payment);
 $("faMax").textContent=arv?cash(Math.max(0,arv-rep-cost-debt-n("faProfit"))):"Not entered";
}
function generate(){
 if(!val("faProperty")||n("faPrice")<=0||!val("faFromname"))return msg("Enter a property, proposed price and investor name first.");
 const person=val("faToname")||"Property owner / representative";
 $("faSubject").value="Inquiry and non-binding purchase proposal — "+val("faProperty");
 $("faBody").value="Dear "+person+",\n\nI am interested in discussing the possible purchase of "+val("faProperty")+". My preliminary proposed price is "+cash(n("faPrice"))+", subject to verification of ownership, title, condition, financing and agreement on terms.\n\nThis is an inquiry, not a binding contract or a promise to purchase. There is no obligation to respond or accept. If you are interested, please contact me to discuss the property and next steps. You are welcome to seek independent professional advice.\n\nSincerely,\n"+val("faFromname")+"\n"+val("faEmail")+"\n"+val("faPhone");
 $("faApprove").checked=false;msg("Draft ready. Verify recipient, price and terms before sending.");
}
function watchList(){
 const box=$("faWatches");box.replaceChildren();
 if(!model.watches.length){box.textContent="No saved property checks.";return}
 model.watches.forEach((w,i)=>{const row=document.createElement("div");row.className="row";const div=document.createElement("div");div.textContent=w.property+" · "+(new Date(w.due)<=new Date()?"Review due":"Next review "+new Date(w.due).toLocaleDateString());const buttons=document.createElement("div");buttons.className="actions";const a=document.createElement("button");a.className="btn small ghost";a.textContent="Open source";a.onclick=()=>{try{const u=new URL(w.url);if(["http:","https:"].includes(u.protocol))window.open(u.href,"_blank","noopener")}catch{msg("No valid source link saved.")}};const b=document.createElement("button");b.className="btn small ghost";b.textContent="Reviewed";b.onclick=()=>{w.due=Date.now()+30*86400000;save();watchList()};const c=document.createElement("button");c.className="btn small ghost";c.textContent="Remove";c.onclick=()=>{model.watches.splice(i,1);save();watchList()};buttons.append(a,b,c);row.append(div,buttons);box.append(row)});
}
function history(){
 const box=$("faHistory");box.replaceChildren();if(!model.mail.length){box.textContent="No postal submissions yet.";return}
 model.mail.forEach(m=>{const row=document.createElement("div");row.className="row";const t=document.createElement("span");t.textContent=m.date+" · "+m.mode+" · "+m.id+" · "+m.status;const b=document.createElement("button");b.className="btn small ghost";b.textContent="Refresh status";b.onclick=async()=>{try{const r=await api("/api/postal/status",{id:m.id,mode:m.mode});m.status=r.status;save();history();msg(r.tracking_number?"Tracking: "+r.tracking_number:"Provider status: "+r.status)}catch(e){msg(e.message)}};row.append(t,b);box.append(row)});
}
async function api(path,data){
 const base=(wk().settings?.apiUrl||location.origin).replace(/\/$/,"");
 const u=new URL(base);if(u.protocol!=="https:"&&u.hostname!=="localhost"&&u.hostname!=="127.0.0.1")throw Error("Use your HTTPS FLIPIT server.");
 if(!val("faToken"))throw Error("Enter the postal access token configured on your FLIPIT server.");
 const r=await fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+val("faToken"),"X-Owner-Token":window.HSW_OWNER_TOKEN||""},body:JSON.stringify(data)});
 let j;try{j=await r.json()}catch{throw Error("FLIPIT postal backend is not available at this URL. Set Data server in Settings.")}
 if(!r.ok||!j.ok)throw Error(j.error||"Postal service unavailable.");return j;
}
let pending=null;
async function send(){
 const from=addr("faFrom"),to=addr("faTo"),subject=val("faSubject"),body=val("faBody"),service=val("faService"),mode=val("faMode");
 if(!valid(from)||!valid(to)||!subject||!body||!$("faApprove").checked)return msg("Complete both mailing addresses, subject and letter; check the review box.");
 if(mode==="live"&&!confirm("Submit one paid "+service+" letter for physical delivery? Verify provider pricing, including printing and postage, before confirming."))return;
 const payload={from,to,subject,body,service,mode,approved:true};
 const signature=JSON.stringify(payload);
 if(!pending||pending.signature!==signature){pending={signature,id:crypto.randomUUID()}}
 $("faSend").disabled=true;
 try{const r=await api("/api/postal/send",{...payload,requestId:pending.id});if(!model.mail.some(m=>m.id===r.id))model.mail.unshift({id:r.id,mode:r.mode,status:r.status,date:stamp()});save();history();msg(r.mode==="test"?"Test letter accepted; no physical mail sent.":"Postal provider accepted the order; delivery is not yet confirmed.");$("faApprove").checked=false;}catch(e){msg(e.message+" If the outcome is uncertain, retry unchanged to reuse the same request ID.")}finally{$("faSend").disabled=false}
}
function setup(){
 const tab=document.createElement("button");tab.className="tab";tab.dataset.tab="acquisition";tab.textContent="Offers & Mail";document.querySelector(".tabs").append(tab);
 const section=document.createElement("section");section.id="acquisition";section.className="panel";
 const input=(id,label,type="text")=>'<div><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" '+(type==="number"?'min="0" step="0.01" value="0"':'')+'></div>';
 section.innerHTML='<div class="grid"><div class="card span8"><h2>Property & offer studio</h2><label for="faSource">Import a saved deal or live discovery result</label><select id="faSource"></select><div class="actions" style="margin:12px 0"><button class="btn ghost small" id="faRefresh">Refresh source list</button></div><div class="formgrid">'+input("faProperty","Property address")+input("faLink","Listing / county source URL","url")+input("faPrice","Proposed purchase price ($)","number")+input("faAssessed","County assessed value ($)","number")+input("faArv","Estimated resale / ARV ($)","number")+input("faRepair","Repairs ($)","number")+input("faCosts","Closing, holding & selling costs ($)","number")+input("faDebt","Additional liens / payoffs not included in price ($)","number")+input("faProfit","Target profit ($)","number")+input("faRent","Estimated monthly rent ($)","number")+input("faOpex","Monthly operating costs ($)","number")+input("faPayment","Monthly financing payment ($)","number")+'</div><label for="faComps">Comparable sales, title & due diligence notes</label><textarea id="faComps" placeholder="Enter source and date for each comparable; verify title, tax status, occupancy and valuation."></textarea><div class="actions"><button class="btn ghost" id="faWatch">Add 30-day review</button><button class="btn" id="faGenerate">Draft purchase inquiry</button></div></div><div class="card span4"><h2>Scenario analysis</h2><div class="row"><span>Assessed value less price</span><b id="faSpread">—</b></div><div class="row"><span>Projected flip margin</span><b id="faFlip">—</b></div><div class="row"><span>Monthly cash flow</span><b id="faCash">—</b></div><div class="row"><span>Maximum offer</span><b id="faMax">—</b></div><p class="muted">Assessment is not market value, tax debt is not a purchase price, and estimated margins are not government payments. Verify data independently. Rent is not guaranteed.</p><h3>Property review list</h3><p class="muted">Local reminders only; reopen this list to check records. No automatic title feed.</p><div id="faWatches"></div></div><div class="card span6"><h2>Investor & recipient</h2>'+fields("faFrom","Investor / return address")+'<div class="formgrid">'+input("faEmail","Investor email","email")+input("faPhone","Investor phone","tel")+'</div><button class="btn ghost" id="faProfile" style="margin:12px 0">Save investor profile</button>'+fields("faTo","Verified owner / agent mailing address")+'<div class="formgrid">'+input("faRecipientEmail","Recipient email","email")+'</div><p class="muted">Confirm the actual recipient and mailing address using authorized records. Property address may not be the owner’s mailing address.</p></div><div class="card span6"><h2>Proposal composer</h2><label for="faDoc">Use an existing Contracts draft</label><select id="faDoc"></select><label for="faSubject">Subject</label><input id="faSubject"><label for="faBody">Review and edit letter</label><textarea id="faBody" rows="14" maxlength="10000"></textarea><div class="actions"><button class="btn ghost" id="faCopy">Copy</button><button class="btn ghost" id="faPrint">Print / PDF</button><button class="btn ghost" id="faEmailDraft">Open email draft</button></div><p class="muted">Inquiries are non-binding. Have contracts reviewed before signature or delivery.</p></div><div class="card span8"><h2>USPS postal delivery</h2><p class="muted">USPS address verification and Lob print-and-mail fulfillment. Test mode sends no physical letters. Live mode requires credentials, billing and server activation.</p><div class="formgrid"><div><label for="faToken">Postal access token (server-issued)</label><input id="faToken" type="password" autocomplete="off"></div><div><label for="faMode">Mode</label><select id="faMode"><option value="test">Test only</option><option value="live">Paid physical delivery</option></select></div><div><label for="faService">Delivery service</label><select id="faService"><option value="first_class">First-Class Mail</option><option value="certified">Certified Mail</option><option value="certified_return_receipt">Certified + return receipt</option></select></div></div><div class="actions" style="margin:12px 0"><button class="btn ghost" id="faVerify">Verify recipient via USPS</button><button class="btn ghost" id="faCheck">Connection status</button></div><label><input type="checkbox" id="faApprove" style="width:auto"> I verified the addresses, reviewed the letter and applicable rules, and authorize this single submission. For live mail I checked provider pricing.</label><div class="actions" style="margin-top:16px"><button class="btn good" id="faSend">Submit reviewed letter</button></div><p class="notice" id="faStatus" role="status">No mail has been sent.</p></div><div class="card span4"><h2>Mail receipts</h2><p class="muted">Provider IDs and status. Ordinary stamped letters may not have full delivery tracking.</p><div id="faHistory"></div></div></div>';
 document.querySelector("main").append(section);tab.onclick=()=>{showTab("acquisition");refresh()};
 refresh();apply("faFrom",model.profile);$("faEmail").value=model.profile.email||"";$("faPhone").value=model.profile.phone||"";
 $("faRefresh").onclick=refresh;
 $("faSource").onchange=()=>{let i=val("faSource");if(i==="")return;let d=sources[+i];$("faProperty").value=d.address||"";$("faLink").value=d.url||"";for(const [id,k] of [["faPrice","price"],["faArv","arv"],["faRepair","rep"],["faCosts","cost"],["faRent","rent"],["faOpex","opex"]])$(id).value=d[k]||0;for(const id of ["faAssessed","faDebt","faProfit","faPayment"])$(id).value=0;apply("faTo",{name:d.name||""});$("faRecipientEmail").value="";$("faApprove").checked=false;numbers();msg("Imported source data. Confirm prices, comps and recipient before use.")};
 $("faDoc").onchange=()=>{const i=val("faDoc");if(i==="")return;const d=(wk().docs||[])[+i];if(d){$("faSubject").value=d.type;$("faBody").value=d.body;$("faApprove").checked=false}};
 section.addEventListener("input",e=>{if(e.target.id!=="faApprove")$("faApprove").checked=false;numbers()});
 $("faGenerate").onclick=generate;
 $("faProfile").onclick=()=>{model.profile={...addr("faFrom"),email:val("faEmail"),phone:val("faPhone")};save();msg("Investor profile saved on this device.")};
 $("faWatch").onclick=()=>{if(!val("faProperty"))return msg("Enter a property first.");model.watches.push({property:val("faProperty"),url:val("faLink"),due:Date.now()+30*86400000});save();watchList();msg("30-day review reminder saved.")};
 $("faCopy").onclick=async()=>{try{await navigator.clipboard.writeText(val("faSubject")+"\n\n"+val("faBody"));msg("Copied.")}catch{msg("Copy the proposal text manually.")}};
 $("faPrint").onclick=()=>{const w=window.open("","_blank");if(!w)return msg("Allow popups to print.");const h=w.document.createElement("h2");h.textContent=val("faSubject");const p=w.document.createElement("pre");p.style.whiteSpace="pre-wrap";p.style.font="16px Georgia";p.textContent=val("faBody");w.document.body.append(h,p);w.print()};
 $("faEmailDraft").onclick=()=>{const email=val("faRecipientEmail");if(!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(email))return msg("Enter a verified recipient email first.");location.href="mailto:"+email+"?subject="+encodeURIComponent(val("faSubject"))+"&body="+encodeURIComponent(val("faBody"))};
 $("faCheck").onclick=async()=>{try{const r=await api("/api/postal/config",{});msg("USPS: "+(r.usps?"configured":"not configured")+"; Lob test: "+(r.test?"configured":"not configured")+"; paid mail: "+(r.live?"enabled":"disabled"))}catch(e){msg(e.message)}};
 $("faVerify").onclick=async()=>{try{const to=addr("faTo");if(!valid(to))return msg("Complete recipient mailing address first.");const r=await api("/api/postal/verify",{address:to});apply("faTo",{...to,...r.address});$("faApprove").checked=false;msg("USPS standardized the address. Confirm that it belongs to the intended recipient.")}catch(e){msg(e.message)}};
 $("faSend").onclick=send;watchList();history();numbers();
}
document.addEventListener("DOMContentLoaded",setup);
})();