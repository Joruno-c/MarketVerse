import { useLayoutEffect, useState } from 'react'
import {
  BellRing,
  ChartCandlestick,
  ChevronDown,
  ChartNoAxesCombined,
  LayoutGrid,
  ArrowLeftRight,
  LocateFixed,
  Star,
} from 'lucide-react'
import { dateOnly, type Market, type Quote, type RealPoint } from '@marketverse/shared'
import { BrandMark } from './Controls'
import { stockDayTag } from './ChartData'
import { money, pct, sign, usePrefs } from './state'
import type { MonitorActions } from './useMonitor'
import type { ChartFocus } from './dottieMarket'
import ProChart from './ProChart'
import FundFlows from './FundFlows'
import StockCompare from './StockCompare'
import StockHeatmap from './StockHeatmap'
import Watchlist from './Watchlist'
import type { SearchListing } from './guideQuote'
import type { StockBook } from './world/stockBook'

const views = [
  ['chart', '专业图表', '图表', ChartCandlestick],
  ['heat', '市场热力图', '热力', LayoutGrid],
  ['flow', '行业资金流向', '资金', ArrowLeftRight],
  ['compare', '多股对比', '对比', ChartNoAxesCombined],
  ['watch', '自选监控', '自选', BellRing],
] as const
type View = (typeof views)[number][0]
export type Tool = View | 'intraday'
const empty: RealPoint[] = []
export default function AnalysisDesk({
  initial,
  remember,
  market,
  data,
  rows,
  selected,
  real,
  choose,
  open,
  book,
  lookup,
  monitor,
  issue,
  onChart,
}: {
  initial: Tool
  remember: (tab: Tool) => void
  market: Market
  data: Quote[]
  rows: Quote[]
  selected: string
  real: boolean
  choose: (q: Quote) => void
  open: (market: Market) => void
  book?: StockBook
  lookup: (item: SearchListing) => void
  monitor: MonitorActions
  issue?: string
  onChart?: (focus: ChartFocus | undefined) => void
}) {
  const [tab, setTab] = useState<View>(initial === 'intraday' ? 'chart' : initial)
  const [first] = useState(initial)
  const [shown, visit] = useState(new Set([tab]))
  const [id, select] = useState(selected)
  const q = id ? rows.find((x) => x.id === id) : rows[0]
  useLayoutEffect(() => {
    if (tab !== 'chart' || !q) onChart?.(undefined)
  }, [tab, q, onChart])
  useLayoutEffect(() => () => onChart?.(undefined), [onChart])
  const { stars, set } = usePrefs()
  const starred = q && stars.includes(q.id)
  const props = {
    rows,
    market,
    real,
    selected: q?.id ?? '',
    choose,
    observations: monitor.observations,
  }
  return (
    <div className="analysis-desk" data-active={tab} data-testid="analysis-desk">
      <div className="desk-nav" role="group" aria-label="分析工具">
        {views.map(([key, title, short, Icon]) => (
          <button
            key={key}
            data-testid={'desk-' + key}
            aria-label={title}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key)
              remember(key)
              visit(new Set([...shown, key]))
            }}
          >
            <Icon size={16} />
            <span>{title}</span>
            <small>{short}</small>
            {key === 'watch' && monitor.unread > 0 && <b>{monitor.unread}</b>}
          </button>
        ))}
      </div>
      {real && !rows.length && tab !== 'watch' && tab !== 'flow' && (
        <p role="status">{issue || '正在等待该市场的有效报价…'}</p>
      )}
      {shown.has('chart') && (
        <div hidden={tab !== 'chart'}>
          {rows.length > 0 && (
            <div className="desk-asset">
              {q && <BrandMark q={q} />}
              <div className="desk-picker" data-empty={!q}>
                {q && (
                  <span aria-hidden="true">
                    <b>{q.symbol}</b>
                    <span>{q.name}</span>
                    <ChevronDown size={14} />
                  </span>
                )}
                <select
                  title={q ? q.symbol + ' · ' + q.name : undefined}
                  aria-label="图表证券"
                  value={q?.id ?? ''}
                  onChange={(e) => select(e.target.value)}
                >
                  {!q && (
                    <option value="" disabled>
                      原证券暂无报价，请重选
                    </option>
                  )}
                  {rows.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.symbol} · {row.name}
                    </option>
                  ))}
                </select>
              </div>
              {q && (
                <>
                  <button
                    className="icon"
                    aria-pressed={starred}
                    title={starred ? '移出图表自选' : '加到图表自选'}
                    onClick={() =>
                      set({ stars: starred ? stars.filter((x) => x !== q.id) : [...stars, q.id] })
                    }
                  >
                    <Star
                      size={17}
                      color={starred ? '#ffc465' : undefined}
                      fill={starred ? '#ffc465' : 'none'}
                    />
                  </button>
                  <button className="desk-locate" title="在城市中查看" onClick={() => choose(q)}>
                    <LocateFixed size={16} />
                    <span>定位建筑</span>
                  </button>
                  <div className="desk-price">
                    <strong>
                      {money(q.price)} <small>{q.currency}</small>
                    </strong>
                    <b className={sign(q.change)}>{pct(q.change)}</b>
                    <small>
                      {q.mode === 'demo'
                        ? '模拟'
                        : q.mode === 'live'
                          ? '实时'
                          : q.source.startsWith('Tushare')
                            ? '日终'
                            : dateOnly(q.source)
                              ? (stockDayTag(q.source) ?? '交易日参考')
                              : '延迟'}{' '}
                      · {q.timestamp.slice(0, 10)}{' '}
                      {!dateOnly(q.source) &&
                        !q.source.startsWith('Tushare') &&
                        q.timestamp.slice(11, 19) + ' UTC'}
                    </small>
                  </div>
                </>
              )}
            </div>
          )}
          {q && (
            <ProChart
              q={q.mode === 'live' ? { ...q, recent: monitor.minutes.get(q.id) } : q}
              observations={monitor.observations.get(q.id) ?? empty}
              onChart={tab === 'chart' ? onChart : undefined}
              initialView={first === 'intraday' ? 'intraday' : 'candles'}
            />
          )}
        </div>
      )}
      {shown.has('heat') && (
        <div hidden={tab !== 'heat'}>
          <StockHeatmap {...props} />
        </div>
      )}
      {shown.has('compare') && (
        <div hidden={tab !== 'compare'}>
          <StockCompare {...props} />
        </div>
      )}
      {shown.has('flow') && (
        <div hidden={tab !== 'flow'}>
          <FundFlows {...props} />
        </div>
      )}
      {tab === 'watch' && (
        <Watchlist
          active={q}
          data={data}
          real={real}
          choose={choose}
          open={open}
          lookup={lookup}
          book={book}
          monitor={monitor}
        />
      )}
    </div>
  )
}
