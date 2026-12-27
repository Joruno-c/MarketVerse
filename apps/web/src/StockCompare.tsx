import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { HistoryRange } from '@marketverse/market-engine'
import type { Quote, RealPoint } from '@marketverse/shared'
import {
  cachedHistory,
  completedCrypto,
  demoPoints,
  historyDelay,
  historyPath,
  loadHistory,
  singleDayReference,
  stockDaySource,
  worldHistoryNotice,
} from './ChartData'
import { hkVendorFor } from './hkQuotes'
import { sampleTime, zoneLabel } from './proChartData'
import { money, pct, sign, unit } from './state'
import { useStudySize } from './StudySize'
import { comparePrices, studyQuotes, type ComparisonPoint, type StudyProps } from './stockStudies'
import './stockStudies.css'

const colors = ['#69bbff', '#ffbd68', '#b894ff', '#48dfcf', '#ff8fbb']
const patterns = ['', '8 3', '3 3', '10 3 3 3', '2 4']
const durations = { '1D': 1, '1W': 7, '1M': 30, '3M': 90, '1Y': 365 }
const ranges = Object.keys(durations) as HistoryRange[]
const symbolOf = (q: Quote) => ({ id: q.id, symbol: q.symbol })
type Picked = ReturnType<typeof symbolOf>
type CompareProps = Pick<StudyProps, 'rows' | 'market' | 'real' | 'observations' | 'choose'> & {
  picked: Picked[]
  remove: (id: string) => void
  session: boolean
  range: HistoryRange
}

function formatChange(value: number) {
  if (value !== 0 && Math.abs(value) < 0.005)
    return (value > 0 ? '+' : '') + value.toPrecision(2) + '%'
  return pct(value)
}

