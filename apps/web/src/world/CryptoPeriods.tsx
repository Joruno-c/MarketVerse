import type { WorldItem } from '@marketverse/shared'
import { pct, sign } from '../state'

export const periodLabels = ['1 小时', '24 小时', '7 天']
export function CryptoPeriods({ item, detail = false }: { item: WorldItem; detail?: boolean }) {
  const q = item.quote,
    m = item.cryptoMoves
  if (!q || !m || item.market !== 'CRYPTO' || q.timestamp !== m.asOf) return null
  const cells = [m.hour, q.change, m.week].map((x, i) => {
    const formatted = x === undefined ? '—' : pct(x)
    return (
      <span key={i} className={sign(x ?? NaN)} title={periodLabels[i] + ' · ' + formatted}>
        {detail && <small>{periodLabels[i]}</small>}
        {formatted}
      </span>
    )
  })
  return detail ? (
    <section data-testid="crypto-periods" className="at-periods" aria-label="多周期涨跌">
      <strong>多周期涨跌</strong>
      <div>{cells}</div>
      <small>
        同一报价快照 · {m.asOf.slice(0, 10)} {m.asOf.slice(11, 19)} UTC
      </small>
    </section>
  ) : (
    <>{cells}</>
  )
}
