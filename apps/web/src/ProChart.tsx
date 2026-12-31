import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus } from 'lucide-react'
import type { Quote, RealPoint } from '@marketverse/shared'
import {
  cachedBars,
  cachedHistory,
  historyDelay,
  historyPath,
  loadHistory,
  worldHistoryNotice,
  stockDaySource,
  stockHistoryStatus,
  singleDayReference,
} from './ChartData'
import { hkVendorFor } from './hkQuotes'
import { historyToken, type ChartFocus } from './dottieMarket'
import { pct, sign, usePrefs } from './state'
import {
  aggregate,
  analyse,
  dailySamples,
  demoDaily,
  sampleTime,
  sessionSamples,
  zoneLabel,
  type Analysis,
  type Overlay,
  type Period,
  type Subplot,
} from './proChartData'
import { formatPrice, formatVolume, makePlot, traces, type PlotView } from './proChartPlot'
import { smallChart } from './plotWindow'
import './proChart.css'

interface ChartProps {
  q: Quote
  observations: RealPoint[]
  initialView?: 'candles' | 'intraday'
  onChart?: (focus: ChartFocus | undefined) => void
}
const labels: Record<Period, string> = {
  intraday: '分时',
  day: '日 K',
  week: '周 K',
  month: '月 K',
}
const periods = Object.keys(labels) as Period[]

function readout(rows: Analysis[], i: number, zone?: Quote['market']) {
  const p = rows[i]
  const { bar, value, time, volume } = p
  const base = zone ? rows[0].value : rows[i - 1]?.value
  const delta = base ? (value / base - 1) * 100 : NaN
  const stamp = sampleTime(time, zone)
  const fields: [string, string][] = bar
    ? [
        ['开', formatPrice(bar.open)],
        ['高', formatPrice(bar.high)],
        ['低', formatPrice(bar.low)],
        ['收', formatPrice(value)],
      ]
    : [[zone ? '价格' : '收', formatPrice(value)]]
  if (volume !== undefined) fields.push(['量', formatVolume(volume)])
  return { stamp, fields, delta, reference: zone ? '较首点' : '涨跌幅' }
}