function Plot({
  points,
  index,
  cursor,
  session,
  stamp,
}: {
  points: ComparisonPoint[]
  index: number
  cursor: (i: number) => void
  session: boolean
  stamp: (time: number) => string
}) {
  const { ref, width, height } = useStudySize()
  const left = 7,
    right = width - 74,
    top = 18,
    bottom = height - 29
  const labelCount = Math.min(points.length, width < 460 ? 2 : width < 700 ? 3 : 5)
  const { x, y, scale, ticks, paths, dots } = useMemo(() => {
    const values = points.flatMap((p) => p.changes)
    const high = Math.max(...values),
      low = Math.min(...values)
    const padding = Math.max(0.005, (high - low) * 0.09)
    const scale = high - low + padding * 2
    const x = (i: number) => left + ((right - left) * i) / (points.length - 1)
    const y = (n: number) => top + ((bottom - top) * (high + padding - n)) / scale
    const ticks = Array.from({ length: 5 }, (_, i) => high + padding - (i * scale) / 4)
    const gaps = points.map((p, i) => session && i > 0 && p.time - points[i - 1].time > 60)
    const dots = points.flatMap((_, i) => (gaps[i] || gaps[i + 1] ? [i] : []))
    const paths = points[0].changes.map((_, k) =>
      points
        .map(
          (point, i) =>
            (i === 0 || gaps[i] ? 'M' : 'L') +
            x(i).toFixed(2) +
            ' ' +
            y(point.changes[k]).toFixed(2),
        )
        .join(' '),
    )
    return { x, y, scale, ticks, paths, dots }
  }, [points, session, right, bottom])
  function inspect(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch' && !e.buttons) return
    const fraction =
      (e.clientX - e.currentTarget.getBoundingClientRect().left - left) / (right - left)
    cursor(Math.round(Math.max(0, Math.min(1, fraction)) * (points.length - 1)))
  }
  return (
    <div
      ref={ref}
      className="scx-plot"
      data-testid="compare-chart"
      onPointerDown={inspect}
      onPointerMove={inspect}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') cursor(-1)
      }}
    >
      <svg width="100%" height="100%" role="img" aria-label="各证券从首个共同时间点起的价格涨跌幅">
        {ticks.map(
          (tick, i) =>
            Math.abs(y(tick) - y(0)) > 15 && (
              <g key={i}>
                <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="#ffffff16" />
                <text x={width - 4} y={y(tick) + 4} textAnchor="end">
                  {tick.toFixed(scale < 0.1 ? 3 : 2)}%
                </text>
              </g>
            ),
        )}
        <line x1={left} x2={right} y1={y(0)} y2={y(0)} stroke="#a9c4e0" strokeDasharray="3 4" />
        <text x={width - 4} y={y(0) + 4} textAnchor="end">
          0%
        </text>
        {Array.from({ length: labelCount }, (_, i) => {
          const point = Math.round((i * (points.length - 1)) / (labelCount - 1))
          return (
            <text
              key={i}
              x={x(point)}
              y={height - 7}
              textAnchor={i === 0 ? 'start' : i === labelCount - 1 ? 'end' : 'middle'}
            >
              {stamp(points[point].time)}
            </text>
          )
        })}
        {paths.map((path, k) => (
          <g key={k}>
            <path
              d={path}
              fill="none"
              stroke={colors[k]}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeDasharray={patterns[k]}
            />
            {dots.map((i) => (
              <circle key={i} cx={x(i)} cy={y(points[i].changes[k])} r="2" fill={colors[k]} />
            ))}
          </g>
        ))}
        <line
          x1={x(index)}
          x2={x(index)}
          y1={top}
          y2={bottom}
          stroke="#93b7dc"
          strokeDasharray="3 3"
        />
        {points[index].changes.map((v, k) => (
          <circle
            key={k}
            cx={x(index)}
            cy={y(v)}
            r="4"
            fill={colors[k]}
            stroke="#0a1529"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </div>
  )
}

function fromCache(q: Quote, range: HistoryRange) {
  return cachedHistory(historyPath(q, range), hkVendorFor(q))
}

function Study({
  rows,
  market,
  picked,
  real,
  session,
  choose,
  remove,
  range,
  observations,
}: CompareProps) {
  const crypto = market === 'CRYPTO'
  const remote = real && !session
  const publicDays = real && rows.some((q) => stockDaySource(q.source))
  const unavailable =
    real &&
    rows.find((q) =>
      session ? singleDayReference(q) || stockDaySource(q.source) : worldHistoryNotice(q),
    )
  const [index, cursor] = useState(-1)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [history, setHistory] = useState(() => (remote ? rows.map((q) => fromCache(q, range)) : []))
  const active = useRef(true)
  useLayoutEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])

  async function request() {
    if (unavailable) return
    setError('')
    const next: RealPoint[][] = []
    for (const q of rows) {
      const path = historyPath(q, range)
      setProgress('正在加载 ' + q.symbol + ' · ' + (next.length + 1) + ' / ' + rows.length)
      try {
        const delay = historyDelay(path)
        if (delay) await new Promise((resolve) => window.setTimeout(resolve, delay))
        if (!active.current) return
        next.push(await loadHistory(path, hkVendorFor(q)))
        if (!active.current) return
      } catch {
        if (active.current) {
          setError(
            q.symbol +
              ' 的历史暂不可用，请检查本机行情源或稍后重试。' +
              (history.every(Boolean) ? '已保留上次数据。' : ''),
          )
          setProgress('')
        }
        return
      }
    }
    setHistory(next)
    cursor(-1)
    setProgress('')
  }

  const enough = rows.length === picked.length && rows.length >= 2
  const pending = !!unavailable || (remote && !history.every(Boolean))
  const daily = !session && range !== '1D' && (!real || !crypto || range === '1Y')
  const points = useMemo(() => {
    if (!enough || pending) return []
    const samples = rows.map((q, i) => {
      if (!real)
        return daily
          ? demoPoints(q, '1Y').map(({ time, value }) => ({
              time: Math.floor(time / 86400) * 86400,
              value,
            }))
          : demoPoints(q, '1D')
      if (session) return observations.get(q.id) ?? []
      const points = history[i] ?? []
      return crypto ? completedCrypto(points, range) : points
    })
    return comparePrices(samples, session, session ? Infinity : durations[range] * 86400)
  }, [enough, pending, rows, real, daily, session, observations, history, crypto, range])
  const ok = points.length >= 2
  const current = index < 0 || index >= points.length ? points.length - 1 : index
  const zone = session ? market : 'CRYPTO'
  const stamp = (time: number) =>
    daily
      ? sampleTime(time)
      : sampleTime(time, zone).slice(session || (!crypto && range === '1D') ? 11 : 5, 16)
  const status = !enough
    ? rows.length < picked.length
      ? '有证券暂缺报价，请等待恢复或移除后再对比。'
      : '至少选择两只证券进行对比。'
    : unavailable
      ? unavailable.symbol +
        ' · ' +
        (stockDaySource(unavailable.source)
          ? '来源只有日期，无法参与分钟比较。'
          : worldHistoryNotice(unavailable))
      : pending
        ? publicDays
          ? '重新查报价可同步该证券的历史日线。'
          : '按需查询所选证券历史，可能消耗行情接口额度。'
        : session
          ? '需至少两个共同分钟。请等待报价更新，或选择其他证券。'
          : '共同时间点不足，请扩大区间或更换证券。'
  return (
    <>
      <div className="scx-series">
        {picked.map(({ id, symbol }, k) => {
          const q = rows.find((q) => q.id === id)
          const point = ok ? points[current] : undefined
          return (
            <div key={id} data-compare-id={id}>
              <button
                disabled={!q}
                aria-label={'查看 ' + symbol + ' 行情'}
                title={q?.name}
                onClick={() => q && choose(q)}
              >
                <svg width="20" height="6" aria-hidden>
                  <path
                    d="M0 3 H20"
                    stroke={colors[k]}
                    strokeWidth="3"
                    strokeDasharray={patterns[k]}
                  />
                </svg>
                <strong>{symbol}</strong>
              </button>
              <button
                aria-label={'移除 ' + symbol}
                onClick={() => remove(id)}
                disabled={picked.length === 1}
              >
                <X size={14} />
              </button>
              <span>{!q ? '暂无报价' : point ? unit(q) + money(point.prices[k]) : q.name}</span>
              {point && <b className={sign(point.changes[k])}>{formatChange(point.changes[k])}</b>}
            </div>
          )
        })}
      </div>
      {remote && !unavailable && (
        <div className="scx-request">
          <button disabled={!enough || !!progress} onClick={request}>
            加载所选历史
          </button>
          <span role="status">
            {progress ||
              error ||
              (crypto
                ? '仅比较已结束的区间'
                : publicDays
                  ? '复权口径未列 · 仅比较已结束交易日'
                  : '未复权日线 · 优先使用本机缓存')}
          </span>
        </div>
      )}
      {ok ? (
        <>
          <div className="scx-time">
            <span>
              起点 {stamp(points[0].time)} · {points.length} 个共同点
            </span>
            <b>
              {current === points.length - 1 ? '末点' : '选中'} {stamp(points[current].time)}
            </b>
          </div>
          <Plot points={points} index={current} cursor={cursor} session={session} stamp={stamp} />
          <input
            className="scx-slider"
            type="range"
            aria-label="对比时间"
            aria-valuetext={
              stamp(points[current].time) +
              ' ' +
              points[current].changes
                .map((v, i) => picked[i].symbol + ' ' + formatChange(v))
                .join('，')
            }
            min={0}
            max={points.length - 1}
            value={current}
            onChange={(e) => cursor(+e.target.value)}
          />
        </>
      ) : (
        <div className="study-empty" role="status">
          {status}
        </div>
      )}
      <div className="study-note">
        {!real
          ? '模拟价格 · '
          : session
            ? '本次会话 · 同一分钟取各自最后一次报价 · '
            : crypto
              ? 'Kraken · 已结束区间的收盘价 · '
              : publicDays
                ? '有来源未说明复权口径，拆股和分红可能影响涨跌幅 · '
                : '未复权收盘价，拆股和分红可能影响涨跌幅 · '}
        {daily ? '按日期对齐。' : zoneLabel[zone] + '。'}
        各股以首个共同时间点的价格为基准计算涨跌幅，横轴等距排列共同观测点。
      </div>
    </>
  )
}

