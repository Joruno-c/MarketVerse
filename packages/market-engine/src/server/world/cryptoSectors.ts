// Each curated key must match the CoinLore number, ticker (case-sensitive)
// and nameid together. Some distinct CoinLore records even share a nameid.
// Keep project-specific overrides separate from asset names and raw sector tags.
const projects: [string, string[]][] = [
  [
    '稳定币',
    [
      '518:USDT:tether',
      '33285:USDC:usd-coin',
      '32417:DAI:dai',
      '64709:EURT:euro-tether',
      '64671:USDP:pax-dollar',
      '32479:TUSD:trueusd',
      '100423:FDUSD:first-digital-usd',
      '111357:PYUSD:paypal-usd',
      '33762:GUSD:gemini-dollar',
      '146391:USDTb:ethena-labs-usdtb',
      '69801:USDD:usdd',
      '46968:FRAX:frax',
      '48591:BUSD:binance-usd',
      '161837:USD0:usual-usd',
      '48711:LUSD:liquity-usd',
      '146447:RLUSD:ripple-usd',
      '154209:USDG:global-dollar',
      '111393:EURC:eurc',
      '111413:GHO:gho',
      '136345:AUSD:agora-finance',
      '99849:CRVUSD:crvusd',
      '182963:FIDD:fidelity-digital-dollar',
    ],
  ],
  ['合成美元', ['158405:USDe:ethena-usde', '158411:USDf:falcon-finance']],
  [
    '主流资产',
    [
      '90:BTC:bitcoin',
      '80:ETH:ethereum',
      '2710:BNB:binance-coin',
      '48543:SOL:solana',
      '33422:WBTC:wrapped-bitcoin',
      '32610:WETH:weth',
    ],
  ],
  [
    '支付网络',
    [
      '58:XRP:ripple',
      '2321:BCH:bitcoin-cash',
      '89:XLM:stellar',
      '1:LTC:litecoin',
      '28:XMR:monero',
      '134:ZEC:zcash',
      '8:DASH:dash',
      '33234:BCHSV:bitcoin-cash-sv',
      '2835:NANO:nano',
    ],
  ],
  [
    '智能合约',
    [
      '2713:TRX:tron',
      '93845:SUI:sui',
      '54683:TON:toncoin',
      '44883:AVAX:avalanche',
      '257:ADA:cardano',
      '48563:NEAR:near-protocol',
      '133:NEO:neo',
    ],
  ],
  [
    '链上数据',
    [
      '2751:LINK:chainlink',
      '48561:GRT:the-graph',
      '111347:PYTH:pyth-network',
      '42222:BAND:band-protocol',
      '64789:TRB:tellor',
      '151113:RED:redstone',
    ],
  ],
  ['分布式存储', ['32607:FIL:filecoin', '42441:AR:arweave', '221:STORJ:storj', '183:SC:siacoin']],
  [
    '跨链网络',
    [
      '45219:DOT:polkadot',
      '33830:ATOM:cosmos',
      '36447:RUNE:thorchain',
      '126765:W:wormhole',
      '148123:ZRO:layerzero',
    ],
  ],
  [
    '社区代币',
    [
      '2:DOGE:dogecoin',
      '45088:SHIB:shiba-inu',
      '93841:PEPE:pepe',
      '82537:BONK:bonk',
      '51947:FLOKI:floki-inu',
    ],
  ],
  [
    '智能计算',
    [
      '44863:RNDR:render-token',
      '135601:RENDER:render',
      '121619:TAO:bittensor',
      '33718:FET:fetch',
      '148135:VVV:venice-token',
    ],
  ],
  [
    '交易平台',
    ['33833:LEO:unus-sed-leo', '33531:OKB:okb', '148109:HYPE:hyperliquid', '165637:ASTER:aster'],
  ],
  ['链上资产', ['42227:PAXG:pax-gold', '122829:USDY:ondo-us-dollar-yield']],
  ['链上基础设施', ['56821:ENS:ethereum-name-service', '42277:KSM:kusama']],
  ['金融服务', ['161455:SAFE:safe1', '164809:BFUSD:bfusd']],
  [
    '扩容网络',
    [
      '48569:STX:stacks',
      '165043:LINEA:linea',
      '136109:STRK:starknet-token',
      '70497:OP:optimism',
      '33536:MATIC:matic-network',
    ],
  ],
  [
    '去中心化金融',
    [
      '47305:UNI:uniswap',
      '12377:MKR:maker',
      '46971:STETH:staked-ether',
      '65945:WSTETH:wrapped-steth',
      '96901:WBETH:wrapped-beacon-eth',
      '126777:weETH:wrapped-eeth',
      '127063:sUSDe:ethena-staked-usde',
      '168551:SUSDS:susds',
      '46018:AAVE:aave',
      '48581:CRV:curve-dao-token',
      '46981:LDO:lido-dao',
      '126763:ENA:ethena',
      '161453:MORPHO:morpho',
      '54377:DYDX:dydx',
      '33723:SNX:synthetix-network-token',
      '44043:JST:just',
      '186503:AETHUSDT:aave-ethereum-usdt',
    ],
  ],
]
const known = new Map(projects.flatMap(([group, keys]) => keys.map((key) => [key, group] as const)))
const reservedSlugs = new Set([...known.keys()].map((key) => key.split(':')[2]))
const reservedIds = new Set([...known.keys()].map((key) => key.split(':')[0]))
export function reservedCryptoIdentity(ref: string, slug: string) {
  return reservedSlugs.has(slug) || reservedIds.has(ref)
}

