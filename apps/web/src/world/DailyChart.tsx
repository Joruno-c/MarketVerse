import { useMemo, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { WorldHistory } from '@marketverse/shared'
import type { ChartBar } from '../ChartData'
import { Graph } from '../Chart'
import { barPrice, chartModel, checkedBars, dayOf } from './candles'
import './dailyChart.css'

const volumes = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 8 })

function CandlePlot({
  bars,
  currency,
  source,
}: {
  bars: ChartBar[]
  currency: string
  source: string
}) {
  const last = bars.length - 1
  const [index, setIndex] = useState(last)
  const [count, changeCount] = useState(20)
  const [end, setEnd] = useState(bars.length)
  const position = Math.min(last, index)
  const current = bars[position]
  const { start, high, low, step, frames } = useMemo(
    () => chartModel(bars, position, count, end),
    [bars, position, count, end],
  )
  const move = (to: number) => {
    const next = Math.min(last, Math.max(0, to))
    setIndex(next)
    if (next < start || next >= start + frames.length)
      setEnd(next < start ? next + count : next + 1)
  }
  const select = (event: PointerEvent<SVGSVGElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    if (!width) return
    const k = Math.floor(((event.clientX - left) / width) * frames.length)
    move(start + Math.min(frames.length - 1, Math.max(0, k)))
  }
  const coin = source === 'CoinLore · UTC 已完成日线'
  const kraken = source === 'Kraken · UTC 已完成日线'
  const quantity = coin ? '成交额（美元）' : kraken ? '成交量（基础币）' : '来源成交量'
  const publicDays = source.startsWith('AShareAPI')
  const hasVolume = bars.some((b) => b.volume !== undefined)
  const amount =
    current.volume === undefined
      ? '未核实'
      : current.volume > 0 && current.volume < 1e-8
        ? current.volume.toPrecision(5)
        : volumes.format(current.volume)
  const arialabel =
    dayOf(current) +
    '，开盘 ' +
    barPrice(current.open) +
    '，最高 ' +
    barPrice(current.high) +
    '，最低 ' +
    barPrice(current.low) +
    '，收盘 ' +
    barPrice(current.close) +
    ' ' +
    currency +
    '，' +
    quantity +
    ' ' +
    amount
  return (
    <div data-testid="daily-candles" className="daily-candles">
      <div className="dc-control">
        <button
          aria-label="上一交易日"
          disabled={position === 0}
          onClick={() => move(position - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <time dateTime={dayOf(current)}>{dayOf(current)}</time>
        <button
          aria-label="下一交易日"
          disabled={position === last}
          onClick={() => move(position + 1)}
        >
          <ChevronRight size={16} />
        </button>
        {bars.length > 20 ? (
          <select
            aria-label="日 K 线窗口"
            value={count}
            onChange={(e) => {
              changeCount(Number(e.target.value))
              setEnd(position + 1)
            }}
          >
            {[20, 60, 120, 367]
              .filter((_, k, a) => !k || a[k - 1] < bars.length)
              .map((n) => (
                <option key={n} value={n}>
                  {n >= bars.length ? '全部' : n + ' 日'}
                </option>
              ))}
          </select>
        ) : (
          <small>
            {position + 1} / {bars.length}
          </small>
        )}
      </div>
      <div className="dc-values" aria-live="polite" aria-atomic="true">
        <span>
          开 <b>{barPrice(current.open)}</b>
        </span>
        <span>
          收{' '}
          <b
            className={
              current.close > current.open ? 'up' : current.close < current.open ? 'down' : ''
            }
          >
            {barPrice(current.close)}
          </b>
        </span>
        <span>
          高 <b>{barPrice(current.high)}</b>
        </span>
        <span>
          低 <b>{barPrice(current.low)}</b>
        </span>
      </div>
      <div className="dc-scale">
        <span>
          {currency} · 最高 {barPrice(high)}
        </span>
        <span>最低 {barPrice(low)}</span>
      </div>
      <svg
        viewBox={hasVolume ? '0 0 300 184' : '0 0 300 142'}
        preserveAspectRatio="none"
        role="slider"
        tabIndex={0}
        aria-label="按交易日查看开高低收"
        aria-valuemin={1}
        aria-valuemax={bars.length}
        aria-valuenow={position + 1}
        aria-valuetext={arialabel}
        onKeyDown={(e) => {
          if (e.key === 'Home') move(0)
          else if (e.key === 'End') move(last)
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') move(position - 1)
          else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') move(position + 1)
          else return
          e.preventDefault()
        }}
        onPointerDown={select}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons) select(e)
        }}
      >
        {[12, 70, 128, 140].map((y) => (
          <path
            key={y}
            d={'M0 ' + y + 'h300'}
            stroke="#37516e"
            strokeDasharray={y === 140 ? undefined : '3 4'}
            opacity=".7"
          />
        ))}
        {frames.map(({ bar, selected, x, body, wick, top, size, color, volume }) => (
          <g key={bar.time} fill={color}>
            {selected && (
              <>
                <rect
                  x={x - step / 2}
                  width={step}
                  y="2"
                  height="180"
                  fill="#7daaff"
                  fillOpacity=".12"
                />
                <path d={'M' + x + ' 2v180'} stroke="#a3c9ff" strokeDasharray="4 3" opacity=".8" />
              </>
            )}
            <line
              x1={x}
              y1={wick[0]}
              x2={x}
              y2={wick[1]}
              stroke={color}
              strokeWidth={Math.min(body, 1.6)}
            />
            <rect
              x={x - body / 2}
              y={top}
              width={body}
              height={size}
              rx={Math.min(body / 8, 1.3)}
            />
            {volume !== undefined && (
              <rect
                x={x - body / 2}
                y={181 - volume}
                width={body}
                height={volume}
                opacity={selected ? 0.92 : 0.51}
              />
            )}
          </g>
        ))}
      </svg>
      <div className="dc-scale">
        <span>{dayOf(frames[0].bar).slice(5)}</span>
        <span>{dayOf(frames.at(-1)!.bar).slice(5)}</span>
      </div>
      <div className="dc-quantity">
        {quantity} <b>{amount}</b>
        {last > position && <button onClick={() => move(last)}>回到最近</button>}
      </div>
      <p>
        颜色比较当天收盘和开盘。
        {coin
          ? '按 UTC 自然日统计，柱高表示当日美元成交额，报零时不画柱。'
          : kraken
            ? '按 UTC 自然日统计，柱高表示当日基础币成交量。报零时不画柱。'
            : source.startsWith('MoneyTree')
              ? '价格未复权，成交量按手换算为股。'
              : source.startsWith('EODHD')
                ? '价格未复权，成交量仅按拆股调整。'
                : publicDays
                  ? hasVolume
                    ? '复权口径未列。只为核实过股数的日期绘制量柱。'
                    : '复权口径未列。成交量单位未核实，仅展示开高低收。'
                  : '复权口径和成交量单位未注明。'}
      </p>
    </div>
  )
}

