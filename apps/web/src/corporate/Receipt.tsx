import type { Transaction } from '@marketverse/portfolio-engine'
import { creditPossible, usePublished, type Offer } from './data'
import './corporate.css'

export function verifyCredit(
  offer: Offer,
  tx: Transaction,
  rows: Transaction[],
  confirmed: boolean,
) {
  if (tx.type !== 'dividend' || offer.asset !== tx.assetId || !confirmed)
    throw new Error('请核对来源和实际入账流水。')
  if (rows.some((r) => r.id === offer.entry)) throw new Error('本次分红已记录，请勿重复入账。')
  const at = new Date(tx.timestamp)
  if (!Number.isFinite(+at) || +at > Date.now() || !creditPossible(offer, at))
    throw new Error(
      '收款时间须在公告派发日之后或当日，且已实际到账。缺少派发日时，须已到除息日及已知登记日。',
    )
  return offer.entry
}
export function ReceiptSelector({
  payer,
  sourceName,
  rows,
  offer,
  confirmed,
  select,
  confirm,
}: {
  payer: string
  sourceName?: string
  rows: Transaction[]
  offer?: Offer
  confirmed: boolean
  select: (offer?: Offer) => void
  confirm: (value: boolean) => void
}) {
  const data = usePublished(payer, sourceName)
  if (!payer) return null
  if (!data?.dividends.length)
    return <p>本页暂无可选分红。可直接手录，或先在公开市场查看该证券的「股本与分红」。</p>
  const unit = data.kind === 'etf' ? '份' : '股'
  const duplicate = (n: Offer) => rows.some((r) => r.id === n.entry)
  const near =
    offer &&
    !duplicate(offer) &&
    rows.some(
      (r) =>
        r.type === 'dividend' &&
        (!r.assetId || r.assetId === payer) &&
        Math.abs(Date.parse(r.timestamp) - Date.parse(offer.payDate ?? offer.exDate)) <
          8 * 86400000,
    )
  const source = data.dividendSource
  return (
    <div className="corp-form">
      <label>
        关联分红记录
        <select
          data-testid="corporate-choice"
          value={offer?.entry ?? ''}
          onChange={(e) => select(data.dividends.find((n) => n.entry === e.target.value))}
        >
          <option value="">手动录入 · 不关联公告</option>
          {data.dividends.map((n) => (
            <option key={n.entry} value={n.entry} disabled={duplicate(n) || !creditPossible(n)}>
              {n.exDate} · {n.perUnit} {n.currency ?? '（币种未列）'}/{n.adr ? 'ADR' : unit}{' '}
              {duplicate(n) ? '（已记录）' : !creditPossible(n) ? '（尚未派发）' : ''}
            </option>
          ))}
        </select>
      </label>
      {offer && (
        <>
          <p>
            {source?.local ? (
              <span>{source.provider}</span>
            ) : (
              source && (
                <a
                  href={
                    source.provider === 'SmarterDividends'
                      ? 'https://smarterdividends.com'
                      : source.href
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.provider} ↗
                </a>
              )
            )}{' '}
            · 除息 {offer.exDate} · {offer.payDate ? '派发 ' + offer.payDate : '派发日未知'}
            。公告为每{offer.adr ? '份 ADR' : unit}金额，请核对实际收款总额和币种。
          </p>
          {near && <p role="alert">前后 7 天内已有可能相关的股息，请核查是否曾手动记账。</p>}
          {duplicate(offer) ? (
            <p role="alert">本次分红已记录，请勿重复入账。</p>
          ) : (
            <label className="corp-check">
              <input
                type="checkbox"
                required
                checked={confirmed}
                data-testid="confirm-credit"
                onChange={(e) => confirm(e.target.checked)}
              />
              我已核对券商流水、收款日期和币种，确认股息已到账且未重复记账。
            </label>
          )}
        </>
      )}
    </div>
  )
}
