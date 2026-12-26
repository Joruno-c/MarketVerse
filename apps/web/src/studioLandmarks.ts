import { marketLayout } from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine'

// The interactive exercise and the study exporter use the same geometry.
// Bind exact exchange, instrument and currency even if the catalogue grows.
const listings = [
  'NASDAQ:stock:AAPL:USD',
  'NASDAQ:stock:NVDA:USD',
  'HKEX:stock:0700.HK:HKD',
  'SSE:stock:600519.SH:CNY',
]
const gallery = listings.map((id) => quotes.find((q) => q.id === id)!)
export const studioLandmarks = marketLayout(gallery).map((t, i) => ({
  ...t,
  x: (i % 2) - 1,
  z: Math.floor(i / 2) - 1,
  height: 5.2,
  width: 2.7,
  grade: 3,
  luxury: 0.7,
  changeMissing: true,
  change: 0,
  busy: 0,
}))
