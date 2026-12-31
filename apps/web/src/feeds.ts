import { useEffect, useMemo, useRef, useState } from 'react'
import type { FeedName, Market, FxSnapshot } from '@marketverse/shared'
import { observeAdjustedDaily, withAdjustedDaily } from './ChartData'
import { receiveMarket } from './marketRefresh'
import { StreamActivity, nextLocalRead } from './feedCadence'
import { gatewayRead, phoneBuild } from './phone/runtime'
import {
  FeedError,
  type MarketState,
  expireMarket,
  failureMessage,
  gatewayFailure,
  readFx,
  readMarket,
  updateMarket,
} from './quoteState'

export type { MarketState } from './quoteState'
async function query(m: FeedName, signal: AbortSignal) {
  const response = await gatewayRead('/api/markets/' + m, {
    headers: { 'X-MarketVerse': '1' },
    signal:
      phoneBuild && m === 'CRYPTO'
        ? signal
        : AbortSignal.any([signal, AbortSignal.timeout(m === 'HK' || m === 'CN' ? 90000 : 25000)]),
    cache: 'no-store',
    redirect: 'error',
    mode: 'same-origin',
  })
  const data = await response.json()
  if (!response.ok) throw gatewayFailure(data)
  return data
}

function useMarket(market: Market, enabled: boolean, selected: boolean, paused: boolean) {
  const [state, setState] = useState<MarketState>()
  const [attempt, retry] = useState(0)
  const schedule = useRef({ at: 0, auto: false })
  const isCurrent = useRef(selected)
  const replan = useRef<(() => void) | undefined>(undefined)
  // Selecting another district never resets the existing stream or timer's
  // starting point. Watch alerts on previously opened markets stay active.
  useEffect(() => {
    isCurrent.current = selected
    replan.current?.()
  }, [selected])
  // Keep a single polling loop after the first explicit visit. A change of
  // source or subscription must not restart that loop or bypass a Retry-After.
  const streaming =
    market === 'CRYPTO'
      ? selected || !!state?.stream
      : state?.stream &&
        state.issue !== 'unconfigured' &&
        !(market === 'HK' && state.issue === 'unsupported')
  const active = enabled && !paused && (selected || !!streaming)
  useEffect(() => {
    if (!enabled) {
      schedule.current = { at: 0, auto: false }
      setState(undefined)
      return
    }
    if (!active) return
    const ctrl = new AbortController()
    let timer: number
    let live = market === 'CRYPTO' || schedule.current.auto
    let busy = false
    let completed = 0
    let activeThrough = 0
    const activity = new StreamActivity()
    // Keep a slower background cadence for watch alerts. On return, resume
    // from the last completion without bypassing the vendor's Retry-After.
    function plan() {
      clearTimeout(timer)
      if (!live || busy || ctrl.signal.aborted) return
      const now = Date.now()
      const due = nextLocalRead(
        completed,
        schedule.current.at,
        activeThrough,
        now,
        isCurrent.current,
        document.hidden,
      )
      timer = window.setTimeout(run, Math.max(0, due - now))
    }
    async function run() {
      if (busy || ctrl.signal.aborted) return
      if (schedule.current.at > Date.now()) return plan()
      busy = true
      activeThrough = 0
      const started = performance.now()
      try {
        const data = await query(market, ctrl.signal)
        if (ctrl.signal.aborted) return
        const now = Date.now()
        const next = readMarket(market, data, now)
        live = !!next.stream
        if (live && !phoneBuild)
          activeThrough = activity.read(next.rows, now, performance.now() - started)
        else activity.clear()
        schedule.current = { at: 0, auto: live }
        setState((prev) => receiveMarket(prev, next, now))
      } catch (error) {
        if (ctrl.signal.aborted) return
        activity.clear()
        const failure = error instanceof FeedError ? error : new FeedError('gateway')
        const stream =
          market === 'CRYPTO' ||
          (market === 'US' && (failure.stream ?? live)) ||
          (market === 'HK' &&
            (failure.hkVendor === 'live' ||
              failure.stream === true ||
              ((failure.hkVendor === undefined || failure.issue === 'gateway') && live)))
        live =
          stream &&
          (market === 'CRYPTO' ||
            (failure.issue !== 'unconfigured' &&
              !(market === 'HK' && failure.issue === 'unsupported')))
        const delay = live ? Math.max(3000, failure.delay ?? 0) : (failure.delay ?? 0)
        const now = Date.now()
        const until = delay ? now + delay : undefined
        schedule.current = { at: until ?? 0, auto: live }
        setState((prev) =>
          updateMarket(
            prev,
            {
              rows: [],
              stream,
              hkVendor: market === 'HK' ? (stream ? 'live' : failure.hkVendor) : undefined,
              hkProvider:
                market === 'HK' && stream
                  ? (failure.hkProvider ??
                    (failure.issue === 'gateway' ? prev?.hkProvider : undefined))
                  : undefined,
              error: failureMessage(market, failure),
              issue: failure.issue,
              retryAt: until,
              connection: live && navigator.onLine ? 'Reconnecting' : 'Offline',
            },
            now,
          ),
        )
      }
      busy = false
      completed = Date.now()
      plan()
    }
    const wait = schedule.current.at - Date.now()
    if (wait <= 0) {
      setState((prev) => ({ ...prev, rows: prev?.rows ?? [], pending: true }))
      void run()
    } else plan()
    replan.current = plan
    document.addEventListener('visibilitychange', plan)
    return () => {
      replan.current = undefined
      ctrl.abort()
      document.removeEventListener('visibilitychange', plan)
      clearTimeout(timer)
      setState((prev) => (prev?.pending ? { ...prev, pending: false } : prev))
    }
  }, [active, enabled, market, attempt])

  const expires = state?.expires
  useEffect(() => {
    if (!expires) return
    let timer: number
    const expire = () => {
      clearTimeout(timer)
      const now = Date.now()
      if (now < expires) {
        timer = window.setTimeout(expire, expires - now)
        return
      }
      setState((prev) => expireMarket(prev, now))
    }
    expire()
    document.addEventListener('visibilitychange', expire)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', expire)
    }
  }, [expires])
  useEffect(() => {
    if (!enabled || (market !== 'US' && market !== 'CN')) return
    return observeAdjustedDaily(() =>
      setState((prev) => {
        if (!prev) return prev
        const rows = prev.rows.map(withAdjustedDaily)
        return rows.some((q, i) => q !== prev.rows[i]) ? { ...prev, rows } : prev
      }),
    )
  }, [enabled, market])
  return { state, manual: active && !streaming, refresh: () => retry((n) => n + 1) }
}

