import React, { useState, useEffect, useCallback } from 'react'

const API_BASE = '/api'

function App() {
  const [portfolio, setPortfolio] = useState(null)
  const [statusData, setStatusData] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchData = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true)
    try {
      const [portfolioRes, statusRes, alertsRes] = await Promise.all([
        fetch(`${API_BASE}/portfolio`),
        fetch(`${API_BASE}/status`),
        fetch(`${API_BASE}/alerts`),
      ])
      
      if (!portfolioRes.ok || !statusRes.ok) throw new Error('API error')
      
      setPortfolio(await portfolioRes.json())
      setStatusData(await statusRes.json())
      setAlerts((await alertsRes.json()).alerts || [])
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleRefresh = async () => {
    setLoading(true)
    try {
      await fetch(`${API_BASE}/refresh`, { method: 'POST' })
      await fetchData()
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData(true)
    // Auto-refresh every 5 minutes
    const interval = setInterval(() => fetchData(), 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [fetchData])

  if (error && !statusData) {
    return (
      <div className="app">
        <div style={{ textAlign: 'center', padding: '60px', color: '#ff6b6b' }}>
          <h2>Failed to load</h2>
          <p>{error}</p>
          <p style={{ marginTop: '16px', color: '#7a8aaa' }}>
            Make sure the backend server is running on port 3001
          </p>
        </div>
      </div>
    )
  }

  if (!portfolio || !statusData) {
    return (
      <div className="app">
        <div style={{ textAlign: 'center', padding: '60px', color: '#7a8aaa' }}>
          Loading portfolio data...
        </div>
      </div>
    )
  }

  const stocks = statusData.stocks || []
  const buyCount = stocks.filter(s => s.status === 'buy').length
  const nearCount = stocks.filter(s => s.status === 'near').length
  const watchCount = stocks.filter(s => s.status === 'watch').length
  const noDataCount = stocks.filter(s => s.status === 'no-data').length

  return (
    <div className="app">
      <div className="header">
        <div>
          <h1><span className="flag">🇯🇵</span> Japan Portfolio Monitor</h1>
          <div className="subtitle">
            Tracking {stocks.length} stocks · Gradual build strategy · Carry trade unwind thesis
          </div>
        </div>
        <div className="refresh-info">
          {statusData.lastFetch && (
            <span>Last update: {new Date(statusData.lastFetch).toLocaleTimeString('en-GB')}</span>
          )}
          <button 
            className={`refresh-btn ${loading ? 'loading' : ''}`} 
            onClick={handleRefresh}
            disabled={loading}
          >
            {loading ? 'Fetching...' : '🔄 Refresh Prices'}
          </button>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="alerts-container">
          {alerts.map((alert, i) => (
            <div key={i} className={`alert ${alert.status}`}>
              <span className="alert-text">{alert.message}</span>
              <span className="alert-time">{new Date().toLocaleTimeString('en-GB')}</span>
            </div>
          ))}
        </div>
      )}

      <div className="summary-bar">
        <div className="summary-card">
          <div className="label">Buy Zone</div>
          <div className="value green">{buyCount}</div>
        </div>
        <div className="summary-card">
          <div className="label">Near Buy</div>
          <div className="value yellow">{nearCount}</div>
        </div>
        <div className="summary-card">
          <div className="label">Watching</div>
          <div className="value" style={{ color: '#8aa4d0' }}>{watchCount}</div>
        </div>
        {noDataCount > 0 && (
          <div className="summary-card">
            <div className="label">No Data</div>
            <div className="value red">{noDataCount}</div>
          </div>
        )}
      </div>

      {portfolio.tiers.map((tier, ti) => {
        const tierStocks = stocks.filter(s => s.tier === tier.name)
        
        return (
          <div key={ti} className="tier">
            <div className="tier-header">
              <div>
                <div className="tier-title">
                  <h2>{tier.name}</h2>
                  <span className="ja">{tier.nameJa}</span>
                </div>
                <div className="tier-thesis">{tier.thesis}</div>
              </div>
              <span className="tier-weight">{tier.targetWeight}% target</span>
            </div>
            
            <div className="stock-grid">
              {tierStocks.map((stock, si) => (
                <StockCard key={si} stock={stock} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StockCard({ stock }) {
  const {
    name, nameJa, ticker, currentPrice, addToPrice, analystTarget,
    analystLow, analystHigh, analystMedian, analystConsensus,
    dividendYield, totalReturn, targetWeight, phase1Weight,
    status, proximity, upsideToTarget, dayChange, notes
  } = stock

  const getPhase = () => {
    if (phase1Weight > 0) return 'phase1'
    if (['8306', '9531'].includes(ticker)) return 'phase2'
    return 'phase3'
  }

  const phaseLabel = {
    phase1: 'Phase 1',
    phase2: 'Phase 2',
    phase3: 'Phase 3',
  }[getPhase()]

  // Calculate price bar position (0-100%)
  const minPrice = Math.min(addToPrice, analystLow) * 0.9
  const maxPrice = Math.max(analystHigh, analystTarget) * 1.05
  const range = maxPrice - minPrice
  
  const toPercent = (price) => {
    if (!price || range === 0) return 50
    return Math.max(0, Math.min(100, ((price - minPrice) / range) * 100))
  }

  const currentPct = currentPrice ? toPercent(currentPrice) : null
  const addToPct = toPercent(addToPrice)
  const targetPct = toPercent(analystTarget)

  return (
    <div className={`stock-card status-${status}`}>
      <div className="stock-card-header">
        <div>
          <div className="stock-name">
            {name}
            <span className="ja">{nameJa}</span>
          </div>
          <div style={{ marginTop: '4px' }}>
            <span className="stock-ticker">{ticker}.T</span>
            <span className={`phase-badge ${getPhase()}`}>{phaseLabel}</span>
          </div>
        </div>
        <span className={`status-badge ${status}`}>
          {status === 'buy' ? 'BUY' : status === 'near' ? 'NEAR' : status === 'watch' ? 'WATCH' : 'NO DATA'}
        </span>
      </div>

      <div className="price-row">
        <span className="price-label">Current Price</span>
        <span className="price-value">
          {currentPrice ? `¥${currentPrice.toLocaleString()}` : '—'}
          {dayChange && (
            <span className={`day-change ${dayChange >= 0 ? 'positive' : 'negative'}`}>
              {dayChange >= 0 ? '+' : ''}{dayChange}%
            </span>
          )}
        </span>
      </div>

      {currentPrice && (
        <div className="price-bar">
          <div className="price-bar-zone-buy" style={{ width: `${addToPct}%` }} />
          <div className="price-bar-zone-target" style={{ left: `${targetPct}%`, right: 0 }} />
          <div 
            className="price-bar-fill" 
            style={{ 
              width: `${currentPct}%`,
              background: status === 'buy' ? '#3ecf8e' : status === 'near' ? '#f5c518' : '#4a6fa5'
            }} 
          />
          <div className="price-bar-marker" style={{ left: `${currentPct}%` }} />
        </div>
      )}

      <div className="price-bar-labels">
        <span>¥{Math.min(addToPrice, analystLow).toLocaleString()}</span>
        <span style={{ color: '#3ecf8e' }}>Add: ¥{addToPrice.toLocaleString()}</span>
        <span style={{ color: '#8aa4d0' }}>Target: ¥{analystTarget.toLocaleString()}</span>
        <span>¥{Math.max(analystHigh, analystTarget).toLocaleString()}</span>
      </div>

      <div className="stock-details">
        <div className="detail-row">
          <span className="detail-label">Target Weight</span>
          <span className="detail-value">{targetWeight}%</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Analyst Consensus</span>
          <span className="detail-value">{analystConsensus}</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Analyst Median</span>
          <span className="detail-value">¥{analystMedian.toLocaleString()}</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Analyst Range</span>
          <span className="detail-value">
            ¥{analystLow.toLocaleString()} – ¥{analystHigh.toLocaleString()}
          </span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Dividend Yield</span>
          <span className="detail-value">{dividendYield}%</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Total Return</span>
          <span className="detail-value" style={{ color: totalReturn > 5 ? '#3ecf8e' : totalReturn > 0 ? '#f5c518' : '#ff6b6b' }}>
            {totalReturn > 0 ? '+' : ''}{totalReturn}%
          </span>
        </div>
        {proximity !== null && (
          <div className="detail-row">
            <span className="detail-label">Distance to Add Level</span>
            <span className="detail-value proximity">{proximity}%</span>
          </div>
        )}
        {upsideToTarget !== null && (
          <div className="detail-row">
            <span className="detail-label">Upside to Target</span>
            <span className="detail-value upside">
              {upsideToTarget > 0 ? '+' : ''}{upsideToTarget}%
            </span>
          </div>
        )}
      </div>

      {notes && (
        <div className="stock-notes">{notes}</div>
      )}
    </div>
  )
}

export default App