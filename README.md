# FlipFlow

A local arbitrage and flipping deal-tracker built for solo resellers sourcing underpriced local items (electronics, bikes, furniture, sneakers, clearance retail) and reselling quickly on OLX, Facebook Marketplace, and Instagram thrift pages.

- **Dark-mode default, mobile-first UI** with tabular monospace numbers (`₹` INR formatting via `en-IN`).
- **100% client-side, zero backend** — every calculation runs live and persists in `localStorage`.
- **Full data portability** — export/import complete JSON backups or auto-detected CSV files for Watchlist, Active Inventory, and Sold ledger.

## Features (4-Tab Single-Page Workflow)

### 1. Deal Evaluator
Evaluate any local listing before making an offer:
- **Inputs:** Item title, category (`Electronics`, `Bikes`, `Furniture`, `Sneakers`, `Retail Clearance`, `Other`), source platform (`OLX`, `FB Marketplace`, `Local Store`, `Offline`), asking price & negotiated target buy price, estimated market resale price, optional lowest current comp & average sold comp, repair/cleaning, pickup/fuel, packaging/shipping, platform/ad fee (%), condition (`Sealed`, `Mint`, `Good`, `Needs Minor Repair`), days live, and inspection notes.
- **Live Calculations:**
  - **Total Landed Cost** = Buy Price + Repair/Clean + Pickup/Fuel + Packaging/Ship + Platform Fee (`fee%` of Est. Resale)
  - **Net Profit (₹)** = Est. Resale − Total Landed Cost
  - **Net Margin (%)** = Net Profit ÷ Est. Resale
  - **ROI (%)** = Net Profit ÷ Total Landed Cost
  - **Velocity Score (1–100):** Weighted score across Category Demand (35 pts), Spread vs Comp (35 pts; high scores require ≥20–25% below comp), Condition & Logistics (20 pts), and Market Liquidity / Listing Age (10 pts), plus a seller desperation signal.
  - **Verdict Badge:**
    - `STRONG BUY` — ROI ≥ 25%, Net Profit ≥ ₹1,000, and Velocity Score ≥ 70
    - `NEGOTIATE DOWN` — computes the exact max offer price for 25% ROI (`floor(Resale / 1.25 − FixedExtra − PlatformFee)`) and flags if the ₹1,000 profit floor requires an even lower offer
    - `PASS — STALE RISK` — weak spread, excessive extra costs, or slow-moving bulky category
- **Outreach & Listing Tools:**
  - **One-Click Negotiation Message Generator:** 2 editable WhatsApp/OLX/FB buyer messages (Quick-Close and Value-Anchored) with copy-to-clipboard.
  - **One-Click Resale Listing Generator:** Platform-tuned SEO title, +8% haggle-room list price, bulleted highlights, trust-building description, and tags/hashtags for `OLX`, `FB Marketplace`, `Instagram`, and `Offline`.
- **Saved Deals & Workflow:** Bookmark deals to compare side-by-side, load **Strong Buy / Negotiate / Stale Risk** presets, or move a deal directly into **Active Inventory**.

### 2. Velocity Watchlist
Save high-demand product models you hunt repeatedly:
- Enter typical fast-sell resale price, target profit, estimated fees/pickup, and safety buffer (%).
- Auto-calculates **Max Buy Price** and implied ROI.
- One-tap **OLX** and **FB Marketplace** search links (optional city filter supported) and **Found One? Evaluate Deal** handoff to the Deal Evaluator.

### 3. Active Inventory & Stale-Stock Alerts
Track purchased items with purchase date, itemized cost, target/listed resale prices, and inline status (`Prep`, `Listed`, `Reserved`).
- **Auto Stale-Stock Timer** (calculated live from purchase date):
  - `0–7 days`: **Fresh** (Green)
  - `8–14 days`: **Price Drop Suggested** (Amber) — one-click −5% / −10% cut buttons
  - `15+ days`: **Liquidate Now** (Red) — fee-adjusted break-even exit price with one-click apply
- **Mark as Sold** modal transfers items directly into **Sold & P&L** with live profit, days-to-sell, and ₹/day preview.
- In-place **Copy Listing** modal for active items.

### 4. Sold & Cash-Flow P&L
Real-time cash-flow dashboard and searchable/sortable ledger:
- Total Cash Deployed, Cash Recovered (net & gross), Realized Net Profit, Average Days to Sell, and Best-Performing Category by **Profit per Day**.
- SVG cumulative profit chart, category Profit/Day ranking bars, platform breakdown, and **Relist** undo action.
- Ships with clearly labeled `SAMPLE` entries on first load (dates relative to today) that can be deleted in one click.

## Tech Stack
- **React 18** + **TypeScript**
- **Vite 6**
- **Tailwind CSS v4**
- **Lucide React** icons

## Local Development

```bash
npm install
npm run dev
```

Build and preview the production bundle:

```bash
npm run build
npm run preview
```

Typecheck only:

```bash
npm run typecheck
```

## Export / Import Data Formats
Open **Export / Import** in the header to:
- **Export Full Backup (JSON)** containing Watchlist, Active Inventory, Sold ledger, saved Evaluator drafts, city hint, and theme.
- **Import JSON** in **Merge** or **Replace All** mode.
- **Export / Import CSV** — imports auto-detect target tab from header columns:
  - Watchlist: `model,category,fastSellPrice,targetProfit,estimatedFees,safetyBufferPct,keywords,notes`
  - Inventory: `title,category,sourcePlatform,condition,purchaseDate,purchasePrice,repairCost,pickupCost,packagingCost,platformFeePct,totalCost,targetResalePrice,listedPrice,status,notes`
  - Sold: `title,category,sourcePlatform,sellPlatform,condition,purchaseDate,soldDate,totalCost,salePrice,sellingFees,netProceeds,netProfit,daysToSell,notes`

## Deployment
`vite.config.ts` uses relative asset paths (`base: './'`), so the static `dist/` build deploys cleanly anywhere:
- **GitHub Pages:** Upload `dist/` via GitHub Actions (`npm ci && npm run build`).
- **Vercel / Netlify / Cloudflare Pages:** Connect the repository with build command `npm run build` and output directory `dist`.

## License
MIT
