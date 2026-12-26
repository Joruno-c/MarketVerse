import { quotes } from '@marketverse/market-engine'
import {
  compareTimestamps,
  postSplitPrice,
  snapshotBasis,
  snapshotAttribution,
  type CitySnapshot,
  type Holding,
  type Portfolio,
  type Transaction,
} from '@marketverse/portfolio-engine'
import { makeSnapshotReader } from '@marketverse/storage'
import type { RecordPoint } from './annual'

const practice = '本地拆股演示'
const unavailable = (reason: string, events: Transaction[] = []) => ({
  ok: false as const,
  reason,
  events,
})

function original(p: Portfolio, point: RecordPoint) {
  if (!point.saved || point.saved.city !== p.id || point.live) return
  const matches = p.snapshots?.filter((s) => s.mode === point.saved?.mode && s.at === point.at)
  const row = matches?.[0]
  if (matches?.length === 1 && row && row.size === point.size && row.total === point.total)
    return row
}

function endpoint(s: CitySnapshot, h: Holding) {
  const q = h.quote
  const fxToBase = s.rates[q.currency]
  if (s.rates.USD !== 1 || fxToBase === undefined || !Number.isFinite(fxToBase) || fxToBase <= 0)
    return
  if (q.currency !== 'USD' && s.mode === 'market') {
    const d = s.fxDate
    if (
      !s.fxSource?.trim() ||
      !d ||
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      new Date(d).toISOString().slice(0, 10) !== d ||
      d > s.at.slice(0, 10)
    )
      return
  }
  if (
    !q.source.trim() ||
    !(s.mode === 'demo' ? q.mode === 'demo' : q.mode === 'delayed' || q.mode === 'live') ||
    !Number.isFinite(Date.parse(q.timestamp)) ||
    q.kind === 'cash'
  )
    return
  return {
    at: s.at,
    mode: s.mode,
    quote: q,
    quantity: h.quantity,
    price: q.price,
    fxToBase,
    value: h.value,
    fxSource: q.currency === 'USD' ? '美元本位' : s.mode === 'demo' ? '模拟汇率' : s.fxSource,
    fxDate: q.currency === 'USD' || s.mode === 'demo' ? undefined : s.fxDate,
  }
}

/** Re-read each recorded prefix. The annual view's summary deliberately
 * lacks the rates and cannot serve as evidence of a conversion. */
export function snapshotPair(
  p: Portfolio,
  first: RecordPoint | undefined,
  last: RecordPoint | undefined,
  id: string,
) {
  try {
    if (!first || !last || first.live || last.live)
      return unavailable('请选择两张已保存的快照，本次估值和成本回放不能参与。')
    const a = original(p, first),
      b = original(p, last)
    if (!a || !b || a.mode !== b.mode)
      return unavailable('找不到同一城市、同一估值模式的两张已保存快照。')
    if (compareTimestamps(a.at, b.at) >= 0 || a.size > b.size)
      return unavailable('起点须早于终点，且流水不能倒退。')
    if (id === 'cash' || !id) return unavailable('请选择一栋非现金持仓楼。')
    if (
      p.transactions.slice(0, a.size).some((t) => compareTimestamps(t.timestamp, a.at) > 0) ||
      p.transactions.slice(a.size, b.size).some((t) => compareTimestamps(t.timestamp, b.at) > 0)
    )
      return unavailable('流水晚于存档时间，无法确认两端持仓。')
    const read = makeSnapshotReader(p, quotes)
    const holding = (s: CitySnapshot) => read(s).holdings.find((h) => h.quote.id === id)
    const x = holding(a),
      y = holding(b)
    const added = p.transactions.slice(a.size, b.size)
    const events = added
      .filter((t) => t.assetId === id && ['buy', 'sell', 'set', 'split'].includes(t.type))
      .sort((a, b) => compareTimestamps(a.timestamp, b.timestamp))
    if (!x && !y) return unavailable('两端都没有这项持仓。')
    // A newly recorded trade can predate the first snapshot. Its insertion
    // alone does not prove that the position opened or closed in this period.
    if (
      events.some(
        (t) =>
          compareTimestamps(t.timestamp, a.at) <= 0 || compareTimestamps(t.timestamp, b.at) > 0,
      )
    )
      return unavailable('区间内有跨期补录，数量或拆股口径待核。', events)
    if (!x || !y)
      return unavailable(
        !x ? '区间内建仓，起点没有持仓价格。' : '区间内清仓，终点没有持仓价格。',
        events,
      )
    const start = endpoint(a, x),
      end = endpoint(b, y)
    if (!start || !end) return unavailable('缺少可靠的单价、报价时间或汇率依据。')
    const q = x.quote,
      r = y.quote
    if (
      q.market !== r.market ||
      q.kind !== r.kind ||
      q.exchange !== r.exchange ||
      q.currency !== r.currency ||
      q.mode !== r.mode ||
      start.fxSource !== end.fxSource
    )
      return unavailable('两端挂牌、行情模式或汇率来源不同。')
    if (
      a.mode === 'market' &&
      (compareTimestamps(q.timestamp, r.timestamp) > 0 ||
        (start.fxDate && end.fxDate && start.fxDate > end.fxDate))
    )
      return unavailable('报价或汇率时间倒退，无法分解。')
    const earlier = p.transactions
      .slice(0, a.size)
      .filter((t) => t.assetId === id && t.type === 'split')
    const splits = events.filter((t) => t.type === 'split')
    const demo = a.mode === 'demo'
    if (
      earlier.some(
        (tx) =>
          tx.split?.mode !== a.mode ||
          (!demo &&
            (!postSplitPrice(q, q.currency, tx.timestamp) ||
              !postSplitPrice(r, r.currency, tx.timestamp))),
      )
    )
      return unavailable('拆股口径待核，缺少生效后的可核验报价。')
    const alreadyAdjusted = earlier.some((t) => !t.split?.quantityAdjusted)
    const localChange =
      demo &&
      splits.length > 0 &&
      r.source === practice &&
      quotes.some((item) => item.id === id && item.source === q.source)
    if (q.source !== r.source && !localChange)
      return unavailable('两张快照的报价来源不同，无法分解。')
    if (
      (q.source === practice && (!demo || !alreadyAdjusted)) ||
      (r.source === practice && (!demo || (!alreadyAdjusted && !splits.length))) ||
      (demo && splits.length && r.source !== practice)
    )
      return unavailable('拆股口径待核，模拟行情与本城事件不一致。')
    let basis
    try {
      basis = snapshotBasis(start, end, events)
    } catch {
      return unavailable('拆股口径待核，无法确认两端量价依据。', events)
    }
    const change = snapshotAttribution({ ...basis, fxToBase: start.fxToBase }, end)
    if (change.startValue !== x.value || change.endValue !== y.value)
      return unavailable('金额与快照估值不一致，拆股口径待核。')
    return { ok: true as const, start, end, basis, change, events }
  } catch {
    return unavailable('快照与流水、价格或汇率不一致，暂不能分解。')
  }
}
