import type { Market } from '@marketverse/shared'
import type { AssetSheet } from './Controls'
import type { Order } from './world/mapModel'

export type TablePoint = {
  query: string
  scope: '全部' | '有报价' | '缺价' | '自选'
  sector: string
  order: Order
  at: number
  facet: string
  scrollTop: number
}
export type ReturnPoint = {
  market: Market
  real: boolean
  roam: boolean
  panel: boolean
  selected: string
  sector: string
  filter: string
  cap: boolean
  focused: boolean
  sheet: AssetSheet
  expanded?: boolean
  tableOpen: boolean
  table?: TablePoint
}
type State = { mvEntry?: unknown } | null
type StockMarket = Exclude<Market, 'CRYPTO'>
export type LandmarkPoint = {
  market: StockMarket
  id: string
  symbol: string
  query: string
  theme: string
  size: number
  page: number
  companies: boolean
  edition: 'all' | 'both' | 'single'
  businessId?: string
  focused: boolean
  day: boolean
  labels: boolean
  info: boolean
  listTop: number
  detailTop: number
}

// A trip to the stock table keeps its two neighbouring history entries
// separate from the trading desk which originally opened the city. Never
// write symbols, searches or layout preferences into a URL/history.state.
type Trip = { to: string; point: LandmarkPoint } | { id: string; market: StockMarket }
export class LandmarkTrips {
  private points = new Map<string, Trip>()
  constructor(private readonly limit = 12) {}
  set(from: string, to: string, point: LandmarkPoint) {
    this.store(from, { to, point })
  }
  aim(from: string, market: StockMarket, id: string) {
    this.store(from, { market, id })
  }
  target(state: State, hash: string) {
    const key = state?.mvEntry
    const aim = typeof key === 'string' ? this.points.get(key) : undefined
    if (aim && 'id' in aim && hash === '#landmarks-' + aim.market) return aim.id
  }
  private store(from: string, trip: Trip) {
    this.points.delete(from)
    this.points.set(from, trip)
    if (this.points.size > this.limit) this.points.delete(this.points.keys().next().value!)
  }
  forget(state: State) {
    if (typeof state?.mvEntry === 'string') this.points.delete(state.mvEntry)
  }
  city(state: State, hash: string) {
    const from = state?.mvEntry
    if (typeof from !== 'string') return
    const saved = this.points.get(from)
    const view = saved && 'point' in saved ? saved.point : undefined
    if (
      view &&
      (hash === '#landmarks-' + view.market || (hash === '#landmarks' && view.market === 'US'))
    )
      return view
  }
  lookup(state: State, hash: string) {
    const token = state?.mvEntry
    if (typeof token !== 'string') return
    for (const trip of this.points.values()) {
      if ('to' in trip && trip.to === token && hash === '#stocks-' + trip.point.market)
        return trip.point
    }
  }
}
const trips = new LandmarkTrips()

export function landmarkEntry() {
  const token = history.state?.mvEntry
  return {
    view: trips.city(history.state, location.hash),
    target:
      trips.target(history.state, location.hash) ?? visits.target(history.state, location.hash),
    key: typeof token === 'string' ? token : crypto.randomUUID(),
  }
}
export function lookupFromLandmarks(key: string, point: LandmarkPoint) {
  if (
    location.hash !== '#landmarks-' + point.market &&
    !(point.market === 'US' && location.hash === '#landmarks')
  )
    return
  const dest = crypto.randomUUID()
  trips.set(key, dest, point)
  history.replaceState(taggedState(history.state, key), '')
  history.pushState(taggedState(null, dest), '', '#stocks-' + point.market)
  notifyRoute()
}
export function returnToLandmark() {
  if (!trips.lookup(history.state, location.hash)) return false
  history.back()
  return true
}
export function taggedState(state: unknown, id: string) {
  return { ...(typeof state === 'object' && state !== null ? state : {}), mvEntry: id }
}
export class ReturnStack {
  private records = new Map<string, { hash: string; point: ReturnPoint }>()
  private origins = new Map<string, { from: string; target?: string; market: Market }>()
  constructor(private limit = 12) {}
  save(id: string, hash: string, point: ReturnPoint) {
    if (hash !== '' && !/^#stocks-(US|HK|CN)$/.test(hash)) return
    this.records.delete(id)
    this.records.set(id, { hash, point })
    if (this.records.size > this.limit) this.records.delete(this.records.keys().next().value!)
  }
  read(state: State, hash: string) {
    const id = state?.mvEntry
    const visit = typeof id === 'string' ? this.records.get(id) : undefined
    if (visit?.hash === hash) return visit.point
  }
  visit(id: string, from: string, target?: string, market?: Market) {
    const origin = this.records.get(from)
    if (!origin) return
    this.origins.set(id, { from, target, market: market ?? origin.point.market })
    if (this.origins.size > this.limit) this.origins.delete(this.origins.keys().next().value!)
  }
  origin(state: State, hash: string) {
    if (!/^#landmarks(?:-(US|HK|CN))?$/.test(hash)) return
    const id = state?.mvEntry
    const from = typeof id === 'string' ? this.origins.get(id)?.from : undefined
    if (from && this.records.has(from)) return from
  }
  target(state: State, hash: string) {
    const from = this.origin(state, hash)
    const id = state?.mvEntry
    if (!from || typeof id !== 'string' || hash !== '#landmarks-' + this.origins.get(id)?.market)
      return
    return this.origins.get(id)?.target
  }
  clearTarget(state: State) {
    const id = state?.mvEntry
    if (typeof id === 'string') {
      const visit = this.origins.get(id)
      if (visit) delete visit.target
    }
  }
}
const visits = new ReturnStack()
export function currentVisit() {
  const saved = visits.read(history.state, location.hash)
  const lookup = trips.lookup(history.state, location.hash)
  return {
    id: saved || lookup ? String(history.state.mvEntry) : crypto.randomUUID(),
    saved,
    lookup,
  }
}
function notifyRoute() {
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
export function openLandmarks(market: Market, id: string, point?: ReturnPoint, target?: string) {
  const token = crypto.randomUUID()
  if (point) {
    visits.save(id, location.hash, point)
    history.replaceState(taggedState(history.state, id), '')
    visits.visit(token, id, target, market)
  }
  history.pushState(
    taggedState(null, token),
    '',
    '#landmarks-' + (market === 'CRYPTO' ? 'US' : market),
  )
  notifyRoute()
}
// Preserve the desk's Back entry on a guided visit to another city. The
// target stays in memory, with the same lifetime as its parent navigation.
export function aimLandmark(key: string, market: StockMarket, id: string) {
  if (!/^#landmarks(?:-(US|CN|HK))?$/.test(location.hash)) return
  visits.clearTarget(history.state)
  trips.aim(key, market, id)
  history.replaceState(taggedState(history.state, key), '', '#landmarks-' + market)
  notifyRoute()
}
export function switchLandmarks(market: Market) {
  const hash = '#landmarks-' + market
  if (location.hash === hash) return
  trips.forget(history.state)
  visits.clearTarget(history.state)
  // A tab switch keeps the same verified origin one entry back.
  history.replaceState(history.state, '', hash)
  notifyRoute()
}
export function leaveLandmarks() {
  if (visits.origin(history.state, location.hash)) history.back()
  else location.hash = ''
}
