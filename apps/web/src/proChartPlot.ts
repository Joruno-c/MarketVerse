import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  TickMarkType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts'
import type { Quote } from '@marketverse/shared'
import {
  sampleTime,
  type Analysis,
  type Measures,
  type Overlay,
  type Subplot,
} from './proChartData'

export const traces: Record<Overlay | Subplot, [keyof Measures, string, string][]> = {
  MA: [
    ['ma5', 'MA5', '#ffcd73'],
    ['ma10', 'MA10', '#66cefa'],
    ['ma20', 'MA20', '#c6a2ff'],
  ],
  BOLL: [
    ['upper', '上轨', '#68d6ec'],
    ['ma20', '中轨', '#ffcd73'],
    ['lower', '下轨', '#c6a2ff'],
  ],
  均价: [['average', '样本均价', '#ffcd73']],
  MACD: [
    ['dif', 'DIF', '#67d3ff'],
    ['dea', 'DEA', '#ffcd73'],
  ],
  RSI: [['rsi', 'RSI14', '#c6a2ff']],
  成交量: [],
  无: [],
}

const price = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
const precise = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 10,
})
export const formatPrice = (v?: number) => {
  if (v === undefined || !Number.isFinite(v)) return '—'
  if (!v || Math.abs(v) >= 1) return price.format(v)
  if (Math.abs(v) < 1e-9) return v.toPrecision(4)
  return precise.format(Number(v.toPrecision(6)))
}
const quantity = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 2 })
export const formatVolume = (v?: number) =>
  v !== undefined ? (v > 0 && v < 0.01 ? v.toPrecision(3) : quantity.format(v)) : '—'

export type PlotView = {
  range: { from: number; to: number }
  keyboard?: number
}
type Config = {
  candles: boolean
  zone?: Quote['market']
  reverse: boolean
  overlay: Overlay
  subplot: Subplot
  select: (index?: number) => void
  previous?: PlotView
}
const stamp = (time: number) => time as UTCTimestamp

