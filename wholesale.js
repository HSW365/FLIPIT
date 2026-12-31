/* FLIPIT WHOLESALE — the contract-assignment method, step by step:
   1. Find below-market auction / tax-lien homes (county Sheriff public records, free)
   2. Value them (value is entered from Zillow/comps; never invented)
   3. Owner of record from the public court/Sheriff record
   4. Assignable purchase & sale agreement at a contract price
   5. Cash buyer at a higher price
   6. Assign the contract through a title company and keep the spread
   Nothing here contacts an owner or a buyer. */

const leads = require("./leads");

const NJ = Object.keys(leads.COUNTIES).filter(k => k.endsWith("-nj"));
const NEAR_VINELAND = ["cumberland-nj", "atlantic-nj", "gloucester-nj", "salem-nj", "camden-nj", "capemay-nj", "burlington-nj"];

const r1000 = n => Math.round(n / 1000) * 1000;

/* Owner of record: first named defendant, minus "et al", spouses-of, unknown heirs, and lienholders. */
function ownerOf(defendant) {
  const parts = String(defendant || "").split(/;|,\s(?=[A-Z][A-Z ]+(?:,|$))/).map(s => s.trim()).filter(Boolean);
  const people = parts.filter(p => !/UNITED STATES|STATE OF NEW JERSEY|BANK|MORTGAGE|FUNDING|LLC\b.*(LIEN|CAPITAL)|CREDIT|ASSOCIATION|TRUST COMPANY|CITY OF|TOWNSHIP|BOROUGH|COUNTY|UNKNOWN|OCCUPANT|TENANT|JOHN DOE|JANE DOE/i.test(p));
  const first = (people[0] || parts[0] || "").replace(/\b(et al|et ux|et vir|his wife|her husband|mr\.? ?& ?mrs\.?|his heirs.*|her heirs.*)\b\.?/gi, "").replace(/\s{2,}/g, " ").trim();
  return first.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

/* Assignment math. value = as-is / after-repair value from Zillow or comps (required for numbers).
   Contract price: what the owner is offered. Buyer price: what a cash buyer pays for the contract.
   Defaults follow common investor rules: buyers pay ~70-75% of value minus repairs; you contract ~10-15% under that. */
function math({ value = 0, repairs = 0, debt = 0, contractPct = 0.62, buyerPct = 0.75, closing = 0, contractPrice, buyerPrice } = {}) {
  value = Number(value) || 0; repairs = Number(repairs) || 0; debt = Number(debt) || 0;
  if (!value) return { ok: false, needs: "value", note: "Enter a value from Zillow or sold comps first. No value is ever guessed." };
  const contract = Number(contractPrice) || Math.max(r1000(value * contractPct - repairs), r1000(debt * 1.15));
  const buyer = Number(buyerPrice) || r1000(value * buyerPct - repairs);
  const closingEst = Number(closing) || Math.round(1500 + contract * 0.01); // title/attorney/recording on an assignment, rough
  const spread = buyer - contract;
  const net = spread - closingEst;
  const debtPct = debt ? Math.round((debt / value) * 100) : null;
  const flags = [];
  if (debtPct !== null && debtPct > 45) flags.push(`debt is ${debtPct}% of value`);
  if (spread < 10000) flags.push("spread under $10k");
  if (contract < debt) flags.push("contract price is below what is owed");
  return {
    ok: true, value, repairs, debt, debtPct,
    belowMarket: debtPct !== null && debtPct <= 45,
    contractPrice: contract, buyerPrice: buyer, spread, closingEst, net,
    ownerEquityAtContract: contract - debt,
    flags
  };
}

/* Step 1: find. Uses the free Lead Hunter (Sheriff sale records). */
async function find({ counties = NEAR_VINELAND, type = "Tax lien foreclosure", withinDays = 120, maxDebt = 0, limit = 200 } = {}) {
  const keys = (Array.isArray(counties) ? counties : String(counties).split(",")).map(s => s.trim()).filter(k => leads.COUNTIES[k]);
  const r = await leads.hunt({ counties: keys.length ? keys : NEAR_VINELAND, type, withinDays, limit: 1000 });
  const out = r.leads
    .filter(l => /scheduled|adjourn/i.test(l.currentStatus || "Scheduled") && !l.bankruptcy && l.daysToSale > 0)
    .map(l => {
      const debt = l.approxJudgment || l.upsetAmount || 0;
      return {
        address: l.address, county: l.county, countyKey: l.countyKey, saleDate: String(l.saleDate).split(" ")[0], daysToSale: l.daysToSale,
        type: l.type, debt, upsetAmount: l.upsetAmount || 0, status: l.currentStatus, adjournments: l.adjournments,
        owner: ownerOf(l.defendant), ownerMailing: l.address, defendant: l.defendant, plaintiff: l.plaintiff,
        federalLien: /UNITED STATES|INTERNAL REVENUE/i.test(l.defendant || ""),
        parcel: l.parcel, courtCase: l.courtCase, sheriffNo: l.sheriffNo, attorney: l.attorney, attorneyPhone: l.attorneyPhone,
        score: l.score, why: l.why, sourceUrl: l.sourceUrl, zillowUrl: l.zillowUrl
      };
    })
    .filter(l => !maxDebt || (l.debt && l.debt <= maxDebt));
  out.sort((a, b) => (b.debt > 0) - (a.debt > 0) || b.score - a.score || a.daysToSale - b.daysToSale);
  return { ok: true, source: r.source, counties: r.counties, errors: r.errors, count: out.length, deals: out.slice(0, limit) };
}

module.exports = { NJ, NEAR_VINELAND, find, math, ownerOf };
