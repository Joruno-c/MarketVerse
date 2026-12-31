import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tiers } from '@marketverse/city-engine'
import type { Quote } from '@marketverse/shared'
import { money, pct, sign, unit } from '../state'
import { ActivityReadout, modes } from './Metrics'
import { growthDate } from './store'
import { observation, type explainGrowth } from './explain'

function Wait({ since, up, next }: { since: number; up: boolean; next: number }) {
  const remaining = () => Math.max(0, Math.ceil((since + 5000 - performance.now()) / 1000))
  const [seconds, show] = useState(remaining)
  useEffect(() => {
    const id = setInterval(
      () => show(Math.max(0, Math.ceil((since + 5000 - performance.now()) / 1000))),
      250,
    )
    return () => clearInterval(id)
  }, [since])
  return (
    <p>
      装修分{up ? '超过升档线' : '低于降档线'}，持续 5 秒后{up ? '升至' : '降至'}
      {tiers[next]}，还需约 {seconds} 秒。
    </p>
  )
}
export function GrowthExplanation({
  q,
  data,
  onHeightArrival,
  chart,
}: {
  q: Quote
  data: ReturnType<typeof explainGrowth>
  onHeightArrival?: () => void
  chart: () => void
}) {
  const [open, toggle] = useState(false)
  const start = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!onHeightArrival) return
    if (data.ok && !open) {
      toggle(true)
      return
    }
    // The architecture tab is lazy and the narrow sheet may still be
    // expanding. Run once, after commit, never for subsequent ticks.
    const frame = requestAnimationFrame(() => {
      const node = start.current
      if (node) {
        node.focus({ preventScroll: true })
        node.scrollIntoView({ block: 'start' })
      }
      onHeightArrival()
    })
    return () => cancelAnimationFrame(frame)
  }, [onHeightArrival, data.ok, open])
  if (!data.ok)
    return (
      <section ref={start} tabIndex={-1} className="growth-why">
        <h4>成长记录</h4>
        {data.reason}
        {data.last && <p>最后可信报价 {observation(q.source, data.last)}</p>}
      </section>
    )
  const v = data.view
  return (
    <details
      data-testid="growth-why"
      data-id={q.id}
      className="growth-why"
      open={open}
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary ref={start}>
        {data.reason}
        {v.bound ? ' · ' + v.bound : ''}
      </summary>
      <h4>成长记录 · {v.longTerm ? '长期' : '短期'}价格</h4>
      <p>
        {q.symbol} · {q.currency} · {modes[v.info.mode]}行情 · {q.source} ·{' '}
        {observation(q.source, q.timestamp)}
      </p>
      <dl>
        <div>
          <dt>成长起点</dt>
          <dd>
            {growthDate(v)} · {unit(q)}
            {money(v.point.price)}
          </dd>
        </div>
        <div>
          <dt>现价</dt>
          <dd>
            {unit(q)}
            {money(q.price)}
          </dd>
        </div>
        <div>
          <dt>前收</dt>
          <dd>{data.previous === undefined ? '前收不可核实' : unit(q) + money(data.previous)}</dd>
        </div>
        <div>
          <dt>{q.market === 'CRYPTO' ? '24 小时' : '当日涨跌'}</dt>
          <dd className={sign(data.daily ?? 0)}>
            {data.daily === undefined ? '—' : pct(data.daily)}
          </dd>
        </div>
        <div>
          <dt>相对成长起点</dt>
          <dd className={sign(data.growth)}>{pct(data.growth * 100)}</dd>
        </div>
        <div>
          <dt>起始楼高</dt>
          <dd>{v.point.baseHeight.toFixed(2)}</dd>
        </div>
        <div>
          <dt>目标楼高</dt>
          <dd>
            {v.height.toFixed(2)} · 基准的 {(data.multiplier * 100).toFixed(2)}%
          </dd>
        </div>
        <div>
          <dt>装修分</dt>
          <dd>{(v.luxury * 100).toFixed(1)}%</dd>
        </div>
        <div>
          <dt>价格装修 · 五档</dt>
          <dd aria-live="polite">{tiers[v.grade]}</dd>
        </div>
      </dl>
      {open && v.next !== undefined && v.since !== undefined && (
        <Wait key={v.since} since={v.since} next={v.next} up={v.next > v.grade} />
      )}
      <p>
        {v.longTerm
          ? '长期楼高平滑变化，装修分为可比价比值除以该比值加一。'
          : '可比价比值按增益 ' +
            v.anchor.gain +
            ' 次方映射，楼高限制在基准的 60% 至 180%。装修分为 0.5 + 2.5 × ln(可比价比值)，限制在 0 至 1。'}{' '}
        成交量只改变街景活跃度。
      </p>
      <ActivityReadout info={v.info} />
      <p>图表只显示可用区间，可能不包含这次报价。</p>
      <button className="growth-link" onClick={chart}>
        查看对应图表
      </button>
    </details>
  )
}
