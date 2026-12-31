# FLIPIT

FLIPIT is a browser-based real-estate deal workspace by HSW365 for buyers, sellers, wholesalers, and investors.

## Current capabilities

- **Deal blast** — once an owner signs, FLIPIT emails the deal to matching cash buyers (one email each, reply-STOP line, stop list, never to the owner's own addresses). Autopilot is off by default. Needs `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` (gmail.send) on the server; optional `FLIPIT_STOPS`.
- **Wholesale** — the contract-assignment method in six steps: find below-market Sheriff/tax-lien auction homes (free public records), enter value, owner of record, assignable purchase & sale agreement, cash-buyer matching (CSV import), and the assignment math (contract price, buyer price, spread, net after closing). API: `POST /api/wholesale/find`, `POST /api/wholesale/math`. Nothing contacts owners or buyers.

- **Deal Desk** — 8 deal playbooks (buy & flip, wholesale/assignment, quick cash sale, pre-foreclosure, Sheriff sale, tax-lien foreclosure, tax sale certificate, short sale) with step tracking and 13 auto-filled forms: LOI, as-is cash Purchase & Sale Agreement, Assignment, Memorandum of Contract, NJ foreclosure Notice of Right to Cancel, Third-Party Authorization, Short Sale Addendum, JV Agreement, Investor Deal Sheet, Cash Buyer/POF request, Sheriff Sale Bidder Worksheet, Tax Sale Certificate Worksheet, Seller Information Sheet; on-screen signatures; print/save PDF

- **Lead Hunter** — free live Sheriff foreclosure sale leads (bank, tax-lien and HOA-lien cases) from county public records for 16 NJ counties plus Philadelphia/Montgomery/Lehigh PA and New Castle/Kent DE; scored by sale date, debt size, case type and adjournments; CSV export, pipeline add, owner offer-letter drafts; daily GitHub report (`.github/workflows/flipit-leads.yml`)

- Deal analyzer with purchase price, ARV, repairs, holding/closing costs, desired profit, rent, operating expenses, financing inputs, projected margin, maximum allowable offer, monthly cash flow and cash-on-cash calculation
- Full underwriting checklist for title, liens, permits, comps, repairs, financing, occupancy and local transaction rules
- Saved deal pipeline using browser storage
- FLIPIT Copilot interface with local workspace-aware answers and a clear production AI API boundary
- Cash-buyer / investor CRM with budget, strategy and target-area fields
- Buyer matching against saved deals using budget, strategy and area signals
- Contract/document workspace with purchase agreement, assignment agreement, LOI, buyer offer summary, outreach, due-diligence and deal-structure drafts
- Deal-structure workflow and contract-rights/assignment workflow UI
- Standalone deal calculator for project cost, estimated profit, maximum offer and assignment spread
- Zillow outbound search handoff using Zillow's public website; no scraping or unauthorized embedding
- Pricing display: Starter $19 one-time, Investor $49/month, Pro $99/month
- Cash App reference: $HSW365
- Responsive interface with explicit production-integration boundaries

## Data and production boundaries

This GitHub build is intentionally frontend-first and stores workspace data in the browser's localStorage. Production features such as live MLS/property feeds, county/title records, authenticated accounts, shared database persistence, Stripe Checkout/webhooks, AI model APIs, email/SMS delivery, e-signature, buyer notifications and secure contract execution require a backend and provider credentials.

Never place API keys, payment secrets, MLS credentials, AI keys or other secrets in frontend HTML/JavaScript.

## Run locally

Open `index.html` in a browser. For deployment, publish the repository through GitHub Pages or serve it from Render/static hosting.

## Legal notice

FLIPIT is not a broker, attorney, title company, lender, MLS provider, or appraisal service. Calculations, buyer matches and templates are informational and must be independently verified and reviewed by qualified professionals.

## Offers & Mail

Open **Offers & Mail** to import saved deals, auction discovery results or county leads; enter independently verified assessment, ARV, expenses, liens, rent and financing; calculate scenarios; create a non-binding inquiry; import Contracts drafts; save a reusable investor return address; copy, print/PDF, or open an email draft. Local 30-day property source review reminders are not automated title searches. A sheriff judgment is not the purchase price and a county assessment is not an estimated profit.

### Postal setup (server only)

Deploy the Node backend and set these environment variables through your hosting provider's secret settings, never GitHub or browser code:

- `FLIPIT_POSTAL_ACCESS_TOKEN`: a unique random secret at least 32 characters; enter it in the app to authorize postal requests (not saved to storage). The client-side owner PIN is not server authentication.
- `USPS_CLIENT_ID` and `USPS_CLIENT_SECRET`: approved USPS developer application credentials from https://developers.usps.com/ for address standardization.
- `LOB_TEST_API_KEY`: test API key from https://dashboard.lob.com/; test submissions do not physically mail. Use fictional recipient data in test mode and review the generated PDF in the provider dashboard for print layout.
- Optional, after successful sandbox review and approval: `LOB_LIVE_API_KEY` and `FLIPIT_POSTAL_LIVE=true`. Enable billing with Lob, check current per-piece rates, and use provider account spending controls. The application defaults to test mode. Paid sends require explicit confirmation and the server token; do not expose that token to customers. This is an owner-only mailing integration, not per-user SaaS billing.

USPS provides address standardization; Lob prints and hands letters to USPS. First-Class and optional Certified Mail services are supported. In-app receipts are provider submissions, not proof of delivery. Refresh status to get the provider's current tracking information. No automatic/ bulk send. Send errors may be ambiguous; retry unchanged in the same page to reuse the request ID, or check the Lob dashboard before retrying after reload. All draft/body and addresses are reviewed by the sender; mail copies are processed by the provider. Do not use this to send binding contracts without independent legal review.

If using the static site, enter the HTTPS Node API origin under Settings > Data server. Do not enter tokens on an untrusted deployment.