export function DailyChart({
  series,
  currency,
  stockBars,
}: {
  series: WorldHistory
  currency: string
  stockBars?: ChartBar[]
}) {
  const [line, setLine] = useState(false)
  const bars = useMemo(() => stockBars ?? checkedBars(series), [series, stockBars])
  return (
    <div className="at-series">
      <p>
        {series.source} · {series.points.length} 根
      </p>
      {bars && series.source === 'MoneyTree · 沪市未复权日线' && (
        <p>末日 {dayOf(bars[bars.length - 1])} 有 XD 除息标记。跨日价差不含现金分红。</p>
      )}
      {bars && (
        <div className="dc-tabs" role="group" aria-label="图表样式">
          <button onClick={() => setLine(false)} aria-pressed={!line}>
            日 K 线 · {bars.length}
          </button>
          <button onClick={() => setLine(true)} aria-pressed={line}>
            收盘走势
          </button>
        </div>
      )}
      {bars && !line ? (
        <CandlePlot bars={bars} source={series.source} currency={currency} />
      ) : (
        <Graph range="1Y" points={series.points} />
      )}
      {bars && !line && bars.length < series.points.length && (
        <p>只画最近连续核实的 {bars.length} 日。完整收盘序列见「收盘走势」。</p>
      )}
    </div>
  )
}
