import type { WorldItem } from '@marketverse/shared'
import { reservedCryptoIdentity, topicWords } from './cryptoSectors'
import { CryptoReferenceIndex } from './cryptoLabels'

// Secondary search hints only. A phrase in a name never establishes a
// protocol affiliation, an on-chain contract or a redeemable asset.
const topicPatterns: [string, RegExp][] = [
  ['交易平台', /\b(?:swap|exchange|dex|marketplace|launchpad)\b/],
  ['支付网络', /\b(?:pay|payments?|remittance)\b/],
  [
    '去中心化金融',
    /\b(?:lending|lend|defi|staked|restaked|staking|yield farming|liquidity pool|money market)\b/,
  ],
  ['封装与桥接', /\b(?:wrapped|bridged|cross chain bridge)\b/],
  ['数字收藏', /\b(?:nft|ordinals)\b/],
  ['社区治理', /\b(?:dao|governance)\b/],
  ['游戏世界', /\b(?:games?|gaming|metaverse|esports|casino|poker|betting)\b/],
  [
    '智能计算',
    /\b(?:ai|artificial intelligence|machine learning|gpt|gpu|cloud computing|cloud network)\b/,
  ],
  ['链上基础设施', /\b(?:depin|blockchain|name service)\b/],
  ['链上数据', /\b(?:oracle|analytics|digital identity)\b/],
  ['金融服务', /\b(?:finance|financial|wallet|insurance|banking|investment)\b/],
  ['教育公益', /\b(?:charity|education|scholarship|donations?)\b/],
  ['医疗健康', /\b(?:healthcare|health care|medical|pharma)\b/],
  ['能源环保', /\b(?:solar energy|renewable energy|green energy|carbon credits?|recycling)\b/],
  ['社区媒体', /\b(?:social network|social media|streaming|podcast)\b/],
  ['商业服务', /\b(?:ecommerce|e commerce|advertising|logistics)\b/],
  ['社区代币', /\b(?:memes?|fan token)\b/],
]
const terminal = new Set([
  '交易平台',
  '支付网络',
  '金融服务',
  '链上基础设施',
  '社区治理',
  '链上数据',
])
type Hint = { id: string; sector: string; industry: string }
function candidate(item: WorldItem, slug: string, tags: unknown, key: string): Hint | undefined {
  if (
    item.sector !== '其他加密资产' ||
    item.industry ||
    !item.ref ||
    !Array.isArray(tags) ||
    tags.length ||
    reservedCryptoIdentity(item.ref, slug) ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    !/^[A-Za-z0-9 .&'()_-]+$/.test(item.name) ||
    key === topicWords(item.symbol)
  )
    return
  const name = item.name
  // Use original letter case to find actual word boundaries. Splitting
  // blindly at lower-case suffixes would match "ai" inside "Thai".
  const compound = name
    .replace(/DeFi/g, 'DEFI')
    .replace(/DePIN/g, 'DEPIN')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
  const title = topicWords(compound)
  if (
    !title.includes(' ') ||
    /\b(?:squid game|doge|shib|shiba|pepe|inu|floki|fake|parody|scam|unofficial|testnet|copy|tokenized|usd|stablecoin|stablecoins|redeemable|iou|layer2|layer3|dollar)\b/.test(
      title,
    )
  )
    return
  if (
    /\b(?:ai|dao|gpt|nft|dex|gpu)\b/.test(title) &&
    !/\b(?:AI|DAO|GPT|NFT|DEX|GPU)\b/.test(compound)
  )
    return
  if (/\bai\b/.test(title) && /^[a-z]/.test(name)) return
  let hit: { sector: string; phrase: string } | undefined
  for (const [sector, pattern] of topicPatterns) {
    const phrase = title.match(pattern)?.[0]
    if (!phrase) continue
    if (hit) return
    hit = { sector, phrase }
  }
  if (!hit) return
  const { sector, phrase } = hit
  const rest = title
    .replace(phrase, '')
    .replace(/\b(?:the|coin|token|protocol|chain|network|project|crypto|digital|v2)\b/g, '')
  if (!/[a-z]{2}/.test(rest)) return
  if (
    terminal.has(sector) &&
    !title.replace(/ (?:token|coin|protocol|network)(?: v2)?$/, '').endsWith(' ' + phrase)
  )
    return
  if (phrase === 'ai' && !/ ai(?: token| network)?$/.test(title)) return
  return { id: item.id, sector, industry: '名称主题 · ' + phrase }
}

// One index per scan, carried through interrupted pages. A second use of
// either a name or a nameid vetoes the hint, even on a classified asset.
// A null entry is a permanent veto, not a missing key.
export class CryptoNameIndex {
  private readonly references = new CryptoReferenceIndex()
  private readonly seen = new Map<string, Hint | null>()
  observe(item: WorldItem, slug: string, tags: unknown, timestamp?: string) {
    this.references.observe(item, slug, tags, timestamp)
    const key = topicWords(item.name.normalize('NFKC'))
    const alias = topicWords(slug.normalize('NFKC'))
    if (!key || key !== alias) {
      if (key) this.seen.set(key, null)
      if (alias) this.seen.set(alias, null)
      return
    }
    const hint = this.seen.has(key) ? null : candidate(item, slug, tags, key)
    this.seen.set(key, hint ?? null)
  }

  apply(items: Map<string, WorldItem>) {
    // Only replace existing map values. This preserves ranking order and
    // leaves previously published items and their quotes untouched.
    for (const hint of this.seen.values()) {
      if (!hint) continue
      const item = items.get(hint.id)
      if (item) items.set(hint.id, { ...item, sector: hint.sector, industry: hint.industry })
    }
    return this.references.apply(items)
  }
}
