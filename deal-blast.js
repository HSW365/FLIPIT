/* FLIPIT DEAL BLAST — emails a signed wholesale deal to matching cash buyers from hsw365media@gmail.com.
   Rules built in:
   - Only deals marked owner-signed (with a signed date) can go out: you market your contract rights, not the house.
   - Owner-only: the caller must hold a valid HSW365 owner token.
   - One email per buyer (no CC/BCC lists). Never sends to Elvin's own addresses.
   - Every email says how to stop; anyone on the stop list is skipped.
   - Sends through the Gmail API over HTTPS (Render's free plan blocks SMTP). Off until
     GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_REFRESH_TOKEN (gmail.send scope) are set. */

const OWNER_API = "https://hsw365-chat.onrender.com/owner";
const FROM = "hsw365media@gmail.com";
const OWN = ["hsw365media@gmail.com", "hoodstarent365@gmail.com", "book@hoodstar365.com", "info@hsw365.net", "hswmerch@gmail.com", "elvintorressr@gmail.com", "elvintorressenior@gmail.com"];
const env = k => process.env[k] || "";
const EMAIL = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;
const usd = n => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
const clean = (s, n) => String(s ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n);

function stops() { return env("FLIPIT_STOPS").toLowerCase().split(",").map(s => s.trim()).filter(Boolean); }
function configured() { return !!(env("GMAIL_CLIENT_ID") && env("GMAIL_CLIENT_SECRET") && env("GMAIL_REFRESH_TOKEN")); }

async function ownerOk(token) {
  if (!token || token.length > 2000) return false;
  try {
    const r = await fetch(OWNER_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ a: "verify", token }), signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({}));
    return !!(r.ok && d && d.ok);
  } catch { return false; }
}

let tok = { v: "", until: 0 };
async function gmailToken() {
  if (tok.until > Date.now()) return tok.v;
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GMAIL_CLIENT_ID"), client_secret: env("GMAIL_CLIENT_SECRET"), refresh_token: env("GMAIL_REFRESH_TOKEN"), grant_type: "refresh_token" }), signal: AbortSignal.timeout(15000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error("Gmail sign-in failed; check the Gmail keys on the server.");
  tok = { v: d.access_token, until: Date.now() + (Number(d.expires_in || 3600) - 60) * 1000 };
  return tok.v;
}

function message(deal, buyer) {
  const subject = `Assignable contract: ${deal.address} for ${usd(deal.buyerPrice)}`;
  const lines = [
    `Hi ${clean(buyer.name, 80) || "there"},`,
    "",
    `I have an off-market property under contract in ${deal.county} County, NJ and I'm assigning the contract to a cash buyer.`,
    "",
    `Property: ${deal.address}`,
    `Your price: ${usd(deal.buyerPrice)} (assignment of contract, cash, as-is)`,
    deal.value ? `Estimated value: ${usd(deal.value)}${deal.repairs ? `, rough repairs ${usd(deal.repairs)}` : ""}` : "",
    deal.closingBy ? `Closing by: ${clean(deal.closingBy, 40)} through a title company` : "Closing through a title company",
    "",
    "Do your own due diligence on value, condition and title. I'm a real estate investor with HSW365 Media LLC, not a licensed broker, and I'm selling my contract rights, not the property. First signed assignment with a deposit at the title company secures it.",
    "",
    "Reply to this email if you want it or want more details.",
    "",
    "Elvin",
    "HSW365 Media LLC",
    "377 Valley Rd, Unit #2747, Clifton, NJ 07013",
    "",
    "If you don't want deal emails from me, reply STOP and I won't email you again."
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "");
  return { subject, text: lines.join("\r\n") };
}

function raw(to, subject, text) {
  const enc = s => "=?UTF-8?B?" + Buffer.from(s).toString("base64") + "?=";
  const msg = [`From: Elvin Torres Sr. <${FROM}>`, `To: ${to}`, `Subject: ${enc(subject)}`, "MIME-Version: 1.0", 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", Buffer.from(text).toString("base64")].join("\r\n");
  return Buffer.from(msg).toString("base64url");
}

function plan(body) {
  const d = body.deal || {};
  const deal = { address: clean(d.address, 160), county: clean(d.county, 40).replace(/ County.*$/i, ""), buyerPrice: Number(d.buyerPrice) || 0, value: Number(d.value) || 0, repairs: Number(d.repairs) || 0, closingBy: clean(d.closingBy, 40), signed: d.signed === true, signedDate: clean(d.signedDate, 20) };
  if (!deal.signed || !/^\d{4}-\d{2}-\d{2}$/.test(deal.signedDate)) throw Object.assign(new Error("Only deals the owner has signed can go to buyers. Mark the deal signed with the date first."), { status: 400 });
  if (!deal.address || !deal.buyerPrice) throw Object.assign(new Error("Deal needs an address and a buyer price."), { status: 400 });
  const stop = new Set([...stops(), ...(Array.isArray(body.stops) ? body.stops : []).map(s => String(s).toLowerCase().trim())]);
  const seen = new Set(); const send = []; const skipped = [];
  for (const b of (Array.isArray(body.buyers) ? body.buyers : []).slice(0, 200)) {
    const email = String(b.email || "").trim().toLowerCase();
    const why = !EMAIL.test(email) ? "no email" : OWN.includes(email) ? "your own address" : stop.has(email) ? "asked to stop" : seen.has(email) ? "duplicate" : "";
    if (why) { skipped.push({ name: clean(b.name, 80), email, why }); continue; }
    seen.add(email); send.push({ name: clean(b.name, 80), email });
  }
  return { deal, send: send.slice(0, 50), skipped };
}

function register(app) {
  app.post("/api/wholesale/blast", async (req, res) => {
    try {
      if (!(await ownerOk(req.get("X-Owner-Token")))) return res.status(401).json({ ok: false, error: "Owner sign-in required." });
      const p = plan(req.body || {});
      const preview = p.send[0] ? message(p.deal, p.send[0]) : null;
      if (req.body.dryRun !== false) return res.json({ ok: true, dryRun: true, wouldSend: p.send.length, recipients: p.send, skipped: p.skipped, preview, gmailReady: configured() });
      if (!configured()) return res.status(503).json({ ok: false, error: "Gmail sending isn't set up on the server yet.", recipients: p.send, skipped: p.skipped });
      const token = await gmailToken(); const sent = []; const failed = [];
      for (const b of p.send) {
        const m = message(p.deal, b);
        try {
          const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify({ raw: raw(b.email, m.subject, m.text) }), signal: AbortSignal.timeout(20000) });
          (r.ok ? sent : failed).push(b.email);
        } catch { failed.push(b.email); }
        await new Promise(r => setTimeout(r, 1200));
      }
      console.log("FLIPIT_BLAST " + JSON.stringify({ deal: p.deal.address, sent: sent.length, failed: failed.length, at: new Date().toISOString() }));
      res.json({ ok: true, sent, failed, skipped: p.skipped });
    } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.status ? e.message : "Deal blast failed." }); }
  });
}

module.exports = { register, plan, message, OWN };
