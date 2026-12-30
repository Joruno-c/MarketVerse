import { ChevronRight, RefreshCw, Star } from 'lucide-react'
import type { Quote, RealPoint, WorldItem } from '@marketverse/shared'
import { BrandMark } from '../Controls'
import { cachedHistory, historyPath, stockHistoryStatus } from '../ChartData'
import { compact } from '../state'
import './quoteRow.css'

function Trend({ points, quote }: { points: RealPoint[]; quote: Quote }) {
  const historyOnly = quote.source.includes('盘中')
  const status = stockHistoryStatus(quote.market, quote, points)
  const values = points.map((p) => p.value)
  const top = Math.max(...values),
    bottom = Math.min(...values)
  const last = values.at(-1)!,
    before = values.at(-2)!
  const diff = ((last - before) / before) * 100
  const span = points.map((p) => new Date(p.time * 1000).toISOString().slice(5, 10))
  const y = (v: number) => (top === bottom ? 17 : 3 + ((top - v) / (top - bottom)) * 28)
  return (
    <div className="phone-trend">
      <svg
        viewBox="0 0 100 34"
        role="img"
        aria-label={span[0] + ' 至 ' + span.at(-1) + '，' + points.length + ' 个收盘点'}
      >
        <path d="M2 29 H98" stroke="#395774" strokeDasharray="3 5" />
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          points={values
            .map((v, i) => [2 + (i / (values.length - 1)) * 96, y(v)].join(','))
            .join(' ')}
        />
        <circle cx="98" cy={y(last)} r="2.1" fill="currentColor" />
      </svg>
      <span>
        {status?.separated ? (
          '收盘记录不连续'
        ) : (
          <>
            {historyOnly ? '历史收盘比较' : '收盘比较'}{' '}
            <b>
              {diff > 0 ? '+' : ''}
              {diff.toFixed(2)}%
            </b>
          </>
        )}
        <small>
          {span.at(-2)} 至 {span.at(-1)} · {status ? '日线有缺口' : '复权口径未列'}
        </small>
      </span>
    </div>
  )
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
  const points = quote && cachedHistory(historyPath(quote, '1Y'))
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
          {points && points.length > 1 && <Trend points={points} quote={quote} />}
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
