import { ChevronDown } from 'lucide-react'
import type { Tower } from '@marketverse/city-engine'
import type { Quote } from '@marketverse/shared'
import { observation } from './growth/explain'
import { guideHeight, type GuideBasis } from './growth/guideHeight'
import type { GrowthView } from './growth/store'
import { compact, pct } from './state'
import './DottieHeight.css'

const scales = { cap: '按市值', short: '短期价格', long: '长期成长' }
const labels = { Demo: '模拟', Live: '实时', Delayed: '延迟' }

// A common ground line and a single scale, irrespective of viewport.
// This is an explanatory sketch, never a second animated city.
function Pair({ initial, current }: { initial: number; current: number }) {
  const unit = 80 / Math.max(initial, current)
  const base = 93 - initial * unit
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 90 100">
      <path stroke="#33536a" d="M4 93H87 M4 73H87 M4 53H87 M4 33H87 M4 13H87" />
      {[initial, current].map((n, i) => {
        const x = i ? 51 : 12,
          y = 93 - n * unit
        const top = i ? '#95efe2' : '#b8d2ee',
          front = i ? '#258b8c' : '#477197',
          side = i ? '#16535e' : '#284c6e'
        return (
          <g key={i}>
            <rect x={x} y={y} width="20" height={93 - y} fill={front} />
            <path d={`M${x + 20} ${y}l7 -4V89l-7 4Z`} fill={side} />
            <path d={`M${x} ${y}l7 -4h20l-7 4Z`} fill={top} />
            <path
              d={`M${x + 5} ${y + 3}V91 M${x + 10} ${y + 3}V91 M${x + 15} ${y + 3}V91`}
              stroke={top}
              strokeWidth="1.6"
              strokeDasharray="3 2"
            />
          </g>
        )
      })}
      <path d={`M4 ${base}H86`} stroke="#ffdb8c" strokeDasharray="4 3" strokeWidth="1.4" />
    </svg>
  )
}

export default function DottieHeight({
  q,
  tower,
  model,
  basis,
  real,
  frozen,
  open,
}: {
  q: Quote
  tower: Tower
  model?: GrowthView
  basis: GuideBasis
  real: boolean
  frozen: boolean
  open: () => void
}) {
  const data = guideHeight(q, tower, model, basis, real, frozen)
  return (
    <details
      className="dg-height"
      data-testid="dottie-height"
      data-id={q.id}
      onToggle={(e) => {
        if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: 'nearest' })
      }}
    >
      <summary>
        <strong>看当前的 {q.symbol}</strong>
        <span>{scales[basis]}</span>
        <ChevronDown size={15} aria-hidden />
      </summary>
      {data.kind === 'wait' ? (
        <span className="dh-explain">{data.text}</span>
      ) : (
        <>
          <div className="dh-source">
            {data.kind === 'cap' ? '模拟' : labels[data.mode]} · {q.source}
            <br />
            {observation(q.source, q.timestamp)}
          </div>
          {data.kind === 'cap' ? (
            <>
              <dl>
                <div>
                  <dt>市值</dt>
                  <dd>
                    {compact(data.cap)} {q.currency}
                  </dd>
                </div>
                <div>
                  <dt>目标楼高</dt>
                  <dd>{data.height.toFixed(2)}</dd>
                </div>
              </dl>
              <span className="dh-explain">市值按所在市场的尺度换算。楼高两倍不代表市值两倍。</span>
            </>
          ) : (
            <>
              <div className="dh-pair">
                <Pair initial={data.initial} current={data.height} />
                <dl>
                  <div>
                    <dt>起始楼高</dt>
                    <dd>{data.initial.toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt>目标楼高</dt>
                    <dd>{data.height.toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt>{q.market === 'CRYPTO' ? '近 24 小时' : '当日涨跌'}</dt>
                    <dd>{data.daily === undefined ? '缺报' : pct(data.daily)}</dd>
                  </div>
                  <div>
                    <dt>较起点价格</dt>
                    <dd>{pct(data.growth * 100)}</dd>
                  </div>
                </dl>
              </div>
              <div className="dh-caption">
                <i aria-hidden />
                起点 {data.since} · 左为起始，右为目标
              </div>
              <span className="dh-explain">
                {data.reason}。{data.bound && '当前楼高已' + data.bound + '。'}
                楼高用城市刻度，百分比按价格计算。
              </span>
            </>
          )}
          <button type="button" onClick={open}>
            查看 {q.symbol} 的建筑
          </button>
        </>
      )}
    </details>
  )
}
