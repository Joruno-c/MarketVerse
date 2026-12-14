import { topicNames, topicName } from './topics'
import type { WorldItem } from '@marketverse/shared'
import { useState } from 'react'
const cc = 'https://creativecommons.org/licenses/by/4.0/'
const sources = {
  ARC: {
    name: 'Amberdata ARC',
    date: '2026-10-22',
    href: 'https://github.com/amberdata/arc/tree/066bd0090c6f1920952e517b913bdb804e13051c',
    terms: 'Apache 2.0',
    license:
      'https://github.com/amberdata/arc/blob/066bd0090c6f1920952e517b913bdb804e13051c/LICENSE',
  },
  CoinSpectrum: {
    name: 'Data by CoinSpectrum',
    date: '2026-12-13',
    href: 'https://coin-spectrum.com/api/',
    terms: 'CC BY 4.0',
    license: cc,
  },
  SI: {
    name: 'The SI Observatory',
    date: '2026-11-11',
    href: 'https://tsio.si/standard/',
    terms: 'CC BY 4.0',
    license: cc,
  },
  Tribulnation: {
    name: 'Tribulnation Catalogue',
    date: '2026-12-14',
    href: 'https://catalogue.tribulnation.com/api/v1/assets.json',
    terms: 'MIT',
    license: 'https://github.com/tribulnation/catalogue/blob/main/LICENSE',
  },
}
function Credit({
  source,
  sourceId,
  date,
}: {
  source: keyof typeof sources
  sourceId: string
  date?: string
}) {
  if (!Object.hasOwn(sources, source)) return null
  const entry = sources[source]
  return (
    <>
      <p>
        <a rel="noreferrer" target="_blank" href={entry.href}>
          {entry.name}
        </a>{' '}
        · {date ?? entry.date} ·{' '}
        <a rel="noreferrer" target="_blank" href={entry.license}>
          {entry.terms}
        </a>
      </p>
      <p>资料编号 {sourceId}</p>
    </>
  )
}
export function CryptoLabel({ label }: { label: NonNullable<WorldItem['cryptoLabel']> }) {
  return (
    <aside data-testid="crypto-label" className="at-disputed">
      <strong>资料标签 · {label.tag}</strong>
      <Credit source={label.source} sourceId={label.sourceId} />
      <p>MarketVerse 根据来源分类整理中文赛道。资料不能证明合约身份或项目当前用途。</p>
    </aside>
  )
}
export function CryptoPlatforms({
  platforms,
}: {
  platforms: NonNullable<WorldItem['cryptoPlatforms']>
}) {
  const [expanded, toggle] = useState(false)
  const names = platforms.labels
  return (
    <aside data-testid="crypto-platforms" className="at-disputed at-platform-detail">
      <strong>第三方平台标签 · {names.length}</strong>
      <p className="at-platforms">
        {names.slice(0, expanded ? names.length : 5).map((x) => (
          <span key={x}>{x}</span>
        ))}
      </p>
      {names.length > 5 && (
        <button aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          {expanded ? '收起标签' : '另有 ' + (names.length - 5) + ' 个标签'}
        </button>
      )}
      <p>可能含桥接平台，只列已核实的来源标签。不能据此判断原生链、合约或转账网络。</p>
      <Credit source={platforms.source} sourceId={platforms.sourceId} date={platforms.date} />
    </aside>
  )
}

export function CryptoTopics({ item }: { item: WorldItem }) {
  const names = topicNames(item)
  if (!names.length) return null
  return (
    <aside data-testid="crypto-topics" className="at-disputed at-topics">
      <strong>项目特征 · {names.length}</strong>
      <p className="at-platforms">
        {names.map((k) => (
          <span key={k}>{k}</span>
        ))}
      </p>
      <details className="at-citation">
        <summary>查看原词与来源 · {item.cryptoTopics?.length}</summary>
        {item.cryptoTopics?.map((row) => (
          <section key={row.source}>
            {row.source === 'CoinPaprika' ? (
              <p>
                <a href="https://coinpaprika.com/" rel="noreferrer" target="_blank">
                  Powered by CoinPaprika
                </a>{' '}
                · 读取于 {row.date} UTC · {row.sourceId}
              </p>
            ) : row.source === 'CoinLore' ? (
              <p>
                <a
                  rel="noreferrer"
                  target="_blank"
                  href="https://www.coinlore.com/cryptocurrency-data-api"
                >
                  CoinLore
                </a>{' '}
                · {row.date} · {row.sourceId}
              </p>
            ) : (
              <Credit source={row.source} sourceId={row.sourceId} date={row.date} />
            )}
            <dl>
              {row.labels.map((label) => (
                <div key={label}>
                  <dt>{topicName(label)}</dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p>
          标签按来源日期列出，可能重叠或存在差异。仅供筛选，不代表合约验证、资产担保或当前用途。
        </p>
      </details>
    </aside>
  )
}
