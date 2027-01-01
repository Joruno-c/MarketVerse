import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AreaSeries,
  ColorType,
  createChart,
  LineStyle,
  type UTCTimestamp,
} from 'lightweight-charts'
import type { HistoryRange } from '@marketverse/market-engine'
import type { Quote, RealPoint } from '@marketverse/shared'
import { money, usePrefs } from './state'
import { hkVendorFor } from './hkQuotes'
import {
  cachedHistory,
  demoPoints,
  historyDelay,
  historyPath,
  stockDaySource,
  stockHistoryStatus,
  loadHistory,
  visiblePoints,
  worldHistoryNotice,
} from './ChartData'

function makeGraph(element: HTMLDivElement, range: HistoryRange, setHint: (text: string) => void) {
  const chart = createChart(element, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      textColor: '#7284a3',
      fontSize: 10,
      attributionLogo: false,
    },
    grid: {
      vertLines: { visible: false },
      horzLines: { color: '#273348', style: LineStyle.Dashed },
    },
    timeScale: { visible: false, fixLeftEdge: true, fixRightEdge: true, minBarSpacing: 0.2 },
    rightPriceScale: { visible: false, scaleMargins: { top: 0.12, bottom: 0.1 } },
    handleScroll: false,
    handleScale: false,
    crosshair: {
      horzLine: { visible: false },
      vertLine: { color: '#7797b6', labelVisible: false },
    },
  })
  const series = chart.addSeries(AreaSeries, {
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: false,
    crosshairMarkerRadius: 4,
    priceFormat: { type: 'custom', formatter: money, minMove: 0.00000001 },
  })

  chart.subscribeCrosshairMove((e) => {
    const point = e.seriesData.get(series)
    if (point && 'value' in point && typeof e.time === 'number') {
      const date = new Date(e.time * 1000).toISOString()
      setHint(
        (range === '1D' ? date.slice(5, 16).replace('T', ' ') + ' UTC' : date.slice(0, 10)) +
          '  ·  ' +
          money(point.value),
      )
    } else setHint('')
  })
  return { chart, series }
}

export function Graph({ points, range }: { points: RealPoint[]; range: HistoryRange }) {
  const area = useRef<HTMLDivElement>(null)
  const graph = useRef<ReturnType<typeof makeGraph> | null>(null)
  const [hint, setHint] = useState('')
  const reverse = usePrefs((s) => s.reverse)
  useLayoutEffect(() => {
    const instance = makeGraph(area.current!, range, setHint)
    graph.current = instance
    return () => {
      graph.current = null
      instance.chart.remove()
    }
  }, [range])
  const first = points[0]
  const last = points.at(-1)!
  const up = last.value >= first.value
  const green = up !== reverse
  useLayoutEffect(() => {
    const { series, chart } = graph.current!
    const rgb = green ? '42,226,177' : '255,91,114'
    series.applyOptions({
      lineColor: 'rgb(' + rgb + ')',
      topColor: 'rgba(' + rgb + ',.35)',
      bottomColor: 'rgba(' + rgb + ',.005)',
    })
    series.setData(points.map(({ time, value }) => ({ time: time as UTCTimestamp, value })))
    chart.timeScale().fitContent()
  }, [green, points, range])
  const ticks = [
    ...new Set([0, 1 / 3, 2 / 3, 1].map((f) => points[Math.round((points.length - 1) * f)].time)),
  ]
  return (
    <>
      <div className="graph min-h-[70px]">
        <div
          className="absolute inset-0"
          ref={area}
          role="img"
          aria-label={
            range +
            ' 价格走势，共 ' +
            points.length +
            ' 个点，从 ' +
            money(first.value) +
            ' 至 ' +
            money(last.value)
          }
        />
        {hint && <output>{hint}</output>}
      </div>
      <div className="time-ticks">
        {ticks.map((time) => {
          const iso = new Date(time * 1000).toISOString()
          return (
            <time key={time} dateTime={iso} title={iso}>
              {range === '1D' ? iso.slice(11, 16) : iso.slice(5, 10)}
            </time>
          )
        })}
      </div>
    </>
  )
}

type ChartProps = { q: Quote; range: HistoryRange; onHistory?: () => void }

// The range buttons sit above the plot. A partial toolbar is common in
// landscape and does not mean the user has reached the price graph.
const visiblePlotFraction = 0.25

