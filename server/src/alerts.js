/**
 * Notification checker — compares current prices against add-to levels
 * Returns alerts when stocks enter buy zones
 */

const { ALL_STOCKS } = require('./portfolio');

// Track which stocks were recently alerted to avoid spamming
const alertCooldown = {}; // ticker -> last alert time
const COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4 hours

/**
 * Check all stocks against their add-to price levels
 * Returns array of alert objects for stocks at or below their add-to price
 */
function checkAlerts(prices) {
  const alerts = [];
  const now = Date.now();
  
  for (const stock of ALL_STOCKS) {
    const priceData = prices[stock.ticker];
    if (!priceData || !priceData.price) continue;
    
    const currentPrice = priceData.price;
    const addToPrice = stock.addToPrice;
    
    if (!addToPrice || addToPrice <= 0) continue;
    
    // Calculate proximity to add-to level
    const proximity = ((currentPrice - addToPrice) / addToPrice) * 100;
    
    let status = 'watch';
    if (currentPrice <= addToPrice) {
      status = 'buy';
    } else if (proximity <= 5) {
      status = 'near';
    }
    
    // Check cooldown for buy/near alerts
    if (status === 'buy' || status === 'near') {
      const lastAlert = alertCooldown[stock.ticker];
      if (lastAlert && (now - lastAlert) < COOLDOWN_MS) {
        continue; // Skip — still in cooldown
      }
      alertCooldown[stock.ticker] = now;
      
      alerts.push({
        ticker: stock.ticker,
        name: stock.name,
        nameJa: stock.nameJa,
        tier: stock.tier,
        currentPrice,
        addToPrice,
        analystTarget: stock.analystTarget,
        proximity: proximity.toFixed(1),
        status,
        message: status === 'buy'
          ? `🟢 BUY ZONE: ${stock.name} (${stock.ticker}) at ¥${currentPrice.toLocaleString()} — below add-to level of ¥${addToPrice.toLocaleString()}`
          : `🟡 NEAR BUY: ${stock.name} (${stock.ticker}) at ¥${currentPrice.toLocaleString()} — within ${proximity.toFixed(1)}% of add-to level ¥${addToPrice.toLocaleString()}`,
      });
    }
  }
  
  return alerts;
}

/**
 * Get status for all stocks (for dashboard display)
 */
function getStockStatuses(prices) {
  const statuses = [];
  
  for (const stock of ALL_STOCKS) {
    const priceData = prices[stock.ticker];
    const currentPrice = priceData?.price || null;
    
    let status = 'no-data';
    let proximity = null;
    let upsideToTarget = null;
    
    if (currentPrice) {
      if (currentPrice <= stock.addToPrice) {
        status = 'buy';
      } else {
        proximity = ((currentPrice - stock.addToPrice) / stock.addToPrice) * 100;
        if (proximity <= 5) {
          status = 'near';
        } else {
          status = 'watch';
        }
      }
      
      upsideToTarget = ((stock.analystTarget - currentPrice) / currentPrice) * 100;
    }
    
    statuses.push({
      ...stock,
      currentPrice,
      priceSource: priceData?.source || null,
      priceFetchedAt: priceData?.fetchedAt || null,
      previousClose: priceData?.previousClose || null,
      status,
      proximity: proximity !== null ? proximity.toFixed(1) : null,
      upsideToTarget: upsideToTarget !== null ? upsideToTarget.toFixed(1) : null,
      dayChange: priceData?.previousClose 
        ? (((currentPrice - priceData.previousClose) / priceData.previousClose) * 100).toFixed(2)
        : null,
    });
  }
  
  return statuses;
}

module.exports = { checkAlerts, getStockStatuses };