function Plot({
  q,
  rows,
  zone,
  overlay,
  subplot,
  report,
}: {
  q: Quote
  rows: Analysis[]
  zone?: Quote['market']
  overlay: Overlay
  subplot: Subplot
  report: (cursor?: number) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const graph = useRef<ReturnType<typeof makePlot> | null>(null)
  const viewport = useRef<PlotView | undefined>(undefined)
  const reverse = usePrefs((s) => s.reverse)
  const [index, setIndex] = useState<number>()
  const last = rows.length - 1
  const candles = !!rows[0].bar
  const position = Math.min(index ?? last, last)
  const current = rows[position]
  const { stamp, fields, delta, reference } = readout(rows, position, zone)
  // Moving the pointer to the assistant clears the visible crosshair. Retain
  // the last inspected time, never its index (a new session may reuse it).
  const inspected = useRef<number | undefined>(undefined)
  useLayoutEffect(() => {
    if (index !== undefined) inspected.current = current.time
    else if (inspected.current !== undefined && !rows.some((p) => p.time === inspected.current))
      inspected.current = undefined
    report(inspected.current)
  }, [report, rows, index, current.time])

  useLayoutEffect(() => {
    const instance = makePlot(host.current!, {
      candles,
      zone,
      reverse,
      overlay,
      subplot,
      select: setIndex,
      previous: viewport.current,
    })
    graph.current = instance
    return () => {
      viewport.current = instance.snapshot()
      graph.current = null
      instance.destroy()
    }
  }, [candles, zone, reverse, overlay, subplot])
  useLayoutEffect(() => {
    graph.current?.update(rows)
  }, [rows, candles, zone, reverse, overlay, subplot])

  const focus = (i: number) => graph.current?.focus(Math.max(0, Math.min(last, i)))
  const zoom = (factor: number) => graph.current?.zoom(factor)
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') focus(position - 1)
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') focus(position + 1)
    else if (e.key === 'Home') focus(0)
    else if (e.key === 'End') focus(last)
    else if (e.key === '+' || e.key === '=') zoom(0.7)
    else if (e.key === '-') zoom(1.45)
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  const accessible = [
    stamp,
    ...fields.map(([key, v]) => key + ' ' + v),
    reference + ' ' + pct(delta),
    q.currency,
  ].join('，')
  return (
    <>
      <div className="pc-ohlc" data-testid="pro-values">
        <time>{stamp}</time>
        {fields.map(([key, value]) => (
          <span key={key}>
            {key}
            <b>{value}</b>
          </span>
        ))}
        <span>
          {reference}
          <b className={sign(delta)}>{pct(delta)}</b>
        </span>
      </div>
      <div className="pc-legend">
        {[...traces[overlay], ...traces[subplot]].map(([key, name, color]) => (
          <span key={key} style={{ color }}>
            {name} {formatPrice(current[key])}
          </span>
        ))}
        {subplot === 'MACD' && <span>柱 {formatPrice(current.macd)}</span>}
        {subplot === '成交量' && <span>成交量 · {q.market === 'CRYPTO' ? q.symbol : '股'}</span>}
        <small>
          {position + 1} / {rows.length}
        </small>
      </div>
      <div
        className="pc-canvas"
        data-testid="pro-plot"
        role="slider"
        tabIndex={0}
        aria-label={q.symbol + (zone ? ' 分时走势' : candles ? ' 开高低收' : ' 收盘走势')}
        aria-valuemin={1}
        aria-valuemax={rows.length}
        aria-valuenow={position + 1}
        aria-valuetext={accessible}
        onKeyDown={keys}
        ref={host}
      />
      <div className="pc-tools">
        <div role="group" aria-label="逐点查看">
          <button
            type="button"
            aria-label="上一个数据点"
            onClick={() => focus(position - 1)}
            disabled={position === 0}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label="下一个数据点"
            onClick={() => focus(position + 1)}
            disabled={position === last}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <small>拖动平移 · 滚轮缩放 · 方向键逐点查看</small>
        <div role="group" aria-label="图表缩放">
          <button type="button" aria-label="缩小图表" onClick={() => zoom(1.45)}>
            <Minus size={15} />
          </button>
          <button type="button" aria-label="放大图表" onClick={() => zoom(0.7)}>
            <Plus size={15} />
          </button>
          <button type="button" onClick={() => zoom(0)}>
            <Maximize2 size={13} />
            全部
          </button>
        </div>
      </div>
    </>
  )
}

function Panel({ q, observations, initialView, onChart }: ChartProps) {
  const demo = q.mode === 'demo',
    crypto = q.market === 'CRYPTO'
  const vendor = hkVendorFor(q)
  const notice = worldHistoryNotice(q)
  const singleDay = singleDayReference(q)
  const publicDays = stockDaySource(q.source)
  const enabled =
    !demo &&
    !notice &&
    (q.worldQuote ||
      (crypto
        ? q.source === 'Kraken'
        : q.market === 'HK'
          ? !!vendor
          : q.source.startsWith('EODHD')))
  const path = enabled ? historyPath(q, '1Y') : ''
  const [period, setPeriod] = useState<Period>(initialView === 'intraday' ? 'intraday' : 'day')
  const intraday = period === 'intraday'
  const [overlay, setOverlay] = useState<Overlay>('MA')
  const [average, setAverage] = useState(true)
  const [subplot, setSubplot] = useState<Subplot>('成交量')
  const [busy, request] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [raw, setRaw] = useState(() => cachedHistory(path, vendor))
  const bars = useMemo(() => raw && cachedBars(path, raw, vendor), [path, raw, vendor])
  const load = () => {
    setError('')
    const hit = cachedHistory(path, vendor)
    if (hit) {
      setRaw(hit)
      setStatus('已使用页面缓存，未发起新请求。')
      return
    }
    setStatus('')
    request(true)
  }
  useEffect(() => {
    if (!enabled || !busy) return
    let active = true
    const timer = window.setTimeout(() => {
      void loadHistory(path, vendor)
        .then((data) => {
          if (!active) return
          setRaw(data)
          setStatus(publicDays ? '已读取配套日线。' : '已读取行情数据。')
          request(false)
        })
        .catch(() => {
          if (!active) return
          setError(
            publicDays
              ? '请回到行情表重新查报价，核对配套日线。'
              : '日线暂不可用，请检查连接、来源权限或限流状态。',
          )
          request(false)
        })
    }, historyDelay(path))
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [busy, enabled, path, vendor, publicDays])
  const daily = useMemo(() => (raw ? dailySamples(raw, bars, crypto) : []), [raw, bars, crypto])
  const samples = useMemo(
    () => (intraday ? sessionSamples(q, observations) : demo ? demoDaily(q) : daily),
    [q, observations, intraday, demo, daily],
  )
  const rows = useMemo(() => analyse(aggregate(samples, period)), [samples, period])
  const haveVolume = rows.some((p) => p.volume !== undefined)
  const activeSub =
    (subplot === '成交量' && !haveVolume) || (subplot === 'RSI' && rows.length < 15)
      ? '无'
      : subplot
  const activeOverlay = intraday ? (average ? '均价' : '无') : overlay
  const zone = intraday ? (demo ? 'CRYPTO' : q.market) : undefined
  const historyStatus = useMemo(
    () => (!intraday ? stockHistoryStatus(q.market, q, raw) : undefined),
    [intraday, q, raw],
  )
  const show = rows.length > 1
  const report = useCallback(
    (cursor?: number) => {
      onChart?.({
        id: q.id,
        source: q.source,
        mode: q.mode,
        splitFactor: q.splitFactor,
        period,
        cursor,
        overlay: activeOverlay,
        subplot: activeSub,
        cache: demo || intraday ? undefined : historyToken(raw),
      })
    },
    [onChart, q, period, activeOverlay, activeSub, demo, intraday, raw],
  )
  useLayoutEffect(() => {
    if (!show) report()
  }, [report, show])
  const source = demo ? '离线模拟' : q.source
  const note = singleDay
    ? q.timestamp.slice(0, 10) + ' · 交易日'
    : notice && !intraday
      ? '仅有当前来源的报价'
      : intraday
        ? demo
          ? '模拟时钟 · UTC · 成交量按样本分配'
          : publicDays
            ? '仅交易日标签'
            : q.source.startsWith('Tushare')
              ? '仅日终报价'
              : zoneLabel[q.market] +
                ' · 最近报价日 · ' +
                (haveVolume
                  ? '分钟收盘与会话采样，量柱按完整分钟的起点标注'
                  : '本次会话采样，按观测顺序等距显示')
        : demo
          ? '模拟日线 · 量价均为演示数据'
          : crypto
            ? 'UTC · 仅已完成日线'
            : publicDays
              ? '复权口径未列 · 仅已结束交易日'
              : '未复权 · 按交易日期显示'
  const [small, setSmall] = useState(
    () => typeof matchMedia === 'function' && matchMedia(smallChart).matches,
  )
  useLayoutEffect(() => {
    const media = matchMedia(smallChart)
    const resize = () => setSmall(media.matches)
    resize()
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  // Move the actual controls, not just their pixels. Keep the plot mounted
  // when rotating, with the same keyboard selection and chart viewport.
  const compact = small && show
  const indicators = show && (
    <div className="pc-indicators">
      <div role="group" aria-label="主图指标">
        {intraday ? (
          <button type="button" aria-pressed={average} onClick={() => setAverage((v) => !v)}>
            均价
          </button>
        ) : (
          (['MA', 'BOLL'] as const).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={overlay === key}
              onClick={() => setOverlay(overlay === key ? '无' : key)}
            >
              {key}
            </button>
          ))
        )}
      </div>
      <div role="group" aria-label="副图指标">
        {(['成交量', 'MACD', 'RSI'] as const).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={activeSub === key}
            disabled={(key === '成交量' && !haveVolume) || (key === 'RSI' && rows.length < 15)}
            title={
              key === 'RSI'
                ? 'RSI14 至少需要 15 个样本'
                : key === 'MACD'
                  ? 'MACD 12, 26, 9'
                  : '仅显示有成交量的样本'
            }
            onClick={() => setSubplot(subplot === key ? '无' : key)}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  )
  const refresh = !intraday && raw && (
    <div className="pc-refresh">
      <span>
        {publicDays
          ? '随查报价读取 · 缓存 15 分钟'
          : q.worldQuote
            ? '按交易日核验 · 页面缓存 1 小时'
            : crypto
              ? '缓存 1 分钟'
              : '页面缓存 1 小时，网关缓存 24 小时'}
        {!crypto && !q.worldQuote && !q.source.includes('公开样本') && ' · 更新可能消耗额度'}
      </span>
      <button type="button" disabled={busy} onClick={load}>
        {busy ? '正在检查…' : '检查更新'}
      </button>
      <span role="status">{error ? error + '已保留上次结果。' : status}</span>
    </div>
  )
  return (
    <section className="pc-root" data-testid="pro-chart" aria-label={q.symbol + ' 专业图表'}>
      <div className="pc-controls">
        <div className="pc-period" role="group" aria-label="图表周期">
          {periods.map((p) => (
            <button type="button" key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>
              {labels[p]}
            </button>
          ))}
        </div>
        {!compact && indicators}
      </div>
      <div className="pc-source">
        <span className="pc-origin">
          <strong>{source}</strong> · {q.currency} · {note}
        </span>
        {historyStatus && (
          <div className="pc-warning text-amber-200" role="status">
            {historyStatus.note}
          </div>
        )}
        {!compact && refresh}
      </div>
      {show ? (
        <>
          <Plot
            key={period}
            q={q}
            rows={rows}
            zone={zone}
            overlay={activeOverlay}
            subplot={activeSub}
            report={report}
          />
          {compact && indicators}
          {compact && refresh}
          <div className="pc-note">
            {!intraday && !rows[0].bar && <p>缺少完整开高低收与成交量，仅显示收盘线。</p>}
            {!intraday && raw && rows[0].bar && bars && bars.length < raw.length && (
              <p>
                {publicDays
                  ? '部分日期缺少完整价格，仅展示最近可核实的 K 线。'
                  : '成交数据有缺口，仅展示末段完整量价。'}
              </p>
            )}
            {!intraday && publicDays && rows[0].bar && rows.some((p) => p.volume === undefined) && (
              <p>
                {haveVolume
                  ? '只显示可核实的成交量，缺量时不画量柱。'
                  : '成交量单位未核实，仅展示开高低收。'}
                {period !== 'day' ? '周期内任一日缺量，该期不汇总成交量。' : ''}
              </p>
            )}
            {(period === 'week' || period === 'month') && (
              <p>按现有交易日合并，首尾周期可能不完整。日期为周期内最后一个样本日。</p>
            )}
            {intraday && average && <p>均价为已显示样本的累计算术平均价。间隔内可能没有报价。</p>}
            {activeOverlay === 'BOLL' && rows.length < 20 && <p>布林带需要至少 20 个样本。</p>}
          </div>
        </>
      ) : (
        <div className="pc-empty" role="status">
          {singleDay ? (
            <strong>{notice}</strong>
          ) : intraday ? (
            <>
              <strong>
                {publicDays
                  ? '来源未给出成交时分，请切换到日 K。'
                  : q.source.startsWith('Tushare')
                    ? '日终行情没有盘中采样'
                    : '分时走势需要同一天的两次不同时间报价'}
              </strong>
              {rows[0] && (
                <span>
                  {sampleTime(rows[0].time, zone)} · {formatPrice(rows[0].value)} {q.currency}
                </span>
              )}
              {q.mode === 'delayed' && !publicDays && !q.source.startsWith('Tushare') && (
                <span>延迟快照过期后，可在行情面板手动刷新。不会用日线补成分钟价。</span>
              )}
              {q.mode === 'live' && <span>等待下一笔报价，休市或断线时可能没有新数据。</span>}
              {enabled && (
                <button type="button" onClick={() => setPeriod('day')}>
                  查看日线
                </button>
              )}
            </>
          ) : !enabled ? (
            <>
              <strong>{notice ?? '当前来源没有接入历史日线'}</strong>
              <button type="button" onClick={() => setPeriod('intraday')}>
                查看分时
              </button>
            </>
          ) : raw ? (
            <strong>此周期的样本不足，请切换周期。</strong>
          ) : busy ? (
            '正在读取日线…'
          ) : (
            <>
              <strong>
                {error ||
                  '按需读取 ' + q.symbol + (q.worldQuote ? ' 已核实的连续日线' : ' 近一年日线')}
              </strong>
              <span>
                {crypto || q.worldQuote || q.source.includes('公开样本')
                  ? '仅查询当前资产'
                  : '可能消耗当前数据源的接口额度'}{' '}
                · 切换周线与月线无需额外请求
              </span>
              <button type="button" onClick={load}>
                {error ? '重新加载' : '加载日线'}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}

export default function ProChart(props: ChartProps) {
  const { q, initialView } = props
  return (
    <Panel
      key={[q.id, q.mode, q.source, q.worldQuote, q.splitFactor, initialView].join('/')}
      {...props}
    />
  )
}
