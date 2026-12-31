/* FLIPIT WHOLESALE TAB — the assignment method in six steps:
   Find → Value → Owner → Contract → Cash buyer → Assign & keep the spread.
   Data: free county Sheriff records via /api/wholesale/*. Nothing is sent to anyone from here. */
(function(){
  const KEY="flipit_wholesale_v1";
  let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch{}
  S=S||{counties:["cumberland-nj","atlantic-nj","gloucester-nj","salem-nj","camden-nj","capemay-nj","burlington-nj"],type:"Tax lien foreclosure",withinDays:120,maxDebt:0,deals:[],picked:null,work:{},ranAt:null};
  S.autopilot=!!S.autopilot;S.stops=S.stops||[];S.sent=S.sent||{};
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??"").replace(/[&<>"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]));
  const usd=n=>n||n===0?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(n):"—";
  const ws=()=>{try{return JSON.parse(localStorage.getItem("flipit_workspace_v2")||"{}")}catch{return{}}};
  const wsSave=w=>localStorage.setItem("flipit_workspace_v2",JSON.stringify(w));
  const api=()=>(((ws().settings)||{}).apiUrl||location.origin).replace(/\/$/,"");
  let counties=[];

  const css=`.wh-steps{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:4px 0 16px}.wh-step{border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:12px;color:var(--muted);background:#fff}.wh-step b{display:block;color:var(--ink);font-size:13px}.wh-step.on{border-color:var(--brand);box-shadow:0 0 0 2px #FFE7DC}
.wh-f{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.wh-f label,.wh-k label{display:block;font-size:12px;color:var(--muted);font-weight:500;margin-bottom:6px}.wh-f input,.wh-f select,.wh-k input{width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:15px var(--sans);background:#fff}
.wh-chips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}.wh-chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 13px;font-size:13px;cursor:pointer}.wh-chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.wh-tbl{width:100%;border-collapse:collapse;font-size:14px}.wh-tbl th{text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding:10px 8px;border-bottom:1px solid var(--line);position:sticky;top:0;background:#fff}.wh-tbl td{padding:11px 8px;border-bottom:1px solid var(--line);vertical-align:top}.wh-tbl tr.sel td{background:#FFF6F1}
.wh-wrap{max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:12px}.wh-m{font-family:var(--mono);white-space:nowrap}
.wh-k{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.wh-big{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px}.wh-big div{border:1px solid var(--line);border-radius:12px;padding:12px}.wh-big small{color:var(--muted);display:block}.wh-big b{font:600 22px var(--mono)}.wh-big .hot{border-color:var(--brand);background:#FFF6F1}
.wh-flag{display:inline-block;font-size:11px;font-weight:600;border-radius:999px;padding:3px 9px;background:#FFF1DE;color:#7A4600;margin:2px 4px 0 0}
@media(max-width:800px){.wh-steps{grid-template-columns:repeat(2,1fr)}.wh-f,.wh-k,.wh-big{grid-template-columns:1fr 1fr}}`;

  function panel(){
    if($("wholesale"))return;
    const tabs=document.querySelector(".tabs");if(!tabs)return;
    const btn=document.createElement("button");btn.className="tab";btn.dataset.tab="wholesale";btn.textContent="Wholesale";tabs.insertBefore(btn,tabs.children[1]||null);
    const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
    const sec=document.createElement("section");sec.id="wholesale";sec.className="panel";
    sec.innerHTML=`<div class="grid"><div class="card span12">
<h2 style="margin-top:0">Wholesale a deal</h2><p class="muted" style="margin-top:-6px">Find a home going to auction for far less than it's worth, put it under contract with the owner, assign that contract to a cash buyer for more, and keep the difference at the title company. You never buy the house.</p>
<div class="wh-steps" id="whSteps">${["Find","Value","Owner","Contract","Cash buyer","Assign"].map((t,i)=>`<div class="wh-step" data-s="${i}"><b>${i+1}. ${t}</b>${["Below-market auction homes","Zillow / comps","Public record","Assignable P&amp;S","Buyer at a higher price","Keep the spread"][i]}</div>`).join("")}</div>
<label class="muted">Counties</label><div class="wh-chips" id="whC"></div>
<div class="wh-f"><div><label>Case type</label><select id="whType"><option>Tax lien foreclosure</option><option>Any</option><option>HOA / condo lien</option><option>Bank foreclosure</option></select></div><div><label>Auction within (days)</label><input id="whDays" type="number" min="1" value="${S.withinDays}"></div><div><label>Max owed ($, 0 = any)</label><input id="whMax" type="number" min="0" step="5000" value="${S.maxDebt}"></div><div style="display:flex;align-items:flex-end"><button class="btn" id="whRun" style="width:100%">Browse deals</button></div></div>
</div>
<div class="card span12"><div id="whList" class="empty">Pick counties and hit Browse deals.</div></div>
<div class="card span12" id="whDeal" style="display:none"></div>
<div class="card span12"><div class="notice">Before your first deal: have a New Jersey real estate attorney review the contract and assignment. Owners in foreclosure are protected by the NJ Foreclosure Rescue Fraud Prevention Act, and wholesaling may need a license; a pending bill (A4278) would require one. Market the contract to buyers only after the owner signs, and sell your contract rights, not the house.</div></div></div>`;
    document.querySelector("main").appendChild(sec);
    btn.onclick=()=>window.showTab&&showTab("wholesale");
    $("whType").value=S.type;$("whRun").onclick=find;
    fetch(api()+"/api/leads/counties").then(r=>r.json()).then(d=>{counties=(d.counties||[]).filter(c=>/, NJ$/.test(c.name));chips()}).catch(()=>{counties=S.counties.map(k=>({key:k,name:k}));chips()});
    list();deal();
  }
  function chips(){const b=$("whC");b.innerHTML=counties.map(c=>`<button class="wh-chip${S.counties.includes(c.key)?" on":""}" data-k="${c.key}">${esc(c.name.replace(", NJ",""))}</button>`).join("");b.querySelectorAll("[data-k]").forEach(x=>x.onclick=()=>{const k=x.dataset.k;S.counties=S.counties.includes(k)?S.counties.filter(y=>y!==k):[...S.counties,k];save();chips()})}
  function steps(n){document.querySelectorAll("#whSteps .wh-step").forEach(x=>x.classList.toggle("on",+x.dataset.s<=n))}

  async function find(){
    S.type=$("whType").value;S.withinDays=+$("whDays").value||120;S.maxDebt=+$("whMax").value||0;save();
    if(!S.counties.length)return alert("Pick at least one county.");
    const b=$("whRun");b.disabled=true;b.textContent="Searching…";$("whList").className="empty";$("whList").textContent="Pulling Sheriff sale records. The first pull of a county takes 10–20 seconds.";
    try{const r=await fetch(api()+"/api/wholesale/find",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({counties:S.counties,type:S.type,withinDays:S.withinDays,maxDebt:S.maxDebt})});const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||"Lead source unavailable");S.deals=d.deals;S.ranAt=new Date().toISOString();save();list()}
    catch(e){$("whList").textContent="Couldn't reach the lead source: "+e.message}
    finally{b.disabled=false;b.textContent="Browse deals"}
  }
  function list(){
    const L=S.deals||[],o=$("whList");steps(L.length?0:-1);
    if(!L.length){if(S.ranAt){o.className="empty";o.textContent="No auctions match these filters."}return}
    o.className="";
    o.innerHTML=`<p class="muted" style="margin:0 0 10px">${L.length} homes · updated ${new Date(S.ranAt).toLocaleString()} · Debt is what's owed at the Sheriff sale, not the price.</p><div class="wh-wrap"><table class="wh-tbl"><thead><tr><th>Property</th><th>Auction</th><th>Owed</th><th>Value</th><th>Spread</th><th></th></tr></thead><tbody>${L.map((l,i)=>{const w=S.work[l.address]||{};const m=w.math;return `<tr class="${S.picked===l.address?"sel":""}"><td><b>${esc(l.address)}</b><div class="muted">${esc(l.county)} · Owner: ${esc(l.owner)}</div></td><td class="wh-m">${esc(l.saleDate)}<div class="muted">${l.daysToSale}d</div></td><td class="wh-m">${usd(l.debt||null)}</td><td class="wh-m">${w.value?usd(w.value):"—"}</td><td class="wh-m">${m&&m.ok?usd(m.spread):"—"}</td><td><button class="btn small" data-p="${i}">Work it</button></td></tr>`}).join("")}</tbody></table></div>`;
    o.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{S.picked=L[+b.dataset.p].address;save();list();deal();$("whDeal").scrollIntoView({behavior:"smooth"})});
  }
  const cur=()=>(S.deals||[]).find(l=>l.address===S.picked);
  async function calc(){
    const l=cur();if(!l)return;const w=S.work[l.address]=S.work[l.address]||{};
    w.value=+$("whVal").value||0;w.repairs=+$("whRep").value||0;w.contractPrice=+$("whCp").value||0;w.buyerPrice=+$("whBp").value||0;
    try{const r=await fetch(api()+"/api/wholesale/math",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({value:w.value,repairs:w.repairs,debt:l.debt,contractPrice:w.contractPrice||undefined,buyerPrice:w.buyerPrice||undefined})});w.math=await r.json()}catch{w.math={ok:false,note:"Math service unavailable."}}
    save();deal();list();
  }
  function buyersFor(price,county){
    const c=String(county||"").replace(/ County.*$/,"").toLowerCase();
    return (ws().buyers||[]).map(b=>({b,s:(!b.max||b.max>=price?50:0)+(!b.area||String(b.area).toLowerCase().includes(c)||/south jersey|nj|any/i.test(b.area)?40:0)+(/wholesale|flip|any/i.test(b.strategy||"Any")?10:0)})).filter(x=>x.s>=60).sort((a,b)=>b.s-a.s);
  }
  function importBuyers(text){
    const rows=String(text).trim().split(/\r?\n/).map(r=>r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(c=>c.replace(/,$/,"").replace(/^"|"$/g,"").replace(/""/g,'"').trim()));
    const head=rows.shift().map(h=>h.toLowerCase());const col=n=>head.findIndex(h=>h.includes(n));
    const w=ws();w.buyers=w.buyers||[];let added=0;
    for(const r of rows){const name=r[col("name")]||r[col("company")];if(!name)continue;if(w.buyers.some(b=>b.name===name))continue;w.buyers.unshift({name,email:r[col("email")]||"",phone:r[col("phone")]||"",max:Number(String(r[col("max")]||"").replace(/[^\d]/g,""))||0,strategy:r[col("strategy")]||"Any",area:r[col("area")]||r[col("count")]||"",source:r[col("source")]||"",date:Date.now()});added++}
    wsSave(w);if(window.render)try{window.render()}catch{}return added;
  }
  async function blast(l,m,w,dryRun){
    const all=(ws().buyers||[]).filter(b=>b.email);
    const buyers=buyersFor(m.buyerPrice,l.county).map(x=>x.b).filter(b=>b.email);
    const r=await fetch(api()+"/api/wholesale/blast",{method:"POST",headers:{"Content-Type":"application/json","X-Owner-Token":window.HSW_OWNER_TOKEN||""},body:JSON.stringify({dryRun,stops:S.stops,buyers:buyers.length?buyers:all,deal:{address:l.address,county:l.county,buyerPrice:m.buyerPrice,value:m.value,repairs:m.repairs,closingBy:w.closingBy||"",signed:!!w.signed,signedDate:w.signedDate||""}})});
    const d=await r.json().catch(()=>({ok:false,error:"No answer from server"}));if(!r.ok||!d.ok)throw new Error(d.error||"Send failed");return d;
  }
  async function autopilot(l){const w=S.work[l.address]||{},m=w.math||{};if(!S.autopilot||!w.signed||!m.ok||S.sent[l.address])return;
    try{const d=await blast(l,m,w,false);S.sent[l.address]={at:new Date().toISOString(),n:d.sent.length};save();alert("Autopilot sent "+l.address+" to "+d.sent.length+" buyers.")}catch(e){alert("Autopilot didn't send: "+e.message)}deal()}
  function deal(){
    const box=$("whDeal"),l=cur();if(!l){box.style.display="none";return}
    box.style.display="";const w=S.work[l.address]||{};const m=w.math||{};
    steps(m.ok?5:w.value?1:0);
    const buyers=m.ok?buyersFor(m.buyerPrice,l.county):[];
    box.innerHTML=`<h2 style="margin-top:0">${esc(l.address)}</h2><p class="muted" style="margin-top:-6px">${esc(l.county)} · ${esc(l.type)} · Sheriff sale ${esc(l.saleDate)} (${l.daysToSale} days) · Owed ${usd(l.debt||null)}${l.federalLien?' · <span class="wh-flag">federal lien named</span>':""}</p>
<h3>2. Value</h3><div class="wh-k"><div><label>Value ($, from Zillow or sold comps)</label><input id="whVal" type="number" min="0" value="${w.value||""}"></div><div><label>Repairs ($)</label><input id="whRep" type="number" min="0" value="${w.repairs||""}"></div><div style="display:flex;align-items:flex-end;gap:8px"><a class="btn ghost" href="${esc(l.zillowUrl)}" target="_blank" rel="noopener">Open Zillow</a><a class="btn ghost" href="${esc(l.sourceUrl)}" target="_blank" rel="noopener">Court record</a></div></div>
<h3>3. Owner (public record)</h3><p>${esc(l.owner||"See record")}<br><span class="muted">Mail to the property: ${esc(l.ownerMailing)} · Court case ${esc(l.courtCase||"—")} · ${esc(l.parcel||"")} · Plaintiff: ${esc(l.plaintiff)}</span></p>
<h3>4–6. Contract, buyer and spread</h3><div class="wh-k"><div><label>Contract price to owner ($, blank = auto)</label><input id="whCp" type="number" min="0" value="${w.contractPrice||""}"></div><div><label>Cash buyer price ($, blank = auto)</label><input id="whBp" type="number" min="0" value="${w.buyerPrice||""}"></div><div style="display:flex;align-items:flex-end"><button class="btn" id="whCalc" style="width:100%">Run the numbers</button></div></div>
${m.ok?`<div class="wh-big"><div><small>Contract with owner</small><b>${usd(m.contractPrice)}</b></div><div><small>Cash buyer pays</small><b>${usd(m.buyerPrice)}</b></div><div class="hot"><small>Your spread</small><b>${usd(m.spread)}</b></div><div><small>After est. closing ${usd(m.closingEst)}</small><b>${usd(m.net)}</b></div></div><p class="muted">Owed is ${m.debtPct??"—"}% of value${m.belowMarket?" (below market)":""}. Owner keeps about ${usd(m.ownerEquityAtContract)} after the debt at your contract price. ${(m.flags||[]).map(f=>`<span class="wh-flag">${esc(f)}</span>`).join("")}</p>
<div class="actions"><button class="btn alt" id="whLetter">Draft owner letter</button><button class="btn" id="whPsa">Open assignable contract</button><button class="btn ghost" id="whAssign">Open assignment</button></div>
<h3>Send to buyers</h3><p class="muted">Only deals the owner has signed go to buyers. Each buyer gets their own email from hsw365media@gmail.com with a reply-STOP line.</p>
<div class="wh-k"><div><label><input type="checkbox" id="whSigned" ${w.signed?"checked":""} style="width:auto"> Owner signed the contract</label><input id="whSignedDate" type="date" value="${esc(w.signedDate||"")}"></div><div><label>Closing by</label><input id="whClose" type="date" value="${esc(w.closingBy||"")}"></div><div><label><input type="checkbox" id="whAuto" ${S.autopilot?"checked":""} style="width:auto"> Autopilot: email buyers the moment a deal is marked signed</label></div></div>
<div class="actions" style="margin-top:10px"><button class="btn ghost" id="whPrev">Preview buyer email</button><button class="btn" id="whSend" ${w.signed?"":"disabled"}>Send to buyers now</button></div>${S.sent[l.address]?`<p class="muted">Sent to ${S.sent[l.address].n} buyers on ${new Date(S.sent[l.address].at).toLocaleString()}.</p>`:""}<pre id="whOut" class="muted" style="white-space:pre-wrap"></pre>
<label class="muted">Stop list (one email per line; these buyers never get deals)</label><textarea id="whStops" rows="3" style="width:100%;border:1px solid var(--line);border-radius:10px;padding:10px">${esc(S.stops.join("\n"))}</textarea>
<h3>Cash buyers for ${usd(m.buyerPrice)}</h3>${buyers.length?`<table class="wh-tbl"><tbody>${buyers.slice(0,10).map(x=>`<tr><td><b>${esc(x.b.name)}</b><div class="muted">${esc(x.b.area||"")}</div></td><td>${esc(x.b.email||"")}<div class="muted">${esc(x.b.phone||"")}</div></td><td class="wh-m">${x.b.max?usd(x.b.max):"any"}</td></tr>`).join("")}</tbody></table>`:`<p class="muted">No saved buyers match yet.</p>`}
<p class="muted">Import buyers (CSV with name, company, email, phone, area, max, strategy, source):</p><input type="file" id="whCsv" accept=".csv,text/csv">`:`<p class="muted">${esc(m.note||"Enter the value, then run the numbers.")}</p>`}`;
    $("whCalc").onclick=calc;
    if(!m.ok)return;
    const seed=extra=>({property_address:l.address,county:String(l.county).replace(/ County.*$/,""),state:"NJ",seller_name:l.owner,seller_mailing:l.ownerMailing,sheriff_no:l.sheriffNo,sale_date:l.saleDate,upset:l.upsetAmount||"",tax_owed:l.type.startsWith("Tax")?l.debt:"",payoff:l.type.startsWith("Tax")?"":l.debt,price:m.contractPrice,arv:m.value,repairs:m.repairs,assignment_fee:m.spread,strategy:"wholesale",...(extra||{})});
    $("whPsa").onclick=()=>window.FLIPIT_DESK?FLIPIT_DESK.newDeal(seed()):alert("Deal Desk not loaded.");
    $("whAssign").onclick=()=>window.FLIPIT_DESK?FLIPIT_DESK.newDeal(seed()):alert("Deal Desk not loaded.");
    $("whLetter").onclick=()=>{if(!window.FLIPIT_LEADS)return alert("Lead Hunter not loaded.");const w2=ws();w2.docs=w2.docs||[];w2.docs.unshift({type:"Owner Offer Letter",body:FLIPIT_LEADS.letter({defendant:l.defendant,address:l.address,saleDate:l.saleDate,sheriffNo:l.sheriffNo,county:l.county}),date:Date.now()});wsSave(w2);if(window.render)try{window.render()}catch{};$("whLetter").textContent="Saved to Contracts";$("whLetter").disabled=true};
    const keep=()=>{const w2=S.work[l.address]=S.work[l.address]||{};w2.signed=$("whSigned").checked;w2.signedDate=$("whSignedDate").value;w2.closingBy=$("whClose").value;S.autopilot=$("whAuto").checked;S.stops=$("whStops").value.split(/\s+/).map(x=>x.trim().toLowerCase()).filter(Boolean);save()};
    ["whSignedDate","whClose","whStops"].forEach(id=>$(id).onchange=keep);
    $("whAuto").onchange=()=>{keep();autopilot(l)};
    $("whSigned").onchange=()=>{if($("whSigned").checked&&!$("whSignedDate").value)$("whSignedDate").value=new Date().toISOString().slice(0,10);keep();if(S.autopilot&&$("whSigned").checked)autopilot(l);else deal()};
    $("whPrev").onclick=async()=>{keep();const o=$("whOut");o.textContent="Building preview…";try{const d=await blast(l,m,S.work[l.address],true);o.textContent=d.preview?("To "+d.wouldSend+" buyers: "+d.recipients.map(r=>r.email).join(", ")+(d.skipped.length?"\nSkipped: "+d.skipped.map(x=>x.name+" ("+x.why+")").join(", "):"")+"\n\nSubject: "+d.preview.subject+"\n\n"+d.preview.text+(d.gmailReady?"":"\n\nGmail sending is not set up on the server yet.")):"No buyers with an email match this deal."}catch(e){o.textContent=e.message}};
    $("whSend").onclick=async()=>{keep();if(!confirm("Email this deal to the matching buyers now?"))return;const o=$("whOut");o.textContent="Sending…";try{const d=await blast(l,m,S.work[l.address],false);S.sent[l.address]={at:new Date().toISOString(),n:d.sent.length};save();o.textContent="Sent to "+d.sent.length+(d.failed.length?", failed: "+d.failed.join(", "):"")}catch(e){o.textContent=e.message}};
    $("whCsv").onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{const n=importBuyers(t);alert(n+" buyers added.");deal()})};
  }
  window.FLIPIT_WHOLESALE={find,state:S,importBuyers};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",panel);else panel();
})();
