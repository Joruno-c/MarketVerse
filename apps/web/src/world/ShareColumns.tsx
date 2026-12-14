import type { FilingCapitalReport, WorldItem } from '@marketverse/shared'
import { filingFilter, type PriceFilter } from './coverage'

export function shareMode(filter: PriceFilter) {
  if (filter === 'bseShares') return 'beijing'
  if (filingFilter(filter)) return 'report'
  if (filter === 'changed' || filter === 'comparable' || filter === 'referenceShares')
    return 'observed'
}
type Mode = NonNullable<ReturnType<typeof shareMode>>
export function ShareHeaders({ mode }: { mode: Mode }) {
  if (mode === 'beijing')
    return (
      <>
        <span>总股本（股）</span>
        <span>流通股本（股）</span>
        <span>流通占比</span>
      </>
    )
  return mode === 'report' ? (
    <>
      <span>已发行（股）</span>
      <span>发行在外（股）</span>
      <span>申报日</span>
    </>
  ) : (
    <>
      <span>参考股数</span>
      <span>前一交易日</span>
      <span>再前一日</span>
    </>
  )
}
const number = new Intl.NumberFormat('en-US')
export function tradablePercent(
  shares: Extract<NonNullable<WorldItem['referenceShares']>, { source: 'BSE' }>,
) {
  const { count, tradable } = shares
  if (
    !Number.isSafeInteger(count) ||
    !Number.isSafeInteger(tradable) ||
    tradable <= 0 ||
    tradable > count
  )
    return '—'
  const basisPoints = (BigInt(tradable) * 10000n + BigInt(count) / 2n) / BigInt(count)
  return (Number(basisPoints) / 100).toFixed(2) + '%'
}
function Quantity({
  quantity,
  note,
  highlight,
}: {
  quantity?: number
  note?: string
  highlight?: boolean
}) {
  if (quantity === undefined) return <span>—</span>
  const value = number.format(quantity)
  return (
    <span
      className={highlight ? 'at-different' : undefined}
      title={value + ' 股' + (note ? ' · ' + note : '')}
    >
      {value}
      {note && <small>{note}</small>}
    </span>
  )
}
export function ShareCells({
  mode,
  item,
  report,
}: {
  mode: Mode
  item: WorldItem
  report?: FilingCapitalReport
}) {
  if (mode === 'report')
    return (
      <>
        <Quantity quantity={report?.issued} note={report?.periodMonth} />
        <Quantity
          quantity={report?.outstanding}
          highlight={report?.issued !== report?.outstanding}
          note={report?.periodMonth}
        />
        <span>
          {report?.filed ?? '—'}
          <small>{report?.form}</small>
        </span>
      </>
    )
  const latest = item.referenceShares,
    [before, earlier] = latest?.previous ?? []
  if (mode === 'beijing' && latest?.source === 'BSE')
    return (
      <>
        <Quantity quantity={latest.count} note={latest.date} />
        <Quantity quantity={latest.tradable} />
        <span>{tradablePercent(latest)}</span>
      </>
    )
  return (
    <>
      <Quantity
        quantity={latest?.count}
        note={latest?.date}
        highlight={!!before && latest?.count !== before.count}
      />
      <Quantity
        quantity={before?.count}
        note={before?.date}
        highlight={!!earlier && before?.count !== earlier.count}
      />
      <Quantity quantity={earlier?.count} note={earlier?.date} />
    </>
  )
}
