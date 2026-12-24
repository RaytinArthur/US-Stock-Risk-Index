# Anchor Needle Index (ANIX) · 定海神针指数

A live US equity market timing & risk monitor (**Anchor Needle Index / ANIX / 定海神针指数**) built with **React 19**, **Vite 6**, **Tailwind CSS v4**, **Recharts**, and a **Vercel Serverless Function** (`/api/risk`).

## Verified Live Data Sources (v3.0 Normalized Scale)

The headline **0–100 Anchor Needle Index (ANIX)** blends three real-time dimensions — **S&P 500 Price Drawdown & RSI Oversold (48%)**, **Options Panic & Term Slope (40%)**, and **U.S. Treasury OFR Financial Stress (12%)** — while displaying slow valuation/macro series (`Shiller CAPE`, `10Y–2Y`, `10Y TIPS`, `HY OAS`, `SKEW`) separately as reference context:

- **`0–20`**: Extreme Froth / Escape Top (e.g. Jan 2018 parabolic top = `12`)
- **`20–40`**: Overheated / Caution — avoid chasing highs (e.g. Nov 2021 top = `27`, Jul 2024 top = `28`)
- **`40–70`**: Normal Everyday Range (mostly `40–60`)
- **`70–80`**: Pullback / Start Scaling In (e.g. Oct 2023 = `70`, Mar 2026 = `76`)
- **`80+`**: Once-Every-1–2-Years Extreme Panic / Prime Dip-Buy (Oct 2022 bear bottom = `83`, Dec 2018 = `86`, Apr 2025 tariff crash = `90`, Mar 2020 COVID crash = `98`)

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