function Comparison({ rows, selected, choose, real, observations, market }: StudyProps) {
  const [picked, pick] = useState<Picked[]>(() =>
    [...rows.filter((q) => q.id === selected), ...rows.filter((q) => q.id !== selected)]
      .slice(0, 3)
      .map(symbolOf),
  )
  const [useSession, setSession] = useState(real)
  const [range, setRange] = useState<HistoryRange>('1M')
  const available = rows.filter((q) => !picked.some((item) => item.id === q.id))
  const chosen = picked.flatMap((item) => rows.filter((q) => q.id === item.id))
  const streamingUS = market === 'US' && rows[0]?.mode === 'live'
  const streamingHK = chosen.some((q) => hkVendorFor(q) === 'live')
  const publicDays = real && chosen.some((q) => stockDaySource(q.source))
  const session = (useSession && !publicDays) || streamingUS || streamingHK
  if (!rows.length)
    return (
      <div className="study-empty" role="status">
        当前市场还没有可用报价。
      </div>
    )
  return (
    <>
      <div className="study-controls">
        <select
          aria-label="添加对比证券"
          value=""
          disabled={picked.length >= 5 || !available.length}
          onChange={(e) => {
            const q = available.find((q) => q.id === e.target.value)
            if (q) pick([...picked, symbolOf(q)])
          }}
        >
          <option value="" disabled>
            ＋ 添加证券 ({picked.length}/5)
          </option>
          {available.map((q) => (
            <option key={q.id} value={q.id}>
              {q.symbol} · {q.name}
            </option>
          ))}
        </select>
        {real && !streamingUS && !streamingHK && !publicDays && (
          <div className="study-switch" role="group" aria-label="对比数据">
            <button aria-pressed={session} onClick={() => setSession(true)}>
              本次会话
            </button>
            <button aria-pressed={!session} onClick={() => setSession(false)}>
              历史走势
            </button>
          </div>
        )}
        {streamingHK && <span>港股推送仅支持本次会话</span>}
        {publicDays && !session && <span>仅有交易日期，按共同的收盘日对比</span>}
        {streamingUS && <span>Finnhub 仅支持本次会话</span>}
        {!session && (
          <div className="study-switch scx-ranges" role="group" aria-label="对比区间">
            {ranges
              .filter((r) => r !== '1D' || !real || market === 'CRYPTO')
              .map((r) => (
                <button key={r} aria-pressed={range === r} onClick={() => setRange(r)}>
                  {r}
                </button>
              ))}
          </div>
        )}
      </div>
      <Study
        key={JSON.stringify([
          picked,
          chosen.map((q) => [
            q.id,
            q.mode,
            q.source,
            q.worldQuote,
            stockDaySource(q.source) ? historyPath(q, range) : null,
          ]),
          session,
          range,
        ])}
        market={market}
        real={real}
        observations={observations}
        choose={choose}
        rows={chosen}
        picked={picked}
        remove={(id) => pick(picked.filter((p) => p.id !== id))}
        session={session}
        range={range}
      />
    </>
  )
}

export default function StockCompare(props: StudyProps) {
  const rows = studyQuotes(props)
  return (
    <section className="stock-study" data-testid="stock-compare" aria-label="多股对比">
      <Comparison {...props} key={props.market + rows[0]?.source} rows={rows} />
    </section>
  )
}
