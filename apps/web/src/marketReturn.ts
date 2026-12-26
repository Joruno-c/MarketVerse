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
  tableOpen: boolean
  table?: TablePoint
}
type State = { mvEntry?: unknown } | null
export function taggedState(state: unknown, id: string) {
  return { ...(typeof state === 'object' && state !== null ? state : {}), mvEntry: id }
}
export class ReturnStack {
  private records = new Map<string, { hash: string; point: ReturnPoint }>()
  private origins = new Map<string, string>()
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
  visit(id: string, from: string) {
    if (!this.records.has(from)) return
    this.origins.set(id, from)
    if (this.origins.size > this.limit) this.origins.delete(this.origins.keys().next().value!)
  }
  origin(state: State, hash: string) {
    if (!/^#landmarks(?:-(US|HK|CN))?$/.test(hash)) return
    const id = state?.mvEntry
    const from = typeof id === 'string' ? this.origins.get(id) : undefined
    if (from && this.records.has(from)) return from
  }
}
const visits = new ReturnStack()
export function currentVisit() {
  const saved = visits.read(history.state, location.hash)
  return { id: saved ? String(history.state.mvEntry) : crypto.randomUUID(), saved }
}
function notifyRoute() {
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
export function openLandmarks(market: Market, id: string, point?: ReturnPoint) {
  const token = crypto.randomUUID()
  if (point) {
    visits.save(id, location.hash, point)
    history.replaceState(taggedState(history.state, id), '')
    visits.visit(token, id)
  }
  history.pushState(
    taggedState(null, token),
    '',
    '#landmarks-' + (market === 'CRYPTO' ? 'US' : market),
  )
  notifyRoute()
}
export function switchLandmarks(market: Market) {
  const hash = '#landmarks-' + market
  if (location.hash === hash) return
  // A tab switch keeps the same verified origin one entry back.
  history.replaceState(history.state, '', hash)
  notifyRoute()
}
export function leaveLandmarks() {
  if (visits.origin(history.state, location.hash)) history.back()
  else location.hash = ''
}