// Keep the chart and its viewport alive as ticks come in. All panes use
// exactly the same time scale, including keyboard and touch selection.
export function makePlot(
  element: HTMLDivElement,
  { candles, zone, reverse, overlay, subplot, select, previous }: Config,
) {
  const when = (time: Time) => sampleTime(Number(time), zone)
  const chart = createChart(element, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      attributionLogo: false,
      textColor: '#98adc7',
      fontSize: 11,
      panes: { separatorColor: '#29384b', separatorHoverColor: '#476580' },
    },
    grid: {
      vertLines: { color: '#192739' },
      horzLines: { color: '#213247', style: LineStyle.Dashed },
    },
    timeScale: {
      fixLeftEdge: true,
      fixRightEdge: true,
      minBarSpacing: 0.2,
      borderColor: '#283750',
      timeVisible: !!zone,
      secondsVisible: !!zone,
      tickMarkFormatter: (time: Time, tick: TickMarkType) => {
        const label = when(time)
        if (zone) return label.slice(11)
        return tick === TickMarkType.Year ? label.slice(0, 4) : label.slice(5)
      },
    },
    localization: { locale: 'zh-CN', timeFormatter: when },
    crosshair: {
      mode: CrosshairMode.Normal,
      horzLine: { color: '#91a8c7', labelBackgroundColor: '#33577c' },
      vertLine: { color: '#91a8c7', labelBackgroundColor: '#33577c' },
    },
    rightPriceScale: { borderColor: '#263850', scaleMargins: { top: 0.1, bottom: 0.1 } },
    handleScroll: { vertTouchDrag: false },
  })
  const up = reverse ? '#ff667e' : '#2bdbad'
  const down = reverse ? '#2bdbad' : '#ff667e'
  const color = (v: number) => (v > 0 ? up : v < 0 ? down : '#94a6bd')
  const options = {
    priceFormat: { type: 'custom' as const, formatter: formatPrice, minMove: 1e-10 },
    priceLineStyle: LineStyle.Dashed,
  }
  const candlestick = candles
    ? chart.addSeries(CandlestickSeries, {
        ...options,
        upColor: up,
        downColor: down,
        wickUpColor: up,
        wickDownColor: down,
        borderVisible: false,
      })
    : null
  const line = !candles
    ? chart.addSeries(AreaSeries, {
        ...options,
        lineColor: '#52acff',
        lineWidth: 2,
        topColor: 'rgba(52,147,255,0.36)',
        bottomColor: 'rgba(52,147,255,0.015)',
      })
    : null
  const histogram =
    subplot === '成交量' || subplot === 'MACD'
      ? chart.addSeries(
          HistogramSeries,
          {
            ...options,
            priceLineVisible: false,
            lastValueVisible: false,
            priceFormat:
              subplot === '成交量'
                ? { type: 'custom', formatter: formatVolume, minMove: 0.0001 }
                : options.priceFormat,
          },
          1,
        )
      : null
  const curves = [overlay, subplot].flatMap((set, pane) =>
    traces[set].map(([key, , color]) => {
      const series = chart.addSeries(
        LineSeries,
        {
          ...options,
          priceLineVisible: false,
          lastValueVisible: false,
          lineWidth: pane ? 2 : 1,
          color,
          crosshairMarkerRadius: 3,
        },
        pane,
      )
      if (key === 'rsi') {
        for (const price of [30, 70])
          series.createPriceLine({
            price,
            color: '#466486',
            lineStyle: LineStyle.Dashed,
            lineWidth: 1,
            axisLabelVisible: false,
          })
      }
      return { key, series }
    }),
  )
  if (subplot !== '无') {
    chart.panes()[0].setStretchFactor(3.1)
    chart.panes()[1].setStretchFactor(1)
  }
  let rows: Analysis[] = []
  let keyboard = previous?.keyboard
  let paint = 0
  chart.subscribeCrosshairMove((e) => {
    // Repainting after a pan or a tick reprojects the *old* cursor position.
    // Only an actual user gesture should override a keyboard selection.
    if (keyboard !== undefined && !e.sourceEvent) return
    keyboard = undefined
    const index = typeof e.time === 'number' ? rows.findIndex((p) => p.time === e.time) : -1
    select(index >= 0 ? index : undefined)
  })
  const scale = chart.timeScale()
  let view = previous?.range
  scale.subscribeVisibleLogicalRangeChange((range) => {
    if (range && range.to > range.from && element.clientWidth) view = range
  })
  function drawCursor() {
    cancelAnimationFrame(paint)
    paint = requestAnimationFrame(() => {
      if (keyboard === undefined || !element.clientWidth) return
      const point = rows[keyboard]
      if (point && scale.getVisibleLogicalRange())
        chart.setCrosshairPosition(point.value, stamp(point.time), candlestick ?? line!)
    })
  }
  function focus(index: number) {
    const point = rows[index]
    if (!point) return
    keyboard = index
    const range = scale.getVisibleLogicalRange()
    if (range && (index < range.from || index > range.to)) {
      const width = range.to - range.from
      const from = index < range.from ? index : index - width
      scale.setVisibleLogicalRange({ from, to: from + width })
    }
    select(index)
    drawCursor()
  }
  function zoom(factor: number) {
    const range = scale.getVisibleLogicalRange()
    if (!range || !factor) {
      scale.fitContent()
    } else {
      const count = Math.min(rows.length, Math.max(5, (range.to - range.from + 1) * factor))
      const edge = keyboard === undefined ? range.to : keyboard + (count - 1) / 2
      const to = Math.min(rows.length - 1, Math.max(count - 1, edge))
      scale.setVisibleLogicalRange({ from: to - count + 1, to })
    }
    if (keyboard !== undefined) drawCursor()
  }
  function update(next: Analysis[]) {
    const reset = !rows.length
    rows = next
    candlestick?.setData(rows.map((p) => ({ ...p.bar!, time: stamp(p.time) })))
    line?.setData(rows.map((p) => ({ time: stamp(p.time), value: p.value })))
    histogram?.setData(
      rows.map((p, i) => {
        const time = stamp(p.time)
        const value = subplot === 'MACD' ? p.macd : p.volume
        if (value === undefined) return { time }
        const delta =
          subplot === 'MACD' ? value : p.value - (p.bar?.open ?? rows[i - 1]?.value ?? p.value)
        return { time, value, color: color(delta) + 'bf' }
      }),
    )
    for (const { key, series } of curves)
      series.setData(
        rows.map((p) => {
          const time = stamp(p.time)
          const value = p[key]
          return value === undefined ? { time } : { time, value }
        }),
      )
    if (reset) {
      const count = zone
        ? rows.length
        : Math.min(rows.length, Math.max(32, Math.min(100, Math.floor(element.clientWidth / 9))))
      scale.setVisibleLogicalRange(
        previous?.range ?? { from: rows.length - count, to: rows.length - 1 },
      )
    }
    if (keyboard !== undefined) drawCursor()
  }
  return {
    focus,
    zoom,
    update,
    snapshot: (): PlotView | undefined => view && { range: view, keyboard },
    destroy: () => {
      cancelAnimationFrame(paint)
      chart.remove()
    },
  }
}
