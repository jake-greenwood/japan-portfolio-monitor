/**
 * Express API server for Japan Portfolio Monitor
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');

const { ALL_STOCKS, PORTFOLIO } = require('./portfolio');
const { fetchAllPricesWithFallback } = require('./priceFetcher');
const priceStore = require('./priceStore');
const { checkAlerts, getStockStatuses } = require('./alerts');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Serve static React build in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../../client/dist')));
}

// --- API Routes ---

/**
 * GET /api/portfolio — full portfolio config with tiers and target weights
 */
app.get('/api/portfolio', (req, res) => {
  res.json(PORTFOLIO);
});

/**
 * GET /api/prices — all current cached prices
 */
app.get('/api/prices', (req, res) => {
  res.json({
    prices: priceStore.getPrices(),
    lastFetch: priceStore.getLastFetchTime(),
    errors: priceStore.getErrors(),
  });
});

/**
 * GET /api/status — all stocks with current price, status, and metrics
 */
app.get('/api/status', (req, res) => {
  const prices = priceStore.getPrices();
  const statuses = getStockStatuses(prices);
  res.json({
    stocks: statuses,
    lastFetch: priceStore.getLastFetchTime(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/alerts — check for stocks in buy/near-buy zones
 */
app.get('/api/alerts', (req, res) => {
  const prices = priceStore.getPrices();
  const alerts = checkAlerts(prices);
  res.json({ alerts, timestamp: new Date().toISOString() });
});

/**
 * POST /api/refresh — manually trigger a price refresh
 */
app.post('/api/refresh', async (req, res) => {
  try {
    const tickers = ALL_STOCKS.map(s => s.ticker);
    const prices = await fetchAllPricesWithFallback(tickers);
    priceStore.updatePrices(prices);
    
    const fetched = Object.keys(prices).length;
    const failed = tickers.length - fetched;
    
    const alerts = checkAlerts(prices);
    
    res.json({
      success: true,
      fetched,
      failed,
      failedTickers: tickers.filter(t => !prices[t]),
      alerts,
      lastFetch: priceStore.getLastFetchTime(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Price fetching schedule ---
// Fetch every 15 minutes during TSE trading hours (9:00-15:00 JST, Mon-Fri)
// JST is UTC+9, so 9:00 JST = 00:00 UTC, 15:00 JST = 06:00 UTC
// Also fetch once pre-market (8:00 JST = 23:00 UTC previous day) and post-market (16:00 JST = 07:00 UTC)

cron.schedule('*/15 0-7 * * 1-5', async () => {
  console.log('[cron] Fetching prices (TSE trading hours)...');
  const tickers = ALL_STOCKS.map(s => s.ticker);
  const prices = await fetchAllPricesWithFallback(tickers);
  priceStore.updatePrices(prices);
  
  const alerts = checkAlerts(prices);
  if (alerts.length > 0) {
    console.log(`[alerts] ${alerts.length} stock(s) in buy/near-buy zone:`);
    alerts.forEach(a => console.log(`  ${a.message}`));
  }
}, {
  timezone: 'UTC',
});

// Initial fetch on startup
(async () => {
  console.log('[startup] Initial price fetch...');
  const tickers = ALL_STOCKS.map(s => s.ticker);
  const prices = await fetchAllPricesWithFallback(tickers);
  priceStore.updatePrices(prices);
  console.log(`[startup] Fetched ${Object.keys(prices).length}/${tickers.length} prices`);
  
  const alerts = checkAlerts(prices);
  if (alerts.length > 0) {
    console.log(`[startup] ${alerts.length} stock(s) in buy/near-buy zone:`);
    alerts.forEach(a => console.log(`  ${a.message}`));
  }
})();

// SPA fallback in production
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../../client/dist/index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`🇯🇵 Japan Portfolio Monitor API running on http://localhost:${PORT}`);
  console.log(`📊 Tracking ${ALL_STOCKS.length} stocks across ${PORTFOLIO.tiers.length} tiers`);
});