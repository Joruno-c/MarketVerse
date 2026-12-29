import { create } from 'zustand'
import { phoneBuild } from './phone/runtime'
import { persist } from 'zustand/middleware'
import type { Market, Quote } from '@marketverse/shared'
import { alertKey, restoreRules } from './quoteMonitor'
export const cities: Record<Market, [string, string, string]> = {
  US: ['美股', '美股之城', 'American City'],
  HK: ['港股', '维港之城', 'Harbour City'],
  CN: ['A 股', '龙腾之城', 'Dragon City'],
  CRYPTO: ['加密资产', '加密之城', 'Crypto City'],
}
export const markets = Object.keys(cities) as Market[]
export const money = (n: number) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits:
      n >= 1 ? 2 : Math.min(12, Math.max(4, 3 - Math.floor(Math.log10(Math.abs(n) || 1)))),
  })
export const pct = (n: number) =>
  !Number.isFinite(n) ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'
export const compact = (n: number) =>
  n >= 1e12
    ? (n / 1e12).toFixed(2) + ' 万亿'
    : n >= 1e8
      ? (n / 1e8).toFixed(2) + ' 亿'
      : n >= 10000
        ? (n / 10000).toFixed(2) + ' 万'
        : money(n)
export const sign = (n: number) => (n > 0 ? 'up' : n < 0 ? 'down' : '')
export const unit = (q: Quote) => ({ USD: '$', CNY: '¥', HKD: 'HK$' })[q.currency]
type Settings = {
  renderer: 'auto' | 'cpu' | 'webgl'
  day: boolean
  reverse: boolean
  high: boolean
  longTerm: boolean
  labels: boolean
  streetSites: boolean
  adaptive: boolean
  autoEvents: boolean
  autoFilings: boolean
  structure: number
  crowd: number
  labelLimit: number
  reduced: boolean
  stars: string[]
}
export const usePrefs = create<Settings & { set: (patch: Partial<Settings>) => void }>()(
  persist(
    (set, get) => ({
      renderer: phoneBuild ? 'cpu' : 'auto',
      day: false,
      reverse: false,
      high: !phoneBuild,
      longTerm: false,
      adaptive: true,
      autoEvents: false,
      autoFilings: false,
      structure: 0.6,
      crowd: phoneBuild ? 1 : 2,
      labelLimit: phoneBuild ? 6 : 10,
      labels: true,
      streetSites: false,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      stars: [],
      set: (patch) => {
        // The atlas uses the same favorites even when the main view is unmounted.
        if (patch.stars && patch.stars.length < get().stars.length) {
          try {
            const saved = localStorage.getItem(alertKey)
            if (saved)
              localStorage.setItem(alertKey, JSON.stringify(restoreRules(saved, patch.stars)))
          } catch {
            // The active monitor also reports write failures to its settings panel.
          }
        }
        set(patch)
      },
    }),
    { name: 'marketverse-settings' },
  ),
)
