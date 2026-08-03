/**
 * Price store — in-memory cache with timestamps
 * Prices are fetched periodically and cached for the API
 */

let priceCache = {};
let lastFetchTime = null;
let fetchErrors = {};

function updatePrices(prices) {
  priceCache = prices;
  lastFetchTime = new Date().toISOString();
  // Clear resolved errors
  Object.keys(prices).forEach(ticker => delete fetchErrors[ticker]);
}

function getPrices() {
  return priceCache;
}

function getPrice(ticker) {
  return priceCache[ticker] || null;
}

function getLastFetchTime() {
  return lastFetchTime;
}

function setFetchError(ticker, error) {
  fetchErrors[ticker] = { error, time: new Date().toISOString() };
}

function getErrors() {
  return fetchErrors;
}

module.exports = {
  updatePrices,
  getPrices,
  getPrice,
  getLastFetchTime,
  setFetchError,
  getErrors,
};