import { useMemo } from 'react'
import { tableTrace } from './closingTrace'
import { ChevronRight, RefreshCw, Star } from 'lucide-react'
import type { Quote, RealPoint, WorldItem } from '@marketverse/shared'
import { BrandMark } from '../Controls'
import { cachedHistory, historyPath, stockHistoryStatus, stockDaySource } from '../ChartData'
import { compact, pct } from '../state'
import './quoteRow.css'

const day = (time: number) => new Date(time * 1000).toISOString().slice(0, 10)
function Trend({
  points,
  quote,
  compact = false,
}: {
  points: RealPoint[]
  quote: Quote
  compact?: boolean
}) {
  const status = stockHistoryStatus(quote.market, quote, points)
  const line = useMemo(() => tableTrace(quote, points), [quote, points])
  if (!line) return status?.separated ? <span className="stk-trail-gap">收盘记录不连续</span> : null
  const gap = !!status || line.trimmed
  const title = line.partial ? '历史收盘比较' : '收盘比较'
  const move = pct(line.relative)
  const range = day(line.previous.time).slice(5) + ' 至 ' + day(line.last.time).slice(5)
  const hint = (gap ? '日线有缺口 · ' : '') + '复权口径未列'
  const label =
    quote.symbol +
    ' · ' +
    line.count +
    ' 个连续收盘点，' +
    day(line.first.time) +
    ' 至 ' +
    day(line.last.time) +
    '。' +
    title +
    '，' +
    range +
    '，' +
    line.previous.value +
    ' → ' +
    line.last.value +
    ' ' +
    quote.currency +
    '，' +
    move +
    '。' +
    hint
  return (
    <span className={compact ? 'stk-trail' : 'phone-trend'} title={label} data-testid="table-trace">
      <svg viewBox="0 0 82 20" role="img" aria-label={label}>
        <line
          x1={2}
          y1={line.baseline}
          x2={78}
          y2={line.baseline}
          stroke="currentColor"
          strokeDasharray="2 3"
          opacity=".4"
        />
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={line.points}
          vectorEffect="non-scaling-stroke"
        />
        <circle cx={78} cy={line.endpoint} r={1.9} fill="currentColor" />
      </svg>
      <span aria-hidden>
        {title} <b>{move}</b>
        <small>
          {range} · {compact && !gap ? '复权未列' : hint}
        </small>
      </span>
    </span>
  )
}

// Both layouts use the exact quote's cached response. The comparison is
// explanatory only. It never fills an exchange change or enters rankings.
export function TableTrace({ quote, compact = false }: { quote: Quote; compact?: boolean }) {
  if (!stockDaySource(quote.source)) return null
  const points = cachedHistory(historyPath(quote, '1Y'))
  return points && points.length > 1 ? (
    <Trend points={points} quote={quote} compact={compact} />
  ) : null
}

type Props = {
  item: WorldItem
  selected: boolean
  quote?: Quote
  starred: boolean
  toggle: () => void
  busy: string
  refresh: () => void
  choose: (q: Quote) => void
  format: (price: number) => string
}

export function QuoteRow({
  item,
  selected,
  quote,
  starred,
  toggle,
  busy,
  refresh,
  choose,
  format,
}: Props) {
  if (item.kind !== 'stock') return null
  const working = busy === item.id
  return (
    <article className="phone-stock" data-selected={selected && !!quote}>
      <div>
        <button
          className="phone-fav"
          aria-pressed={starred}
          onClick={toggle}
          aria-label={(starred ? '取消自选 ' : '加入自选 ') + item.symbol}
        >
          <Star size={17} fill={starred ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className="phone-company"
          disabled={!quote && !!busy}
          aria-label={(quote ? '查看街区 ' : '查询日线 ') + item.symbol + ' ' + item.name}
          onClick={() => (quote ? choose(quote) : refresh())}
        >
          <BrandMark q={{ ...item, kind: 'stock' }} />
          <span>
            <b>{item.symbol}</b>
            <small>{item.name}</small>
          </span>
        </button>
        {quote ? (
          <button
            className="phone-price"
            onClick={() => choose(quote)}
            aria-label={'查看 ' + item.symbol + ' 的行情与建筑'}
          >
            <span>
              <b>{format(quote.price)}</b>
              <small>{quote.currency}</small>
            </span>
            <ChevronRight size={16} />
          </button>
        ) : (
          <button
            className="phone-query"
            aria-label={'查询报价 ' + item.symbol}
            disabled={!!busy}
            onClick={refresh}
          >
            {working ? '核验中' : '查报价'}
          </button>
        )}
      </div>
      {quote && (
        <>
          <TableTrace quote={quote} />
          <div className="phone-date">
            <span>
              {quote.timestamp.slice(0, 10)} ·{' '}
              {quote.source.includes('盘中') ? '盘中参考' : '日线参考'}
              {Number.isFinite(quote.volume) && <small>成交 {compact(quote.volume)} 股</small>}
            </span>
            <button
              className="phone-again"
              disabled={!!busy}
              aria-label={'查询报价 ' + item.symbol}
              onClick={refresh}
            >
              <RefreshCw size={12} />
              {working ? '核验中' : '再查'}
            </button>
          </div>
        </>
      )}
    </article>
  )
}
