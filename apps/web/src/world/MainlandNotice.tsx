import { datedBulletin, issuerBusiness, type WorldItem } from '@marketverse/shared'

export function MainlandNotice({ item }: { item: WorldItem }) {
  const tag = item.industryFromIssuer ? issuerBusiness(item) : undefined
  const news = datedBulletin(item, Date.now())
  return (
    <>
      {tag && tag.industry === item.industry && tag.sector === item.sector && (
        <p className="at-note" data-testid="mainland-industry">
          细分行业按
          <a href={tag.href} target="_blank" rel="noreferrer">
            公司公开资料
          </a>
          中的主营业务整理，供街区分类使用。
        </p>
      )}
      {news && (
        <aside className="at-regulatory" data-testid="mainland-notice">
          <strong>
            公司公告 · <time dateTime={news.published}>{news.published}</time>
          </strong>
          <p>{news.description}</p>
          <a href={news.href} target="_blank" rel="noreferrer">
            查看当时的公告
          </a>{' '}
          · 当前交易状态请另行核实
        </aside>
      )}
    </>
  )
}
