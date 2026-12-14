import { beijingArchive } from './coverage'
import type { WorldItem } from '@marketverse/shared'
import { compact } from '../state'
type Prior = NonNullable<NonNullable<WorldItem['hkIndication']>['priorTrade']>
const showPrice = (price: number) => price.toLocaleString('zh-CN', { maximumSignificantDigits: 10 })

export function PriorTrade({ prior }: { prior: Prior }) {
  return (
    <div className="at-prior" data-testid="hk-prior">
      <strong>此前有成交的交易日</strong>
      <p>
        <time dateTime={prior.date}>{prior.date}</time> · {showPrice(prior.price)} 港元
      </p>
      <p>
        成交量（来源值）{prior.volume.toLocaleString('zh-CN')} · 成交额{' '}
        {prior.amount.toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 港元
      </p>
      {prior.totalShares !== undefined && (
        <p>该日参考股本（市值口径）{prior.totalShares.toLocaleString('zh-CN')} 股</p>
      )}
      <p>最多回看前六个交易日。历史参考价不计入当前报价、楼高或估值。</p>
    </div>
  )
}

export function BeijingArchive({ item }: { item: WorldItem }) {
  const a = beijingArchive(item)
  if (!a) return null
  return (
    <div className="at-prior" data-testid="bj-archive">
      <strong>北交所 · 历史收盘</strong>
      <p>
        <time dateTime={a.date}>{a.date}</time> · {showPrice(a.close)} 元
      </p>
      <p>
        成交量 {a.volume.toLocaleString('zh-CN')} 股 · 成交额{' '}
        {a.turnover.toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 元
      </p>
      <p>MoneyTree 的未复权日线。最新一批行情尚未核实，历史价格不参与当前报价、楼高和估值。</p>
    </div>
  )
}
export function PriorHeaders({ mainland = false }: { mainland?: boolean }) {
  const currency = mainland ? 'CNY' : 'HKD'
  return (
    <>
      <span>历史日期</span>
      <span>历史价 ({currency})</span>
      <span>历史成交额 ({currency})</span>
    </>
  )
}
export function PriorCells({ item }: { item: WorldItem }) {
  const bj = beijingArchive(item)
  const prior = bj
    ? { date: bj.date, price: bj.close, amount: bj.turnover }
    : item.hkIndication?.priorTrade
  if (!prior || item.quote)
    return (
      <>
        <span>—</span>
        <span>—</span>
        <span>—</span>
      </>
    )
  return (
    <>
      <span>{prior.date}</span>
      <span>{showPrice(prior.price)}</span>
      <span>{compact(prior.amount)}</span>
    </>
  )
}