type FxState = { fx?: FxSnapshot; fxPending?: boolean; fxError?: string; fxRetryAt?: number }

function useFx(enabled: boolean) {
  const [state, setState] = useState<FxState>({})
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!enabled) {
      setState({})
      return
    }
    const ctrl = new AbortController()
    let timer: number
    async function update() {
      setState((prev) => ({ ...prev, fxPending: true }))
      let delay = 30 * 60_000
      try {
        const fx = readFx(await query('FX', ctrl.signal), Date.now())
        if (ctrl.signal.aborted) return
        setState({ fx })
      } catch (error) {
        if (ctrl.signal.aborted) return
        const failure = error instanceof FeedError ? error : new FeedError('gateway')
        delay = Math.max(delay, failure.delay ?? 0)
        setState({
          fxError: failureMessage('FX', failure),
          fxRetryAt: failure.delay ? Date.now() + failure.delay : undefined,
        })
      }
      timer = window.setTimeout(update, delay)
    }
    void update()
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [enabled, attempt])
  return { ...state, refresh: () => retry((n) => n + 1) }
}

export function useFeeds(real: boolean, market: Market, privateView = false) {
  // Phone stocks come from explicit single-counter requests in the directory.
  // Close the public socket when leaving the crypto market on mobile.
  const desktop = real && !phoneBuild
  const { state: US, ...us } = useMarket('US', desktop, market === 'US', privateView)
  const { state: HK, ...hk } = useMarket('HK', desktop, market === 'HK', privateView)
  const { state: CN, ...cn } = useMarket('CN', desktop, market === 'CN', privateView)
  const { state: CRYPTO, ...crypto } = useMarket(
    'CRYPTO',
    real && (!phoneBuild || market === 'CRYPTO'),
    market === 'CRYPTO',
    privateView,
  )
  const markets = useMemo<Partial<Record<Market, MarketState>>>(
    () => ({
      ...(US && { US }),
      ...(HK && { HK }),
      ...(CN && { CN }),
      ...(CRYPTO && { CRYPTO }),
    }),
    [US, HK, CN, CRYPTO],
  )
  const usRows = US?.rows,
    hkRows = HK?.rows,
    cnRows = CN?.rows,
    coins = CRYPTO?.rows
  const data = useMemo(
    () => [usRows, hkRows, cnRows, coins].flatMap((rows) => rows ?? []),
    [usRows, hkRows, cnRows, coins],
  )
  const current = { US: us, HK: hk, CN: cn, CRYPTO: crypto }[market]
  const { refresh: refreshFx, ...fx } = useFx(real)
  function refresh() {
    const state = markets[market]
    if (current.manual && !state?.pending && (state?.retryAt ?? 0) <= Date.now()) current.refresh()
    if (!fx.fxPending && (fx.fxRetryAt ?? 0) <= Date.now()) refreshFx()
  }
  return { data, markets, ...fx, privateView, manual: current.manual, refresh }
}
