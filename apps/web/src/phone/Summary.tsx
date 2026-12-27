import type { Quote } from '@marketverse/shared'
import { adjacentClose } from './comparison'
import { cachedHistory, historyPath, stockDaySource } from '../ChartData'
import { money, pct, sign, unit } from '../state'
import './summary.css'

export function Summary({
  q,
  change,
  frozen,
  missing,
}: {
  q: Quote
  change?: number
  frozen?: boolean
  missing?: string
}) {
  const daily = stockDaySource(q.source)
  const pair =
    !frozen && change === undefined && daily
      ? adjacentClose(q, cachedHistory(historyPath(q, '1Y')))
      : undefined
  const movement = frozen ? undefined : (change ?? pair?.relative)
  const date = q.timestamp.slice(0, 10)
  const stamp = daily ? date : date.slice(5) + ' ' + q.timestamp.slice(11, 16) + ' UTC'
  const tag = frozen
    ? '旧报价'
    : daily
      ? q.source.includes('盘中')
        ? '盘中参考'
        : '日线参考'
      : q.mode === 'demo'
        ? '模拟'
        : q.mode === 'live'
          ? '实时'
          : '延迟'
  const source = daily ? 'AShareAPI' : q.mode === 'demo' ? 'MarketVerse' : q.source
  return (
    <div className="phone-snapshot" data-testid="phone-snapshot">
      <div>
        <b>
          {unit(q)}
          {money(q.price)} <small>{q.currency}</small>
        </b>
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
          <span>{frozen ? '等待更新' : '涨跌幅未提供'}</span>
        )}
      </div>
      <small>
        <span>
          {source} · {tag}
          {pair ? ' · 复权未列' : ''}
        </span>
        <time dateTime={daily ? date : q.timestamp}>{stamp}</time>
      </small>
      {missing && (
        <strong>
          {missing} 暂无报价，已切换到 {q.symbol}
        </strong>
      )}
    </div>
  )
}
