import type { Quote } from '@marketverse/shared'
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
}: {
  q: Quote
  change?: number
  frozen?: boolean
  missing?: string
  pair?: ReturnType<typeof adjacentClose>
}) {
  const { date, stamp, at, source } = snapshotCaption(q, frozen)
  const movement = frozen ? undefined : (change ?? pair?.relative)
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
