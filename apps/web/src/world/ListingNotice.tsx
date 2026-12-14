import type { WorldItem } from '@marketverse/shared'
const statuses: Record<NonNullable<WorldItem['nasdaqStatus']>['code'], string> = {
  D: '未达到持续上市要求',
  E: '监管文件未按时提交',
  Q: '已提出破产申请',
  G: '未达到持续上市要求，已提出破产申请',
  H: '未达到持续上市要求，监管文件未按时提交',
  J: '监管文件未按时提交，已提出破产申请',
  K: '未达到持续上市要求，监管文件未按时提交，已提出破产申请',
}
export function noticeTitle(item: WorldItem) {
  return item.market === 'US' && item.exchange === 'NASDAQ' && item.nasdaqStatus
    ? statuses[item.nasdaqStatus.code]
    : undefined
}
export function ListingNotice({ item }: { item: WorldItem }) {
  const status = item.nasdaqStatus
  const label = noticeTitle(item)
  return (
    <>
      {status && label && (
        <aside className="at-regulatory" data-testid="nasdaq-notice">
          <strong>纳斯达克 · {status.code}</strong> {label}
          <p>{status.asOf} 目录（纽约时间）。不能据此判断当前是否停牌或退市。</p>
          <a
            href="https://www.nasdaqtrader.com/trader.aspx?id=symboldirdefs"
            target="_blank"
            rel="noreferrer"
          >
            交易所字段说明
          </a>
        </aside>
      )}
      {item.usNonCommon && (
        <aside className="at-regulatory" data-testid="special-security">
          <strong>{item.category} · 仅供查阅</strong>
          <p>保留原证券编号和可核对的报价。普通股股本、换手和分红资料不适用于这一品种。</p>
        </aside>
      )}
    </>
  )
}