// Prefer specific applications to generic platform or governance properties.
// Premine and feeless describe issuance or fees, not a sector.
const priorities: [string, string][] = [
  ['社区代币', 'meme-tokens ai-memes fan-token'],
  ['扩容网络', 'layer-2 layer-3 sidechains lightning-network'],
  [
    '游戏世界',
    'gaming play-to-earn metaverse collectibles casino-and-gambling tap-to-earn-t2e augmented-reality',
  ],
  [
    '智能计算',
    'artificial-intelligence ai-agents ai-agent-launchpad generative-ai computing-and-cloud-infrastructure defai',
  ],
  ['分布式存储', 'big-data-and-data-storage'],
  ['跨链网络', 'cross-chain interoperability layer-0'],
  ['去中心化金融', 'decentralized-exchange restaking liquid-staking loans yield-farming defi'],
  ['智能合约', 'layer-1'],
  ['支付网络', 'payments'],
  ['链上数据', 'analytics identity-and-verification'],
  ['交易平台', 'exchange-based-tokens marketplace launchpad'],
  ['链上资产', 'asset-backed-tokens real-world-assets-rwa real-estate'],
  [
    '金融服务',
    'finance-banking assets-management trading-and-investing asset-manager wallet monetization',
  ],
  ['链上基础设施', 'infrastructure internet-of-things-iot zero-knowledge depin'],
  ['教育公益', 'education charity'],
  ['医疗健康', 'drugs-and-healthcare'],
  ['能源环保', 'energy-and-utilities environment-friendly'],
  [
    '社区媒体',
    'social-network media-and-publishing communication events-and-entertainment sports adult',
  ],
  [
    '商业服务',
    'business-services business-platform retail manufacturing tourism commerce-and-advertising supply-and-logistics recruitment legal',
  ],
  [
    '链上基础设施',
    'blockchain-service technology-and-science software off-chain private-chains mobile web3 mobile-mining scalable',
  ],
  ['社区治理', 'dao governance'],
]
const tags = priorities.map(([title, list]) => ({ title, ids: new Set(list.split(' ')) }))

interface CoinIdentity {
  ref: string
  symbol: string
  slug: string
  name: string
}

// A lexical topic, not a claim about the issuer, collateral or actual use.
// Both fields must independently contain the same whole word or phrase.
// No ticker-based inference, generic "coin", "token" or "network" hints.
const topics: [string, RegExp][] = [
  ['链上资产', /\btokenized (?:stock|etf|fund)\b/],
  ['去中心化金融', /\b(?:defi|staked|restaked|staking)\b/],
  ['封装与桥接', /\b(?:wrapped|bridged)\b/],
  ['数字收藏', /\b(?:nft|ordinals)\b/],
  ['社区代币', /\b(?:fan token|memes?)\b/],
  ['游戏世界', /\b(?:games?|gaming|metaverse|play to earn)\b/],
  ['智能计算', /\b(?:artificial intelligence|ai)\b/],
  ['社区治理', /\b(?:governance|dao)\b/],
  ['交易平台', /\b(?:dex|exchange token|exchange coin)\b/],
  ['支付网络', /\bpayments?\b/],
  ['链上基础设施', /\b(?:depin|name service)\b/],
  ['金融服务', /\b(?:wallet|finance|financial)(?: token| coin| protocol)?$/],
]
export const topicWords = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
function nameTopic({ name, slug, symbol, ref }: CoinIdentity) {
  if (reservedCryptoIdentity(ref, slug)) return
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return
  const title = topicWords(name)
  if (title !== topicWords(slug) || !title.includes(' ') || title === topicWords(symbol)) return
  if (/\b(?:squid game|doge|shiba|pepe|inu|floki|fake|parody|scam)\b/.test(title)) return
  let matched: { sector: string; industry: string } | undefined
  for (const [sector, pattern] of topics) {
    const phrase = title.match(pattern)?.[0]
    if (!phrase) continue
    if (matched) return // mixed themes, no confident single grouping
    matched = { sector, industry: '名称主题 · ' + phrase }
  }
  return matched
}

export function cryptoSector(coin: CoinIdentity, values: unknown) {
  const ids = Array.isArray(values)
    ? [
        ...new Set(
          values.filter((v): v is string => typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v)),
        ),
      ]
    : []
  const project = known.get([coin.ref, coin.symbol, coin.slug].join(':'))
  if (!project && Array.isArray(values) && values.length === 0) {
    const topic = nameTopic(coin)
    if (topic) return topic
  }
  const match = project ? undefined : tags.find((t) => ids.some((id) => t.ids.has(id)))
  const sector = project ?? match?.title ?? '其他加密资产'
  const evidence = match && ids.find((id) => match.ids.has(id))
  // Retain the deciding tag even if the source lists it late or the other
  // tags together exceed the display limit.
  const shown = evidence ? [evidence, ...ids.filter((id) => id !== evidence)] : ids
  const industry =
    shown
      .slice(0, 4)
      .map((id) => id.replaceAll('-', ' '))
      .reduce(
        (s, v) => (s.length + v.length + 3 <= 96 ? (s ? s + ' · ' + v : v) : s),
        project ? '项目归类' : '',
      ) || undefined
  return { sector, industry }
}
