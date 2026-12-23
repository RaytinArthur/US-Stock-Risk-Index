# US Stock Risk Index

A live US equity market risk monitor built with **React 19**, **Vite 6**, **Tailwind CSS v4**, **Recharts**, and a **Vercel Serverless Function** (`/api/risk`).

## Verified Live Data Sources (v2.0)

All core indicators pull directly from official, free public market archives — **no API key required** for live operation and zero synthetic/flat fallback baselines:

| Indicator | Weight | Source | Frequency |
|---|---:|---|---|
| Cboe VIX (Fear Index) | 15% | Cboe Global Markets (`VIX_History.csv`) | Daily |
| VIX / VIX3M Term Structure | 10% | Cboe Global Markets (`VIX_History.csv` ÷ `VIX3M_History.csv`) | Daily |
| Cboe SKEW (Tail Risk) | 5% | Cboe Global Markets (`SKEW_History.csv`) | Daily |
| High Yield OAS | 15% | FRED `BAMLH0A0HYM2` (auto-falls back to live U.S. Treasury OFR Credit Stress if unreachable) | Daily |
| 10Y–2Y Treasury Spread | 15% | U.S. Dept. of the Treasury Daily Yield Curve CSV | Daily |
| 10Y TIPS Real Yield | 10% | U.S. Dept. of the Treasury Daily Real Yield Curve CSV | Daily |
| S&P 500 Shiller CAPE (PE10) | 15% | Robert Shiller S&P 500 Dataset (`datasets/s-and-p-500`) | Monthly |
| OFR Financial Stress Index | 15% | U.S. Treasury Office of Financial Research (`fsi.csv`) — replaces discontinued TED Spread | Daily |

Additional live context panels use **Cboe `SPX_History.csv`** (5Y overlay, 200D MA distance, 52W drawdown), the **U.S. Treasury full 1M–30Y Yield Curve**, **OFR 5-pillar stress breakdown**, and **NY Fed Reference Rates (SOFR & EFFR)**.

## Run Locally

**Prerequisites:** Node.js 18+

```bash
npm install
npm run dev
```

The Vite dev server mounts `/api/risk` locally using the exact same `api/risk.ts` handler used on Vercel.

## Build for Production

```bash
npm run build
npm run preview
```

## Vercel Deployment Notes

Zero environment variables are strictly required. For direct FRED JSON API access to `BAMLH0A0HYM2` (recommended), keep the optional server-side environment variable in **Vercel → Project Settings → Environment Variables**:

- `FRED_API_KEY` — optional server-side key for FRED (`BAMLH0A0HYM2`, plus backup for Treasury spreads). Never expose API keys via `VITE_*` variables.
