import { useEffect, useRef, useState } from 'react'
import type { CryptoVenueReport, WorldItem } from '@marketverse/shared'
import { Activity, X } from 'lucide-react'
import { venuePayload } from './data'
import { readVenueReport } from './venueReport'
import './venues.css'

const levels = { high: '高', medium: '中', low: '低', very_low: '很低', none: '无' }
const statuses = { ok: '正常', warning: '来源提示需留意', unknown: '状态未明', stale: '数据已过期' }
function moment(t: string) {
  return (
    <time dateTime={t}>
      {t.slice(0, 10)} {t.slice(11, 19)} UTC
    </time>
  )
}
const numbers = new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 10 })
const amount = (v: number) => (v < 0.000001 && v > 0 ? v.toExponential(7) : numbers.format(v))

function Results({ value, symbol }: { value: CryptoVenueReport; symbol: string }) {
  const [limit, more] = useState(4)
  const { quality: q, markets } = value
  return (
    <div data-testid="venues-result">
      {q ? (
        <>
          {q.stale ? (
            <p className="at-vwarn" data-testid="venues-stale">
              流动性资料已过期，暂不显示当前评级和活跃数量。
            </p>
          ) : (
            <>
              <div className="at-vfigures">
                <span>
                  流动性<b>{q.level ? levels[q.level] : '—'}</b>
                </span>
                <span>
                  活跃平台<b>{q.exchanges ?? '—'}</b>
                </span>
                <span>
                  活跃交易对<b>{q.pairs ?? '—'}</b>
                </span>
              </div>
              <small className={q.status === 'warning' ? 'at-vwarn' : ''}>
                数据质量 · {statuses[q.status]}
              </small>
            </>
          )}
          <small>资料时间 · {moment(q.asOf)}</small>
        </>
      ) : (
        <p>暂缺流动性资料。</p>
      )}
      {!markets ? (
        <p>交易对明细暂不可用。</p>
      ) : markets.length === 0 ? (
        <p>来源未列出交易对。</p>
      ) : (
        <>
          <strong>交易对快照 · {markets.length} 条</strong>
          {markets.slice(0, limit).map((v, i) => (
            <article key={i} data-testid="venues-row">
              <div>
                <b>{v.name}</b>
                <span>
                  {symbol}/{v.quote}
                </span>
              </div>
              <div>
                <span>原价</span>
                <b>
                  {amount(v.price)} {v.quote}
                </b>
              </div>
              <div>
                <span>折合美元</span>
                <span>{amount(v.usd)} USD</span>
              </div>
              <div>
                <span>成交额</span>
                <span>{v.volumeUsd === undefined ? '—' : amount(v.volumeUsd) + ' USD'}</span>
              </div>
              <small>{moment(v.time)}</small>
            </article>
          ))}
          {markets.length > 4 && (
            <button
              type="button"
              className="at-vmore"
              onClick={() => more(limit >= markets.length ? 4 : limit + 8)}
            >
              {limit >= markets.length
                ? '收起明细'
                : '再看 ' + Math.min(8, markets.length - limit) + ' 条'}
            </button>
          )}
        </>
      )}
      <small>CoinLore · 读取于 {moment(value.checkedAt)}</small>
      <p>最多列出 50 条，不同场所时间可能不同。仅供核对，不影响主报价、建筑高度和持仓估值。</p>
    </div>
  )
}

export function VenuePanel({ item }: { item: WorldItem }) {
  const [state, set] = useState<CryptoVenueReport | string | null>()
  const pending = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => pending.current?.abort(), [])
  function close() {
    pending.current?.abort()
    pending.current = undefined
    set(undefined)
  }
  async function request() {
    if (pending.current) return
    const ctrl = new AbortController()
    pending.current = ctrl
    set(null)
    try {
      const data = await venuePayload(item.id, ctrl.signal)
      if (!ctrl.signal.aborted) set(readVenueReport(data, item))
    } catch (err) {
      if (!ctrl.signal.aborted)
        set(
          err instanceof Error && err.name === 'Error' ? err.message : '资料读取中断，请稍后重试。',
        )
    } finally {
      if (pending.current === ctrl) pending.current = undefined
    }
  }
  if (state === undefined)
    return (
      <div className="at-cal-launch">
        <button type="button" className="at-history" data-testid="venues-open" onClick={request}>
          <Activity size={15} />
          查流动性与交易对
        </button>
        <p>点击后按项目编号 C{item.ref} 查询 CoinLore。仅查当前项目。</p>
      </div>
    )
  return (
    <section className="at-venues" aria-label="流动性与交易对">
      <div className="at-venue-heading">
        <Activity size={15} />
        <strong>流动性与交易对</strong>
        <small>C{item.ref}</small>
        <button type="button" onClick={close} data-testid="venues-close" aria-label="关闭交易对">
          <X size={16} />
        </button>
      </div>
      {state === null ? (
        <p role="status">正在核对交易场所…</p>
      ) : typeof state === 'string' ? (
        <div data-testid="venues-error">
          <p role="status">{state}</p>
          <button type="button" className="at-vmore" onClick={request}>
            重试
          </button>
        </div>
      ) : (
        <Results symbol={item.symbol} value={state} />
      )}
    </section>
  )
}