function RemoteGraph({ q, range, path, onHistory }: ChartProps & { path: string }) {
  const plot = useRef<HTMLDivElement>(null)
  const crypto = q.market === 'CRYPTO'
  const vendor = hkVendorFor(q)
  const [points, setPoints] = useState(() => cachedHistory(path, vendor))
  const [attempt, setAttempt] = useState(crypto ? 1 : 0)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!attempt) return
    let active = true
    // A collapsed phone card can mount the chart completely below its
    // scroll edge. Keep the live quote running but don't spend a history
    // request until the chart is visible. Equity history is always opt-in.
    const element = plot.current
    const watching = crypto && !!element && typeof IntersectionObserver !== 'undefined'
    let shown = !watching
    let waiting = true
    let timeout: number | undefined
    function resume() {
      if (!active || !waiting || !shown || (crypto && document.hidden)) return
      waiting = false
      const delay = historyDelay(path)
      if (delay) timeout = window.setTimeout(update, delay)
      else void update()
    }
    async function update() {
      if (!active) return
      if (!shown || (crypto && document.hidden)) {
        waiting = true
        return
      }
      try {
        const next = await loadHistory(path, vendor)
        if (!active) return
        setError('')
        setPoints(next)
        onHistory?.()
        if (crypto) timeout = window.setTimeout(update, 61_000)
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : '历史行情暂不可用')
      }
    }
    let observer: IntersectionObserver | undefined
    if (watching) {
      observer = new IntersectionObserver(
        (entries) => {
          const last = entries[entries.length - 1]
          shown = last.isIntersecting && last.intersectionRatio >= visiblePlotFraction
          resume()
        },
        { threshold: visiblePlotFraction },
      )
      observer.observe(element)
    }
    if (crypto) document.addEventListener('visibilitychange', resume)
    resume()
    return () => {
      active = false
      observer?.disconnect()
      if (crypto) document.removeEventListener('visibilitychange', resume)
      window.clearTimeout(timeout)
    }
  }, [attempt, path, crypto, vendor, onHistory])
  const visible = useMemo(() => (points ? visiblePoints(points, q, range) : []), [points, q, range])
  const historyStatus = stockHistoryStatus(q.market, q, points)
  const label = crypto
    ? '历史价格'
    : stockDaySource(q.source)
      ? '已结束交易日 · 复权口径未列'
      : '未复权日线'
  const prompt = q.worldQuote
    ? '按需查询可核实的连续日线'
    : q.source.includes('公开样本')
      ? '按需查询这只证券近一年的收盘价'
      : '按需查询一年日线，可能消耗接口额度'
  const request = () => {
    setError('')
    setAttempt((n) => n + 1)
  }
  const loadButton = (
    <button
      type="button"
      onClick={request}
      className="rounded-md bg-blue-500/20 px-4 py-2 text-xs font-medium text-blue-200 hover:bg-blue-500/30"
    >
      {error ? '重新加载' : '加载日线图'}
    </button>
  )
  return (
    <div ref={plot}>
      {visible.length >= 2 ? (
        <Graph key={range} points={visible} range={range} />
      ) : (
        <div className="graph flex min-h-[96px] flex-col items-center justify-center gap-2 text-center text-xs text-slate-300">
          {points ? (
            <span>此区间交易日不足，请切换区间</span>
          ) : error || !attempt ? (
            <>
              <span role="status">{error || prompt}</span>
              {loadButton}
            </>
          ) : (
            <span role="status">正在加载{label}…</span>
          )}
        </div>
      )}
      {!crypto && (
        <div className="time-ticks">
          <span>
            {q.source} · {label}
          </span>
        </div>
      )}
      {historyStatus && <p className="text-xs text-amber-200">{historyStatus.note}</p>}
      {points && error && (
        <div className="flex items-center justify-between gap-2 text-xs text-amber-200">
          <span role="status">{error}，已保留上次数据</span>
          {loadButton}
        </div>
      )}
    </div>
  )
}

function ChartPanel({ q, onHistory }: Omit<ChartProps, 'range'>) {
  const daily = q.mode !== 'demo' && q.market !== 'CRYPTO'
  const [range, change] = useState<HistoryRange>(daily ? '1Y' : '1D')
  const simulated = useMemo(() => (q.mode === 'demo' ? demoPoints(q, range) : null), [q, range])
  const path = q.mode === 'demo' ? '' : historyPath(q, range)
  return (
    <section className="chart">
      <div className="ranges" role="group" aria-label="图表区间">
        {(['1D', '1W', '1M', '3M', '1Y'] as const)
          .filter((r) => !daily || r !== '1D')
          .map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => change(r)}>
              {r}
            </button>
          ))}
      </div>
      {simulated ? (
        <Graph key={range} points={simulated} range={range} />
      ) : (
        <RemoteGraph
          key={path + '/' + q.source}
          q={q}
          range={range}
          path={path}
          onHistory={onHistory}
        />
      )}
    </section>
  )
}

export function Chart({ q, onHistory }: Omit<ChartProps, 'range'>) {
  const notice = worldHistoryNotice(q)
  if (notice)
    return (
      <div
        role="status"
        className="my-4 rounded-lg border border-white/10 p-3 text-xs/6 text-slate-300"
      >
        {q.source}
        <br />
        {notice}
      </div>
    )
  if (q.source === 'Finnhub' && q.mode === 'live')
    return (
      <div className="my-4 rounded-lg border border-white/10 p-3 text-xs/6 text-slate-300">
        Finnhub 美股成交推送
        <br />
        此来源未接入历史日线。休市时请查看最近报价时间。
      </div>
    )
  return <ChartPanel key={q.mode + '/' + q.id} q={q} onHistory={onHistory} />
}
