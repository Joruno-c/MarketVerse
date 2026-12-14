// Project-specific groupings of the provider's tag identifiers. Never infer
// an industry from a ticker, token network, country, investor or price.
const groups: readonly [string, string, string][] = [
  ['封装与桥接', '封装资产', 'wrapped-token'],
  ['稳定币', '稳定币标签', 'stablecoin'],
  ['链上资产', '资产代币化', 'tokenized-assets'],
  ['链上资产', '现实世界资产', 'real-world-assets-rwa real-estate gold-backed'],
  [
    '社区代币',
    '模因代币',
    'meme-coin dog-meme-coin cat-meme-coin frog-meme-coin president-meme-coin',
  ],
  ['游戏世界', '链上游戏', 'gaming play-to-earn-p2e mmorpg rpg move-to-earn'],
  ['游戏世界', '虚拟世界', 'metaverse virtual-reality vr'],
  ['智能计算', '智能体', 'ai-agents'],
  ['智能计算', '人工智能', 'artificial-intelligence machine-learning'],
  ['智能计算', '分布式计算', 'distributed-computing computing-cloud-infrastructure'],
  ['交易平台', '中心化交易所', 'centralized-exchange-cex'],
  ['去中心化金融', '链上兑换', 'decentralized-exchange-dex automated-market-makers-amm'],
  ['去中心化金融', '链上借贷', 'lending loans liquid-credit-tokens-lct'],
  [
    '去中心化金融',
    '流动性质押',
    'liquid-staking-tokens-lst liquid-staking-derivatives-lsd liquid-restaking-tokens restaking',
  ],
  ['去中心化金融', '链上衍生品', 'derivative perpetuals'],
  ['去中心化金融', '预测市场', 'prediction-market'],
  ['去中心化金融', '流动性挖矿', 'yield-farming'],
  ['扩容网络', '二层网络', 'layer-2-l2'],
  ['扩容网络', '三层网络', 'layer-3-l3'],
  ['扩容网络', '侧链与分片', 'sidechains sharding'],
  ['智能合约', '一层网络', 'layer-1-l1'],
  ['封装与桥接', '跨链桥', 'bridge'],
  ['跨链网络', '跨链互操作', 'interoperability cross-chain layer-0-l0'],
  ['链上数据', '预言机', 'oracles'],
  ['链上数据', '身份验证', 'identity-verification'],
  ['分布式存储', '数据存储', 'big-data-data-storage filesharing'],
  ['链上基础设施', '网络与隐私安全', 'privacy-security privacy cybersecurity zero-knowledge-zk'],
  ['链上基础设施', '物理基础设施', 'depin internet-of-things iot'],
  ['医疗健康', '医药与健康', 'drugs-healthcare'],
  ['能源环保', '能源与公用事业', 'energy-utilities'],
  ['教育公益', '教育与公益', 'education charity-donations'],
  ['社区媒体', '影音出版', 'media-publishing art-music events-entertainment'],
  ['社区媒体', '社交与通信', 'social-network communication telegram-apps'],
  ['社区媒体', '体育', 'sports'],
  ['数字收藏', '数字藏品', 'collectibles nft-tokens'],
  ['交易平台', '交易与发行平台', 'exchange launchpad marketplace token-issuance'],
  ['金融服务', '保险', 'insurance'],
  ['金融服务', '资产管理', 'assets-management fund'],
  ['金融服务', '金融与银行', 'finance-banking trading-investing escrow'],
  ['金融服务', '数字钱包', 'wallet'],
  ['商业服务', '供应链与物流', 'supply-logistics'],
  ['商业服务', '软件服务', 'software'],
  ['商业服务', '电子商务', 'e-commerce commerce-advertising'],
  ['商业服务', '企业服务', 'business-services enterprise marketing recruitment travel-tourism'],
  ['去中心化金融', '去中心化金融', 'defi'],
  ['支付网络', '支付服务', 'payments card lightning-network'],
  ['智能合约', '智能合约', 'smart-contracts'],
  ['链上基础设施', '区块链服务', 'infrastructure blockchain-service'],
  ['社区治理', '社区治理', 'dao governance'],
]
const byTag = new Map<string, { sector: string; industry: string; rank: number }>()
groups.forEach(([sector, industry, keys], rank) => {
  for (const key of keys.split(' ')) byTag.set(key, { sector, industry, rank })
})

export function paprikaTopics(tags: ReadonlySet<string> | undefined) {
  if (!tags?.size) return
  const labels = [...tags]
    .sort(
      (a, b) =>
        (byTag.get(a)?.rank ?? 999) - (byTag.get(b)?.rank ?? 999) || (a < b ? -1 : a > b ? 1 : 0),
    )
    .slice(0, 32)
  const primary = byTag.get(labels[0])
  return { labels, sector: primary?.sector, industry: primary?.industry }
}
