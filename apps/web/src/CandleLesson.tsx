import { useState } from 'react'
import type { Quote } from '@marketverse/shared'
import type { ChartBar } from './ChartData'
import { candleGeometry, locatePrice, prices, type CandlePrice } from './candlePractice'
import { formatPrice } from './chartPrice'
import { sampleTime } from './proChartData'
import { usePrefs } from './state'
import './CandleLesson.css'

export function CandleLesson({ bar, q }: { bar: ChartBar; q: Quote }) {
  const [focus, choose] = useState<CandlePrice>('open')
  const reverse = usePrefs((s) => s.reverse)
  const g = candleGeometry(bar)
  const tone =
    bar.open === bar.close ? '#bdcfe6' : bar.close > bar.open !== reverse ? '#2bdbad' : '#ff667e'
  const cy = g[focus]
  return (
    <div className="dt-candle">
      <h3>
        <strong>{q.symbol} · 日 K</strong>
        <span>模拟 · {sampleTime(bar.time)}</span>
      </h3>
      <div className="dc-body">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 76 100">
          <path
            d="M5 9H71 M5 50H71 M5 91H71"
            stroke="#687fa3"
            strokeDasharray="2 4"
            opacity=".62"
          />
          <path d={'M35 ' + g.high + ' V' + g.low} stroke={tone} strokeWidth="2.5" />
          {g.height < 1 ? (
            <path d={'M20 ' + (g.top + g.height / 2) + ' H50'} stroke={tone} strokeWidth="2" />
          ) : (
            <rect x="20" y={g.top} width="30" height={g.height} fill={tone} />
          )}
          <path d={'M6 ' + cy + ' H71'} stroke="#09152b" strokeWidth="3.5" />
          <path d={'M6 ' + cy + ' H71'} stroke="#ffdc89" strokeWidth="1.6" />
          <circle cx="35" cy={cy} r="4.5" fill="#08152c" stroke="#ffdc89" strokeWidth="2.5" />
        </svg>
        <div role="group" aria-label={'选择要定位的价格，单位 ' + q.currency}>
          {prices.map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-pressed={focus === key}
              onClick={() => choose(key)}
            >
              <span>{label}</span>
              <strong>{formatPrice(bar[key])}</strong>
            </button>
          ))}
        </div>
      </div>
      <p>
        <span>点价格看位置 · {q.currency}</span>
        <strong>{locatePrice(bar, focus)}</strong>
      </p>
    </div>
  )
}
