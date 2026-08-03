/**
 * Price fetcher — fetches live Japanese stock prices from Stooq
 * Stooq provides free EOD/delayed quotes for TSE-listed stocks
 * Format: https://stooq.com/q/l/?s=8306.jp&f=sd2t2ohlcv&h&e=csv
 */

const axios = require('axios');

const STOOQ_BASE = 'https://stooq.com/q/l';

/**
 * Fetch a single stock price from Stooq
 * Returns: { price, open, high, low, close, volume, date, time }
 */
async function fetchPriceStooq(ticker) {
  const symbol = `${ticker}.jp`;
  const url = `${STOOQ_BASE}/?s=${symbol}&f=sd2t2ohlcv&h&e=csv`;
  
  try {
    const resp = await axios.get(url, { timeout: 10000 });
    const lines = resp.data.trim().split('\n');
    if (lines.length < 2) return null;
    
    const header = lines[0].split(',');
    const values = lines[1].split(',');
    
    const data = {};
    header.forEach((key, i) => {
      data[key] = values[i];
    });
    
    // Stooq CSV columns: Symbol,Date,Time,Open,High,Low,Close,Volume
    const price = parseFloat(data.Close);
    if (isNaN(price) || price === 0) return null;
    
    return {
      ticker,
      price,
      open: parseFloat(data.Open) || null,
      high: parseFloat(data.High) || null,
      low: parseFloat(data.Low) || null,
      close: price,
      volume: parseInt(data.Volume) || 0,
      date: data.Date || null,
      time: data.Time || null,
      source: 'stooq',
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.error(`[stooq] Error fetching ${ticker}:`, err.message);
    return null;
  }
}

/**
 * Fetch prices for all tickers in parallel
 */
async function fetchAllPrices(tickers) {
  const results = await Promise.allSettled(
    tickers.map(t => fetchPriceStooq(t))
  );
  
  const prices = {};
  results.forEach((result, i) => {
    if (result.status === 'fulfilled' && result.value) {
      prices[tickers[i]] = result.value;
    }
  });
  
  return prices;
}

/**
 * Fallback: fetch from Yahoo Finance Japan via a simple quote endpoint
 * Yahoo Finance JP provides delayed quotes via: https://finance.yahoo.co.jp/quote/8306.T
 * We'll use the query API endpoint
 */
async function fetchPriceYahoo(ticker) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}.T?interval=1d&range=1d`;
  
  try {
    const resp = await axios.get(url, {
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
    });
    
    const result = resp.data?.chart?.result?.[0];
    if (!result) return null;
    
    const meta = result.meta;
    const regularPrice = meta.regularMarketPrice;
    if (!regularPrice) return null;
    
    const quotes = result.indicators?.quote?.[0];
    const lastIdx = quotes?.close?.length - 1;
    
    return {
      ticker,
      price: regularPrice,
      open: quotes?.open?.[lastIdx] || null,
      high: quotes?.high?.[lastIdx] || meta.regularMarketDayHigh || null,
      low: quotes?.low?.[lastIdx] || meta.regularMarketDayLow || null,
      close: regularPrice,
      volume: quotes?.volume?.[lastIdx] || 0,
      previousClose: meta.chartPreviousClose || meta.previousClose || null,
      date: new Date().toISOString().split('T')[0],
      source: 'yahoo',
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.error(`[yahoo] Error fetching ${ticker}:`, err.message);
    return null;
  }
}

/**
 * Fetch all prices with fallback
 * Try Stooq first, fall back to Yahoo Finance for any missing
 */
async function fetchAllPricesWithFallback(tickers) {
  // Try Stooq first
  const stooqPrices = await fetchAllPrices(tickers);
  
  // Find tickers that failed on Stooq
  const missing = tickers.filter(t => !stooqPrices[t]);
  
  if (missing.length > 0) {
    console.log(`[prices] Falling back to Yahoo for: ${missing.join(', ')}`);
    const yahooResults = await Promise.allSettled(
      missing.map(t => fetchPriceYahoo(t))
    );
    
    yahooResults.forEach((result, i) => {
      if (result.status === 'fulfilled' && result.value) {
        stooqPrices[missing[i]] = result.value;
      }
    });
  }
  
  return stooqPrices;
}

module.exports = {
  fetchPriceStooq,
  fetchPriceYahoo,
  fetchAllPrices,
  fetchAllPricesWithFallback,
};