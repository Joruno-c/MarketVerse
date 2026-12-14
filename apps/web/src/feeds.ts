import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FeedName, Market, FxSnapshot, Quote, ConnectionStatus } from '@marketverse/shared'
import { materialize } from '@marketverse/market-engine'
import { observeAdjustedDaily, withAdjustedDaily } from './ChartData'

export type MarketState = {
  rows: Quote[]
  /** Rendering only. Never pass cached, missing rows to a portfolio valuation. */
  frozen?: Quote[]
  connection?: ConnectionStatus
  observedMinute?: number
  slots?: string[]
  expires?: number
  expected?: number
  error?: string
  retry?: number
  pending?: boolean
}
type States = Partial<Record<Market, MarketState>>
function updateMarket(prev: MarketState | undefined, next: MarketState): MarketState {
  const active = new Set(next.rows.map((q) => q.id))
  const frozen = prev ? [...prev.rows, ...(prev.frozen ?? [])].filter((q) => !active.has(q.id)) : []
  return {
    slots: prev?.slots,
    expected: prev?.expected,
    connection: 'Connected',
    ...next,
    rows: next.rows[0]?.mode === 'delayed' ? next.rows.map(withAdjustedDaily) : next.rows,
    observedMinute: Math.floor(Date.now() / 60_000),
    frozen: frozen.length ? frozen : undefined,
  }
}
function unchanged(old: MarketState | undefined, items: Quote[]) {
  return (
    !old?.error &&
    old?.observedMinute === Math.floor(Date.now() / 60_000) &&
    old.rows.length === items.length &&
    old.rows.every((r, i) => {
      const q = items[i]
      return (
        r.id === q.id &&
        r.timestamp === q.timestamp &&
        r.price === q.price &&
        Object.is(r.change, q.change) &&
        r.source === q.source &&
        r.mode === q.mode &&
        r.marketStatus === q.marketStatus &&
        r.splitFactor === q.splitFactor &&
        r.invalidMinute === q.invalidMinute &&
        Object.is(r.volume, q.volume) &&
        Object.is(r.turnover, q.turnover) &&
        Object.is(r.turnover24h, q.turnover24h) &&
        Object.is(r.vwap24h, q.vwap24h) &&
        JSON.stringify(r.recent) === JSON.stringify(q.recent) &&
        Object.is(r.absoluteChange, q.absoluteChange) &&
        Object.is(r.marketCap, q.marketCap) &&
        JSON.stringify(r.minutes) === JSON.stringify(q.minutes)
      )
    })
  )
}
const fallback = '本机行情网关不可用，请使用启动器重开服务'
async function query(m: FeedName, signal: AbortSignal) {
  const response = await fetch('/api/markets/' + m, {
    headers: { 'X-MarketVerse': '1' },
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(m === 'HK' || m === 'CN' ? 90000 : 25000),
    ]),
    cache: 'no-store',
    redirect: 'error',
    mode: 'same-origin',
  })
  const data = await response.json()
  if (!response.ok)
    throw new Error(data.error || fallback, {
      cause: { delay: data.retryAfterMs, stream: data.stream, code: data.code },
    })
  return data
}
function message(e: unknown) {
  return e instanceof Error && e.name === 'Error' ? e.message : fallback
}
function retryInfo(e: unknown) {
  return e instanceof Error
    ? (e.cause as { stream?: boolean; delay?: number; code?: string } | undefined)
    : undefined
}
export function useFeeds(real: boolean, market: Market, privateView = false) {
  const [markets, setMarkets] = useState<States>({})
  const [fx, setFx] = useState<FxSnapshot>()
  const [fxError, setError] = useState('')
  const [attempt, bump] = useState(0)
  const refresh = useCallback(() => bump((n) => n + 1), [])
  useEffect(() => {
    if (!real) return
    return observeAdjustedDaily(() =>
      setMarkets((prev) => {
        let next = prev
        for (const key of ['US', 'CN'] as const) {
          const state = prev[key]
          if (!state) continue
          const rows = state.rows.map(withAdjustedDaily)
          if (rows.some((q, i) => q !== state.rows[i]))
            next = { ...next, [key]: { ...state, rows } }
        }
        return next
      }),
    )
  }, [real])
  useEffect(() => {
    if (privateView) return
    if (!real) {
      setMarkets({})
      setError('')
      setFx(undefined)
      return
    }
    const ctrl = new AbortController()
    let timer: number
    async function run() {
      let delay = 1200
      try {
        const { rows, expected } = await query('CRYPTO', ctrl.signal)
        const items = materialize('CRYPTO', rows)
        if (!items.length) throw new Error('等待交易所报价')
        if (!ctrl.signal.aborted)
          setMarkets((prev) => {
            const old = prev.CRYPTO
            if (unchanged(old, items)) return prev
            return { ...prev, CRYPTO: updateMarket(old, { rows: items, expected }) }
          })
      } catch (e) {
        delay = Math.max(3000, Number(retryInfo(e)?.delay) || 0)
        if (!ctrl.signal.aborted)
          setMarkets((prev) => ({
            ...prev,
            CRYPTO: updateMarket(prev.CRYPTO, {
              rows: [],
              error: message(e),
              retry: delay,
              connection: navigator.onLine ? 'Reconnecting' : 'Offline',
            }),
          }))
      }
      if (!ctrl.signal.aborted)
        timer = window.setTimeout(run, document.hidden ? Math.max(delay, 10000) : delay)
    }
    void run()
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [real, privateView])
  useEffect(() => {
    if (!real) return
    const ctrl = new AbortController()
    function update() {
      query('FX', ctrl.signal)
        .then((data) => {
          if (!ctrl.signal.aborted) {
            setFx(data)
            setError('')
          }
        })
        .catch((e) => {
          if (!ctrl.signal.aborted) {
            setError(message(e))
            setFx(undefined)
          }
        })
    }
    update()
    const timer = setInterval(update, 30 * 60000)
    return () => {
      ctrl.abort()
      clearInterval(timer)
    }
  }, [real, attempt])
  const [streamUS, subscribeUS] = useState(false)
  useEffect(() => {
    if (!real) subscribeUS(false)
  }, [real])
  const subscribed = market === 'US' && streamUS
  useEffect(() => {
    if (!real || privateView || market === 'CRYPTO' || subscribed) return
    const ctrl = new AbortController()
    setMarkets((prev) => ({
      ...prev,
      [market]: { ...prev[market], rows: prev[market]?.rows ?? [], pending: true },
    }))
    query(market, ctrl.signal)
      .then(({ rows, expected, slots, expires }) => {
        const items = materialize(market, rows)
        if (!items.length) throw new Error('没有可用报价')
        if (ctrl.signal.aborted) return
        if (market === 'US' && items[0].mode === 'live') subscribeUS(true)
        setMarkets((prev) => ({
          ...prev,
          [market]: updateMarket(prev[market], {
            rows: items,
            expected,
            slots,
            expires: expires ?? Date.now() + 900000,
          }),
        }))
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return
        const info = retryInfo(e)
        if (info?.stream && info.code !== 'unconfigured') subscribeUS(true)
        setMarkets((prev) => ({
          ...prev,
          [market]: updateMarket(prev[market], {
            rows: [],
            error: message(e),
            retry: info?.delay,
            connection:
              info?.stream && info.code !== 'unconfigured' && navigator.onLine
                ? 'Reconnecting'
                : 'Offline',
          }),
        }))
      })
    return () => {
      ctrl.abort()
      setMarkets((prev) =>
        prev[market]?.pending ? { ...prev, [market]: { ...prev[market], pending: false } } : prev,
      )
    }
  }, [real, privateView, market, attempt, subscribed])
  // Only subscribe after an explicit visit to the US market opted this session into its live feed.
  useEffect(() => {
    if (!real || privateView || !streamUS) return
    const ctrl = new AbortController()
    let timer: number
    async function poll() {
      let delay = 1200
      try {
        const { rows, slots, expected, expires } = await query('US', ctrl.signal)
        const items = materialize('US', rows)
        if (!items.length) throw new Error('等待美股报价')
        if (ctrl.signal.aborted) return
        if (items[0].mode !== 'live') subscribeUS(false)
        setMarkets((prev) => {
          if (unchanged(prev.US, items)) return prev
          return { ...prev, US: updateMarket(prev.US, { rows: items, slots, expected, expires }) }
        })
      } catch (e) {
        if (ctrl.signal.aborted) return
        const info = retryInfo(e)
        delay = Math.max(3000, info?.delay ?? 0)
        if (info?.code === 'unconfigured') subscribeUS(false)
        setMarkets((prev) => ({
          ...prev,
          US: updateMarket(prev.US, {
            rows: [],
            error: message(e),
            retry: delay,
            connection:
              navigator.onLine && info?.code !== 'unconfigured' ? 'Reconnecting' : 'Offline',
          }),
        }))
      }
      if (!ctrl.signal.aborted)
        timer = window.setTimeout(poll, document.hidden ? Math.max(delay, 10000) : delay)
    }
    timer = window.setTimeout(poll, 1200)
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [real, privateView, streamUS])
  useEffect(() => {
    if (!real) return
    function expire() {
      setMarkets((prev) => {
        let next = prev
        for (const key of ['US', 'HK', 'CN'] as const) {
          const state = prev[key]
          if (
            state?.expires &&
            state.expires <= Date.now() &&
            !state.pending &&
            state.rows[0]?.mode !== 'live'
          ) {
            next = {
              ...next,
              [key]: updateMarket(state, {
                rows: [],
                error: '股票快照已过期，请打开行情与外汇刷新。',
                connection: 'Offline',
              }),
            }
          }
        }
        return next
      })
    }
    const timer = setInterval(expire, 5000)
    document.addEventListener('visibilitychange', expire)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', expire)
    }
  }, [real])
  const data = useMemo(() => Object.values(markets).flatMap((v) => v.rows), [markets])
  return { data, markets, fx, fxError, refresh }
}
