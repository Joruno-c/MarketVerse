import {
  hkIssuerBusiness,
  hkTemporaryCounter,
  HK_TABLE_HREF,
  type WorldItem,
} from '@marketverse/shared'

const authorities = ['www.sec.gov', 'goodvision.ai', 'gabelli.com', 'investors.geogroup.com']
function officialLink(href?: string) {
  if (!href) return
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return
  }
  if (
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.port &&
    authorities.includes(url.hostname)
  )
    return url.href
}

const records = {
  issuer: '发行人披露',
  registry: '美国证监会名册',
  profiles: '多份行业资料比对',
}

export function BusinessNotice({ item }: { item: WorldItem }) {
  const review = item.market === 'US' ? item.usBusiness : undefined
  if (review) {
    const link = officialLink(review.href)
    return (
      <aside className="at-regulatory" data-testid="us-business">
        <strong>{review.detail}</strong>
        <p>
          {records[review.source]} · <time dateTime={review.asOf}>{review.asOf}</time>
          {review.cik && ' · CIK ' + review.cik.toString().padStart(10, '0')}
        </p>
        <p>
          用于划分街区。
          {link && (
            <a href={link} target="_blank" rel="noreferrer">
              核对原文
            </a>
          )}
        </p>
      </aside>
    )
  }
  if (item.market !== 'HK') return null
  if (item.kind === 'security' && item.category === '临时柜台' && hkTemporaryCounter(item.symbol)) {
    const page = Number(item.symbol.split('.')[0]) < 3000 ? 1 : 2
    return (
      <aside className="at-regulatory" data-testid="hk-temporary">
        <strong>临时柜台 · 仅供查阅</strong>
        <p>代码可重复分配。保留目录名称和编号，不沿用原公司的报价、股本或分红资料。</p>
        <details className="at-citation">
          <summary>港交所编号分配表 · 第 {page} 页</summary>
          <code>{HK_TABLE_HREF + '#page=' + page}</code>
        </details>
      </aside>
    )
  }
  const tag = item.industryFromIssuer ? hkIssuerBusiness(item) : undefined
  if (!tag || tag.industry !== item.industry || tag.sector !== item.sector) return null
  return (
    <aside className="at-note" data-testid="hk-business">
      根据发行人披露整理主营业务。
      <br />
      <time dateTime={tag.published}>{tag.published}</time> · {tag.document}
      <details className="at-citation">
        <summary>查阅业务原文与核对证券身份</summary>
        业务披露 · 可复制地址
        <code>{tag.href}</code>
        证券身份 · 可复制地址
        <code>{tag.identityHref}</code>
      </details>
    </aside>
  )
}
