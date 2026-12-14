import type { WorldItem } from '@marketverse/shared'
import { useEffect, useState } from 'react'
import { marketSession } from '@marketverse/market-engine'
const offset = 28800000,
  minute = 60000,
  day = 86400000

export function previousExpiry(item: WorldItem, now: number) {
  const q = item.cnPrevious
  if (
    !q ||
    item.quote ||
    item.market !== 'CN' ||
    item.kind !== 'stock' ||
    !['SSE', 'SZSE'].includes(item.exchange) ||
    item.currency !== 'CNY' ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    !Number.isFinite(now) ||
    q.date !== item.referenceShares?.date ||
    !/^\d{4}-\d\d-\d\d$/.test(q.date)
  )
    return
  const time = Date.parse(q.asOf),
    prior = Date.parse(q.date)
  const opening = Math.floor((now + offset) / day) * day + 60 * minute
  if (
    !Number.isFinite(prior) ||
    new Date(prior).toISOString().slice(0, 10) !== q.date ||
    prior >= opening - 60 * minute ||
    opening - prior > 16 * day ||
    !Number.isFinite(time) ||
    time < opening ||
    time > now ||
    now >= opening + 15 * minute ||
    marketSession('CN', opening + 60 * minute) !== 'Open' ||
    marketSession('CN', prior + 120 * minute) !== 'Open'
  )
    return
  for (let t = prior + day; t < opening - 60 * minute; t += day)
    if (marketSession('CN', t + 120 * minute) !== 'Closed') return
  return opening + 15 * minute
}

export function MainlandPrevious({ item }: { item: WorldItem }) {
  const [, update] = useState(0)
  const expires = previousExpiry(item, Date.now())
  useEffect(() => {
    if (!expires) return
    const timer = window.setTimeout(
      () => update((v) => v + 1),
      Math.max(0, expires - Date.now() + 20),
    )
    const wake = () => {
      if (!document.hidden) update((v) => v + 1)
    }
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [expires])
  if (!expires || !item.cnPrevious) return null
  const { date, price, asOf } = item.cnPrevious
  return (
    <aside className="at-disputed" data-testid="cn-previous">
      <strong>盘前核对 · 上一交易日</strong>
      <p>
        {date} · {price.toFixed(2)} CNY
      </p>
      <p>
        AlphaDojo 交易日资料与沪深盘前快照的前收字段一致。核对时间为北京时间{' '}
        {new Date(Date.parse(asOf) + offset).toISOString().slice(11, 19)}。复权口径未注明。
      </p>
      <p>仅供回看，不计入当前行情或持仓估值。</p>
    </aside>
  )
}
