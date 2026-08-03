# Japan Portfolio Monitor

Live monitoring dashboard for a Japan equity portfolio built around the yen carry trade unwind thesis.

## Features

- 📊 Tracks 12 Japanese stocks across 4 tiers (megabanks, insurers, regional banks, yen strength beneficiaries)
- 💹 Live price data from Yahoo Finance (TSE-listed stocks)
- 🎯 Analyst target prices and add-to price levels for each stock
- 🟢 Color-coded status: BUY (at/below add level), NEAR (within 5%), WATCH (above)
- 📋 Portfolio allocation targets with 3-phase gradual build plan
- ⏰ Auto-refreshes every 15 minutes during TSE trading hours
- 🔔 Alert detection when stocks enter buy zones

## Quick Start

```bash
# Install all dependencies
npm run install:all

# Run dev mode (backend + frontend concurrent)
npm run dev

# Or run separately:
npm run dev:server   # API on :3001
npm run dev:client   # Vite dev on :5174
```

Open http://localhost:5174 for the dashboard.

## Architecture

- **Backend:** Node.js + Express, fetches prices from Yahoo Finance, caches in-memory, serves REST API
- **Frontend:** React + Vite, dark-themed dashboard with stock cards grouped by tier
- **Data:** Yahoo Finance API (free, covers all TSE tickers with ~15min delay)

## Portfolio Structure

| Tier | Target Weight | Stocks |
|---|---|---|
| Megabanks | 44.4% | SMFG, Mizuho, MUFG |
| Insurers | 22.2% | Tokio Marine, MS&AD, Sompo |
| Regional Banks | 16.7% | Chiba Bank, Aozora |
| Yen Strength | 16.7% | ANA, Seven & i, JAL, Tokyo Gas |

Each stock has:
- Target portfolio weight (hybrid allocation)
- Phase 1/2/3 build plan
- Analyst price target (consensus)
- Add-to price level (buy zone trigger)
- Dividend yield and total return estimate

## API Endpoints

- `GET /api/portfolio` — full portfolio config
- `GET /api/status` — all stocks with current prices and status
- `GET /api/prices` — raw cached prices
- `GET /api/alerts` — stocks currently in buy/near-buy zones
- `POST /api/refresh` — manually trigger price refresh