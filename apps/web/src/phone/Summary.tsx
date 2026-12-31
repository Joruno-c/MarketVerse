import type { Quote, RealPoint } from '@marketverse/shared'
import { closingTrace } from './closingTrace'
import { snapshotCaption } from './snapshotCaption'
import type { adjacentClose } from './comparison'
import { money, pct, sign, unit } from '../state'
import './summary.css'

export function Summary({
  q,
  change,
  frozen,
  missing,
  pair,
  daily,
}: {
  daily: readonly RealPoint[]
  q: Quote
  change?: number
  frozen?: boolean
  missing?: string
  pair?: ReturnType<typeof adjacentClose>
}) {
  const { date, stamp, at, source } = snapshotCaption(q, frozen)
  const line =
    !frozen && !missing && (q.mode === 'demo' || pair) ? closingTrace(q, daily) : undefined
  const session = (time: number) => new Date(time * 1000).toISOString().slice(0, 10)
  const movement = frozen ? undefined : (change ?? pair?.relative)
  return (
    <div className="phone-snapshot" data-testid="phone-snapshot">
      <div>
        <b>
          {unit(q)}
          {money(q.price)} <small>{q.currency}</small>
        </b>
        {line && (
          <div className="snapshot-trace">
            <div
              className="snapshot-trace-drawing"
              role="img"
              data-testid="close-trace"
              aria-label={
                q.symbol +
                (q.mode === 'demo' ? ' 模拟日线' : ' 日线收盘，复权口径未列') +
                '，最近 ' +
                line.count +
                ' 个数据点，从 ' +
                session(line.first.time) +
                ' 的 ' +
                money(line.first.value) +
                ' 到 ' +
                session(line.last.time) +
                ' 的 ' +
                money(line.last.value) +
                ' ' +
                q.currency
              }
            >
              <small>日线</small>
              <svg viewBox="0 0 82 20" preserveAspectRatio="none" aria-hidden>
                <line
                  x1="2"
                  x2="78"
                  y1={line.baseline}
                  y2={line.baseline}
                  stroke="currentColor"
                  strokeDasharray="2 3"
                  opacity=".4"
                />
                <polyline
                  points={line.points}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                />
                <circle cx="78" cy={line.endpoint} r="2.3" fill="currentColor" />
              </svg>
            </div>
          </div>
        )}
        {movement !== undefined ? (
          <span
            className={sign(movement)}
            title={pair ? pair.start + ' 至 ' + date + ' 的相邻收盘比较，复权口径未列' : undefined}
          >
            <em>
              {pair
                ? '收盘比较'
                : q.market === 'CRYPTO' && q.mode !== 'demo'
                  ? '24 小时'
                  : q.mode === 'demo'
                    ? '今日'
                    : '较前收'}
            </em>
            {pct(movement)}
          </span>
        ) : (
          <span>
            {frozen ? (
              <strong role="status" title="旧报价不计入排行和估值">
                不计入排行和估值
              </strong>
            ) : (
              '涨跌幅未提供'
            )}
          </span>
        )}
      </div>
      <small>
        <span>
          {source}
          {pair ? ' · 复权未列' : ''}
        </span>
        <time dateTime={at}>{stamp}</time>
      </small>
      {missing && (
        <strong>
          {missing} 暂无报价，已切换到 {q.symbol}
        </strong>
      )}
    </div>
  )
}
