import { createHash } from 'node:crypto'
import { record } from './usTransport'

// The issuer lists these HKD counters with the following ISINs. An ISIN
// alone can cover both HKD and USD. Pin the distinct counter labels,
// provider's first-trade field (not an official listing date), complete
// master title and directory metadata as well. The digest is
// of the directory summary only; any edit requires a fresh manual review.
type Fund = {
  isin: string
  family: string
  verifiedFrom?: string
  name: string
  short: string
  local: string
  company: string
  listed: string
  group: string
  category: string
  summary: string
  usd?: [string, string]
  cny?: [string, string]
  cnyShort?: string
  siblingLocal?: string
  pairedSummary?: string
  listedHkd?: true
  // Explicit issuer descriptions for the reviewed listed class, including
  // where the open directory lacks a sector or uses a generic category.
  theme?: string
}
const products = new Map<string, Fund>([
  [
    '2823.HK',
    {
      isin: 'HK2823028546',
      name: 'iShares FTSE China A50 ETF',
      short: 'ISHARES A50',
      local: '安硕A50',
      listed: '2024-04-24',
      company: 'iShares Asia Trust - iShares FTSE A50 China Index ETF',
      group: 'Equities',
      category: 'Emerging Markets',
      family: 'BlackRock Asset Management',
      summary: '92919fb90d42a04d27c2c2e348d69e0a2465b55ea1f6abd353d0e249d403f6a5',
      theme: '权益 · 富时中国 A50',
      verifiedFrom: '2026-12-11',
      cny: ['82823.HK', '2008-01-02'],
      pairedSummary: '92919fb90d42a04d27c2c2e348d69e0a2465b55ea1f6abd353d0e249d403f6a5',
    },
  ],
  [
    '3010.HK',
    {
      isin: 'HK0000051877',
      name: 'iShares Core MSCI Asia ex Japan ETF',
      short: 'ISHARES AXJ',
      local: '安硕亚洲除日',
      listed: '2009-03-12',
      company: 'iShares Asia Trust - iShares Core MSCI AC Asia ex Japan Index ETF',
      group: 'Equities',
      category: 'Emerging Markets',
      family: 'BlackRock Asset Management',
      summary: '7f04abff482cac2db11b3f9ba6539f9a21222ee3e43adc89289cc1fca82147fa',
      theme: '权益 · 亚洲（日本除外）',
      verifiedFrom: '2026-12-11',
      usd: ['9010.HK', '2009-03-12'],
      cny: ['83010.HK', '2009-03-12'],
      pairedSummary: 'cb3f43fdf4a81235553b20875420118641010f17adf628eb6bc364ce0ce890d5',
    },
  ],
  [
    '3140.HK',
    {
      isin: 'HK0001233946',
      name: 'ChinaAMC HK-US AI ETF',
      short: 'CAM HKUS AI',
      local: '华夏港美AI',
      listed: '2026-03-23',
      company: 'China Asset Management (HK) – ChinaAMC Hong Kong - US AI ETF',
      group: '',
      category: '',
      family: '',
      summary: 'dc8a8e7357ef18b9e63e41fbaa71d1e6ac3575c0fb800690c025b9bfebb3c3b1',
      theme: '信息技术 · 港美人工智能',
      verifiedFrom: '2026-12-11',
      usd: ['9140.HK', '2026-03-23'],
      cny: ['83140.HK', '2026-03-23'],
      cnyShort: '华夏港美AI-R',
    },
  ],
  [
    '3160.HK',
    {
      isin: 'HK0000280997',
      name: 'CAM JAPAN HDG',
      short: 'CAM JAPAN HDG',
      local: '华夏日股对冲',
      listed: '2016-02-18',
      company: 'ChinaAMC MSCI Japan Hedged to USD',
      group: 'Equities',
      category: 'Developed Markets',
      family: 'BMO Capital Markets',
      summary: '156716b049053c4d0af5594b958c8a6849de95d2e6caae3861ce68f4f7f3e152',
      theme: '权益 · 日本股票美元对冲',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3483.HK',
    {
      siblingLocal: '易方达高股息',
      isin: 'HK0001176731',
      name: 'EFUND MSCI APAC HD',
      short: 'EFUND APAC HD',
      local: '易方达亚太高股息',
      listed: '2025-12-08',
      company: 'E Fund Etfs Trust - E Fund (hk) Msci Asia Pacific Select High Dividend Index Etf',
      group: 'Fixed Income',
      category: '',
      family: '',
      summary: '7a21b9bc0fe9221f5ad9522274f2c4edc05d718b96b649c1df3d3b67d612744b',
      theme: '权益 · 亚太高股息',
      verifiedFrom: '2026-12-11',
      usd: ['9483.HK', '2025-12-08'],
      cny: ['83483.HK', '2025-12-08'],
    },
  ],
  [
    '2802.HK',
    {
      isin: 'HK0001226486',
      name: 'CSOP HSCEI CC ACTIVE ETF',
      short: 'A南方国指备兑',
      local: 'A南方国指备兑',
      listed: '2026-01-05',
      company: 'Csop Etf Series - Csop Hscei Covered Call Active Etf',
      group: 'Equities',
      category: '',
      family: 'CSOP Asset Management',
      summary: '507e68dc9bd6b573eefbe6c576bcb1614b0db6344f6983b1cd458a2a71988a02',
      theme: '权益 · 国企指数备兑策略',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '2845.HK',
    {
      isin: 'HK0000562659',
      name: 'Global X China Electric',
      short: 'GX CN EV BATT',
      local: 'GX中国电车',
      listed: '2020-01-16',
      company: 'Global X ETF Series OFC - Global X China Electric Vehicle and Battery ETF',
      group: 'Equities',
      category: 'Emerging Markets',
      family: 'Global X Funds',
      summary: '37e7fd71d45b1ffec7166e2a62ca26d3029c422eeb2a7ebd7b6ccaed65e46709',
      theme: '权益 · 中国电动车与电池',
      verifiedFrom: '2026-12-11',
      usd: ['9845.HK', '2020-01-16'],
    },
  ],
  [
    '3003.HK',
    {
      isin: 'HK0000805785',
      name: 'CSOP MSCI A 50',
      short: 'CSOP MSCI A 50',
      local: '南方明晟A50',
      listed: '2021-12-10',
      company: 'CSOP Asset Management Limited-CSOP MSCI China A 50 Connect ETF',
      group: 'Equities',
      category: 'Emerging Markets',
      family: 'CSOP Asset Management',
      summary: '08370bd8250186c3ef09b33b0c35c74270b2cb8c078fa471b049d449cea23c9d',
      theme: '权益 · 明晟中国 A50 互联互通',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3039.HK',
    {
      isin: 'HK0000862711',
      name: 'E Fund (HK) HSI ESG Enhanced Index ETF',
      short: 'EFUNDHSIESG',
      local: '易方达恒指ESG',
      listed: '2022-10-10',
      company: 'E fund management(hk) co limited - E Fund (HK) HSI ESG Enhanced Index ETF',
      group: 'Equities',
      category: 'Emerging Markets',
      family: '',
      summary: '37588a8892d46cda663d15c1e401a83a0830fea2f4fdef5e47a7547a3b84479e',
      theme: '权益 · 恒指 ESG 增强',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3042.HK',
    {
      isin: 'HK0001009700',
      name: 'ChinaAMC Bitcoin ETF HKD Counter',
      short: 'CAM BTC',
      local: '华夏比特币',
      listed: '2024-04-30',
      company: 'China Asset Management (Hong Kong) Limited - Select OFC Bitcoin ETF Fund',
      group: 'Alternatives',
      category: 'Alternative',
      family: '',
      summary: '14d391e23bbf37b93628b84658b31cb76fa0dbdac3b7813d728a10b4720baf07',
      theme: '虚拟资产 · 比特币',
      verifiedFrom: '2026-12-11',
      usd: ['9042.HK', '2024-04-30'],
      cny: ['83042.HK', '2024-04-30'],
    },
  ],
  [
    '3046.HK',
    {
      isin: 'HK0001009734',
      name: 'ChinaAMC Ether ETF HKD Counter',
      short: 'CAM ETH',
      local: '华夏以太币',
      listed: '2024-04-30',
      company: 'China Asset Management (Hong Kong) Limited - Select OFC Ether ETF Fund',
      group: '',
      category: '',
      family: '',
      summary: '967e3ccfdd38c28a1a5ad3727db316b3e6eb7e0c801b49ad7dc0b6dad96b8eb8',
      theme: '虚拟资产 · 以太币',
      verifiedFrom: '2026-12-11',
      usd: ['9046.HK', '2024-04-30'],
      cny: ['83046.HK', '2024-04-30'],
    },
  ],
  [
    '3071.HK',
    {
      isin: 'HK0000658895',
      name: 'A CICC HKD',
      short: 'A CICC HKD',
      local: 'A中金港元',
      listed: '2020-11-30',
      company: 'CICC Fund Series - CICC HKD Money Market ETF',
      group: 'Equities',
      category: '',
      family: '',
      summary: '65e9fb49e662c8b409e4d454836abc9eeff4a52680c37f312b2c28d23500e6cf',
      theme: '现金管理 · 港元货币市场',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3097.HK',
    {
      isin: 'HK0000296944',
      name: 'F GX OIL',
      short: 'F GX OIL',
      local: 'FGX原油',
      listed: '2016-06-10',
      company: 'Global X ETF Series II - Global X S&P Crude Oil Futures Enhanced ER ETF',
      group: 'Commodities',
      category: '',
      family: 'Global X Funds',
      summary: 'a694a0282be7dd0855516f2c9548de0fa916846596956d7f96ad39d7eb44ff4c',
      theme: '商品资源 · 原油期货',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3169.HK',
    {
      isin: 'HK0001267233',
      name: 'HGI TECH 50',
      short: 'HGI G2 TECH 50',
      local: '嘉实科技50',
      listed: '2026-03-09',
      company: 'Harvest ETF Series - Harvest G2 Tech 50 ETF',
      group: 'Information Technology',
      category: 'Developed Markets',
      family: '',
      summary: 'da855fbfc3db714491258eeaea25cbe67049b9084d0354a2b4269e9573bbf416',
      theme: '信息技术 · G2 科技 50',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3410.HK',
    {
      isin: 'HK0001023446',
      name: 'HANG SENG JP TP 100 ID ETF',
      short: 'HS JAPAN TPX100',
      local: '恒生日本东证一百',
      listed: '2024-07-15',
      company: 'Hang Seng Investment Management - Japan Topix 100 IDX ETF',
      group: 'Equities',
      category: 'Developed Markets',
      family: '',
      summary: 'a82714e30ba6fd02a06ec5b3eab3c124bf469000deb09e95b8fc8655f3836cd2',
      theme: '权益 · 日本东证 100',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3431.HK',
    {
      isin: 'HK0001197646',
      name: 'CSOP FTSE HK-KR TECH+ ETF',
      short: 'CSOP HKKRTECH',
      local: '南方港韩科技',
      listed: '2025-10-20',
      company: 'Csop Etf Series - Csop Ftse Hk-korea Tech+ Index Etf',
      group: 'Equities',
      category: '',
      family: 'CSOP Asset Management',
      summary: '02b612c5077b7fa20855e2bbd18e473b777345d69fe0f55f916c885e3e336966',
      theme: '信息技术 · 港韩科技',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3435.HK',
    {
      listedHkd: true,
      isin: 'HK0001048260',
      name: 'Hang Seng CMS Bloomberg US Treasury 7-10 Year Index ETF Listed Class HKD Income',
      short: 'HSCMS 7-10Y UST',
      local: '恒生招商七十美债',
      listed: '2024-11-12',
      company: 'Hang Seng Cms Bloomberg Us Treasury 7-10 Year Index Etf',
      group: 'Fixed Income',
      category: 'Treasury Bonds',
      family: '',
      summary: '15c76f56e3ef79c8d4f7a47c4819355722a42710d1bb205e1d4f60c7127a87fe',
      theme: '固定收益 · 7 至 10 年期美国国债',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3440.HK',
    {
      isin: 'HK0001084349',
      name: 'GLOBAL X US TREASURY 0-3 M',
      short: 'GX 0-3M UST',
      local: 'GX03月债',
      listed: '2024-12-16',
      company: 'Global X Exchange Traded Funds Series OFC - Global X US Treasury 0-3 Month ETF',
      group: 'Fixed Income',
      category: 'Treasury Bonds',
      family: 'Global X Funds',
      summary: '5f263c24edf473623c18a5b630e6cb8566c5942a8edd817e8859e7598a535ca7',
      theme: '固定收益 · 0 至 3 个月美国国债',
      verifiedFrom: '2026-12-11',
      usd: ['9440.HK', '2024-12-16'],
    },
  ],
  [
    '3441.HK',
    {
      isin: 'HK0001127072',
      name: 'CSOP FTSE EW EQ SELECT ETF',
      short: 'CSOP EWSELECT',
      local: '南方东西精选',
      listed: '2025-03-31',
      company: 'Csop Etf Series - Csop Ftse Etf Connect East-west Succession Equity Select Etf',
      group: 'Equities',
      category: 'Emerging Markets',
      family: 'CSOP Asset Management',
      summary: 'a0bd3a5cda79647e40f8c081dd9bad10b13166d81a02b9e3e3b071d0067c0cb3',
      theme: '权益 · 东西精选',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3442.HK',
    {
      isin: 'HK0001127064',
      name: 'CSOP HS HK-US TECH ETF',
      short: 'CSOP HKUSTECH',
      local: '南方港美科技',
      listed: '2025-03-31',
      company: 'CSOP Hang Seng HK-US TECH ETF',
      group: 'Information Technology',
      category: 'Developed Markets',
      family: 'CSOP Asset Management',
      summary: 'cbc79c0ea4ff8df7be051b2b35220e70335b51554377ec6f119ed7a466cc7d43',
      theme: '信息技术 · 港美科技',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3457.HK',
    {
      isin: 'HK0001243747',
      name: 'TAIKANG HK HKD MM',
      short: 'A TK HKD MM',
      local: 'A泰康港元',
      listed: '2026-02-27',
      company: 'Taikang Hong Kong Etf Series - Taikang Hong Kong Hkd Money Market Etf',
      group: 'Cash',
      category: 'Money Market Instruments',
      family: '',
      summary: '11d8618334aba89c0456e9443a68eda3e5b7f3d0c3bac5b2f4f3cabf2f0a1c40',
      theme: '现金管理 · 港元货币市场',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3471.HK',
    {
      isin: 'HK0001224937',
      name: 'CHINAAMC HKD DIGITAL MMF',
      short: 'A CAM HKDTMMF',
      local: 'A华夏港元数',
      listed: '2025-12-08',
      company: 'Chinaamc Hkd Digital Money Market Fund',
      group: 'Cash',
      category: 'Money Market Instruments',
      family: '',
      summary: '92cdc9b0eac482389de47f35e52306d2d73a2ae728ad97b1d5bce6aad6eba2eb',
      theme: '现金管理 · 港元数字货币市场基金',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3473.HK',
    {
      isin: 'HK0001275350',
      name: 'CSOP A TEC&DIV',
      short: 'CSOP ASIA TECH',
      local: '南方亚洲科技股息',
      listed: '2026-05-18',
      company: 'Csop Etf Series - Csop Ftse Asia Tech Index Etf',
      group: 'Equities',
      category: 'Emerging Markets',
      family: 'CSOP Asset Management',
      summary: 'ae81c57d83db07ffe164b593269f46aa1dee0ca9f7070576fee8a57d6bea8745',
      theme: '信息技术 · 亚洲科技与股息',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3476.HK',
    {
      isin: 'HK0001157814',
      name: 'HS JPM US EQ INC ACTIVE ETF',
      short: 'A HSJPUSINCOME',
      local: 'A恒生摩根美入息',
      listed: '2025-08-04',
      company: 'Hang Seng Jpmorgan Us Equity Premium Income Active Etf',
      group: '',
      category: '',
      family: '',
      summary: 'e5d0161ed69f7ba802851d06a8b57daeb5205a8c27c54beb48225331e1f48c83',
      theme: '权益 · 美国股票入息策略',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3488.HK',
    {
      isin: 'HK0001288114',
      name: 'Value Partners HK-US Dividend Low Volatility ETF',
      short: 'VP DIV LO VOL',
      local: '惠理港美红利低波',
      listed: '2026-06-08',
      company: 'Value Partners Hk-us High Dividend Low Volatility Etf',
      group: 'Equities',
      category: 'Value',
      family: '',
      summary: '42220cd43d231fabdb0cc9170578bcc147e976cf0063f73a00cccbf7c23c1b7c',
      theme: '权益 · 港美高股息低波动',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '3533.HK',
    {
      isin: 'HK0001279717',
      name: 'Global X GCC Active ETF',
      short: 'XA GX GOLD CC',
      local: 'XAGX金兑',
      listed: '2026-06-29',
      company: 'Global X Exchange Traded Funds Series Ofc - Global X Gold Covered Call Active Etf',
      group: '',
      category: '',
      family: 'Global X Funds',
      summary: 'bf99024455fb4dbe916f6d68653d5aa27534c310987afe23bebc40933891b825',
      theme: '商品资源 · 黄金备兑策略（合成）',
      verifiedFrom: '2026-12-11',
      usd: ['41533.HK', '2026-06-29'],
    },
  ],
  [
    '3535.HK',
    {
      isin: 'HK0001281473',
      name: 'CSOP HK-JP CASH FLOW ETF',
      short: 'CSOP HKJPCF',
      local: '南方港日现金流',
      listed: '2026-05-18',
      company: 'Csop Nomura Ftse Hk-japan Cash Flow Index Etf',
      group: 'Equities',
      category: 'Developed Markets',
      family: 'CSOP Asset Management',
      summary: 'baa7e73e330ad31f19c251c0be85395088923aa91c285ed804026940ffa2db95',
      theme: '权益 · 港日现金流',
      verifiedFrom: '2026-12-11',
    },
  ],
  [
    '2806.HK',
    {
      isin: 'HK0000562634',
      family: 'Global X Funds',
      name: 'Global X China Consumer',
      short: 'GX CN CONSUME',
      local: 'GX中国消费',
      company: 'Global X ETF Series OFC - Global X China Consumer Brand ETF',
      listed: '2020-01-16',
      usd: ['9806.HK', '2020-01-16'],
      group: 'Consumer Discretionary',
      category: 'Emerging Markets',
      summary: '2b08e2e58f6cefa4d0bef5edddd5adbd4527c0ed51693eadba84927abbe6843a',
    },
  ],
  [
    '2807.HK',
    {
      isin: 'HK0000637857',
      family: 'Global X Funds',
      name: 'Global X China Robotics',
      short: 'GX CN ROBO&AI',
      local: 'GX中国机智',
      company: 'Global X ETF Series OFC - Global X China Robotics and Artificial Intelligence ETF',
      listed: '2020-08-06',
      usd: ['9807.HK', '2020-08-06'],
      group: 'Equities',
      category: 'Emerging Markets',
      summary: '0fdd0c03721c852fc5952da89c3016e6e60d937e7c1c9063972bbff20e8cce12',
    },
  ],
  [
    '3075.HK',
    {
      isin: 'HK0000945664',
      family: 'Global X Funds',
      name: 'GX ASUSD BOND',
      short: 'GX ASUSD BOND',
      local: 'GX亚洲美债',
      company:
        'Global X Exchange Traded Funds Series OFC - Global X Asia USD Investment Grade Bond ETF',
      listed: '2023-10-11',
      usd: ['9075.HK', '2023-10-11'],
      group: 'Fixed Income',
      category: 'Corporate Bonds',
      summary: '99335988545a84fa796c8bc6396f86d4a567bf46bacef0e09811722d0ec8f878',
    },
  ],
  [
    '3116.HK',
    {
      isin: 'HK0000866985',
      family: 'Global X Funds',
      name: 'GX AP HIGH DIV',
      short: 'GX AP HIGH DIV',
      local: 'GX亚太高股息率',
      company: 'Global X ETF Series II - Global X Asia Pacific High Dividend Yield ETF',
      listed: '2022-07-26',
      group: 'Equities',
      category: 'Value',
      summary: '2156b1e1b04e60ab1cd9a4206fced67f76400ed99e3580bff9b3950a500d2363',
    },
  ],
  [
    '3119.HK',
    {
      isin: 'HK0000756236',
      family: 'Global X Funds',
      name: 'GLOBALX ASIA SEMCON ETF-HKD',
      short: 'GX ASIA SEMICON',
      local: 'GX亚洲半导体',
      company: 'Global X Asia Semiconductor ETF',
      listed: '2021-07-22',
      group: 'Information Technology',
      category: 'Emerging Markets',
      summary: '82bb6bbbf7c236d4e1e46994784deb38e3862a355173a836a3fbf5ae213189c4',
    },
  ],
  [
    '3150.HK',
    {
      isin: 'HK0000962941',
      family: 'Global X Funds',
      name: 'Global X JP Global Leaders',
      short: 'GX JP GL LEADER',
      local: 'GX日本全球领导',
      company: 'MIRAE ASSET GBL INVMTS (HK) LTD- GLOBAL X JAPAN GLOBAL LEADERS ETF HKD',
      listed: '2023-11-27',
      group: 'Equities',
      category: 'Developed Markets',
      summary: 'deca25e7091aa5f96f2c583c4cd95f02b97d0265630c7d1c4d223ac2ede4d7fe',
    },
  ],
  [
    '3448.HK',
    {
      isin: 'HK0001149431',
      family: 'Global X Funds',
      name: 'GX CHINA TECH',
      short: 'GX CHINA TECH',
      local: 'GX中国科技',
      company: 'Global X Exchange Traded Funds Series Ofc - Global X China Core Tech Etf',
      listed: '2025-07-14',
      group: 'Information Technology',
      category: 'Emerging Markets',
      summary: '903e4beab0aca185ed77dabccb7f31af36201a76d2769eebbce0ca8ba21ce3f4',
    },
  ],
  [
    '3450.HK',
    {
      isin: 'HK0001025037',
      family: 'Global X Funds',
      name: 'GLOBAL X US TREAS 3-5 Y ETF',
      short: 'GX 3-5Y UST',
      local: 'GX35美债',
      company: 'Global X Etf Series Global X Us Treasury 3-5 Year Etf',
      listed: '2024-07-11',
      usd: ['9450.HK', '2025-07-24'],
      group: 'Fixed Income',
      category: 'Treasury Bonds',
      summary: 'bb3cc182a97b678319f31b8d54ff217870c6621a0beb0026cadf313911c639ce',
    },
  ],
  // Reviewed against issuer documents and the 2026-12-11 HK session.
  // An empty family is an exact value, never a wildcard for the manager.
  [
    '2812.HK',
    {
      isin: 'HK0000422805',
      name: 'Samsung CSI China Dragon Internet ETF',
      short: 'SAMSUNGCDGN',
      local: '三星中国龙网',
      company: 'Samsung Asset Management (Hong Kong) Limited- CSI China Dragon Internet ETF',
      listed: '2018-06-20',
      verifiedFrom: '2026-12-11',
      family: 'Samsung Asset Management',
      group: 'Equities',
      category: 'Emerging Markets',
      summary: '116a5d90652bc88fa66b2ed04c29af7b6f1daaf951b32694778f05a8fb0b7537',
      usd: ['9812.HK', '2018-06-20'],
    },
  ],
  [
    '2827.HK',
    {
      isin: 'HK2827039002',
      name: 'W.I.S.E. - CSI 300 China Tracker',
      short: 'WISE CSI300 ETF',
      local: '标智沪深300',
      company: 'World Index Shares ETFs - CSI 300 China Tracker',
      listed: '2024-04-24',
      verifiedFrom: '2026-12-11',
      family: 'BOCI-Prudential Asset Management',
      group: 'Equities',
      category: 'Emerging Markets',
      summary: 'b21a51fd01a25005ce0309599cbb27a25729b0463148474d43b63c19c4069a72',
    },
  ],
  [
    '3024.HK',
    {
      isin: 'HK0000052297',
      name: 'W.I.S.E. - SSE 50 CHINA',
      short: 'WISE SSE50ETF',
      local: '标智上证50',
      company: 'World Index Shares ETFs - SSE 50 China Tracker',
      listed: '2009-04-15',
      verifiedFrom: '2026-12-11',
      family: 'BOCI-Prudential Asset Management',
      group: 'Equities',
      category: 'Emerging Markets',
      summary: '19dec47af1346418403d55b7672d8836982e2fcb6bcbac973923666d45c289e0',
    },
  ],
  [
    '3064.HK',
    {
      isin: 'HK0001107736',
      name: 'GLB X MSCI APAC EX JP',
      short: 'GX APAC',
      local: 'GX亚太',
      company:
        'Global X Exchange Traded Funds Series OFC - Global X MSCI Asia Pacific ex Japan ETF',
      listed: '2025-07-24',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Equities',
      category: 'Developed Markets',
      summary: 'd08e4576feec5a5b9241cc56119bdf73ee89aeabf5f82d72a6ec30c8200d8704',
      usd: ['9064.HK', '2025-07-21'],
    },
  ],
  [
    '3070.HK',
    {
      isin: 'HK0000098449',
      name: 'PING AN OF CHINA CSI HK',
      short: 'PING AN HKDIV',
      local: '平安香港高息',
      company: 'Ping An of China Trust - Ping An of China CSI HK Dividend ETF',
      listed: '2012-02-14',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Equities',
      category: 'Emerging Markets',
      summary: 'd08f5cf59b1ef3ec3054f691256c4057af5a011bd21535c2e7094db04df5f957',
      usd: ['9070.HK', '2024-10-14'],
    },
  ],
  [
    '3076.HK',
    {
      isin: 'HK0000817103',
      name: 'FB TW SEMICON',
      short: 'FB TW SEMICON',
      local: '富邦台湾半导体',
      company: 'Fubon NYSE FactSet Taiwan Core Semiconductor Index ETF',
      listed: '2022-01-12',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Information Technology',
      category: 'Emerging Markets',
      summary: 'f68e17b5dd4b3848f1b34094dba50195ce8542e518c4af2073a6402fb3a11f21',
    },
  ],
  [
    '3132.HK',
    {
      isin: 'HK0000792413',
      name: 'SAMSUNG BBG GB SMCD ETF-HKD',
      short: 'SAMSUNG SEMICON',
      local: '三星环球半导体',
      company: 'Samsung Bloomberg Global Semiconductor ETF',
      listed: '2021-11-08',
      verifiedFrom: '2026-12-11',
      family: 'Samsung Asset Management',
      group: 'Information Technology',
      category: 'Emerging Markets',
      summary: '56085a506a57c4e128b6d5052647467d6f019b5493e9e5b37cf7c3f5ea7dc5aa',
    },
  ],
  [
    '3139.HK',
    {
      isin: 'HK0000838257',
      name: 'A GX EV ROBOT',
      short: 'A GX EV ROBOT',
      local: 'AGX电车机器人',
      company: 'Global X Exchange Traded Funds Series - Global X EV And Humanoid Robot Active ETF',
      listed: '2025-12-15',
      verifiedFrom: '2026-12-11',
      family: 'Global X Funds',
      group: 'Consumer Discretionary',
      category: 'Developed Markets',
      summary: 'c52f75ec3d04abaca9bd508413522deb5d0725ea43babee5d9c7038928c72b32',
    },
  ],
  [
    '3186.HK',
    {
      isin: 'HK0001254553',
      name: 'EFUND BIOPHAR SELCT',
      short: 'EFUND BIOPHAR',
      local: '易方达生物医药',
      company: 'E Fund ETFs Trust - E Fund (HK) Solactive Biopharma Select Index ETF',
      listed: '2026-03-23',
      verifiedFrom: '2026-12-11',
      family: 'E Fund Management',
      group: 'Health Care',
      category: 'Developed Markets',
      summary: '9e5ae2fe39fa0ce51a2826c4cda29b254340812d4f2dde43f9cde3183488fa4d',
    },
  ],
  [
    '3190.HK',
    {
      isin: 'HK0000865532',
      name: 'FUBON SSHK HIGH DIV ETF',
      short: 'FB SSH HIGH DIV',
      local: '富邦沪深港高股息',
      company: 'Fubon Shanghai-Shenzhen-Hong Kong High Dividend Yield ETF',
      listed: '2022-07-08',
      verifiedFrom: '2026-12-11',
      family: 'Fubon Securities Investment Trust',
      group: 'Equities',
      category: 'Emerging Markets',
      summary: '25164029a5978dd29ca649745f6a534b3f061a29611fdceeda6197fbcaaa8050',
    },
  ],
  [
    '3419.HK',
    {
      isin: 'HK0000978962',
      name: 'Global X HSI Components Covered Call Active ETF',
      short: 'A GX HSICC',
      local: 'AGX恒指备兑',
      company: 'Global X Exchange Traded Funds Series OFC - Global X HSI Covered Call Active ETF',
      listed: '2024-03-18',
      verifiedFrom: '2026-12-11',
      family: 'Global X Funds',
      group: 'Derivatives',
      category: 'Developed Markets',
      summary: '96256793129cd89a73cb8ccefa0ab7941a78c42bf727334571d008a6d0c9c235',
    },
  ],
  [
    '3436.HK',
    {
      isin: 'HK0001048344',
      name: 'HS CMS BBG UST 1-3Y IDX ETF',
      short: 'HSCMS 1-3Y UST',
      local: '恒生招商一三美债',
      company: 'Hang Seng CMS Bloomberg US Treasury 1-3 Year Index ETF',
      listed: '2024-11-12',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Fixed Income',
      category: 'Treasury Bonds',
      summary: '538354cb92ef3e1b75ac9479f4783fd4a8ed202c2f4865897cbfc2bb81a83f7d',
    },
  ],
  [
    '3444.HK',
    {
      isin: 'HK0001298493',
      name: 'HS HK EQUITY',
      short: 'HS HK EQUITY',
      local: '恒生香港股票',
      company: 'Hang Seng Ftse Hong Kong Equity ETF',
      listed: '2026-05-13',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Equities',
      category: 'Emerging Markets',
      summary: '25f7f6ca4be9101c2aa90e9b237c96f274a65a243f6158e5813ab411cb4494d7',
    },
  ],
  [
    '3456.HK',
    {
      isin: 'HK0001311247',
      name: 'E FUND HKEX TECH 100 INDEX',
      short: 'EFUND HKEX TECH',
      local: '易方达港交所科技',
      company: 'E Fund (Hk) Hkex Tech 100 Index Etf',
      listed: '2026-06-26',
      verifiedFrom: '2026-12-11',
      family: 'E Fund Management',
      group: 'Information Technology',
      category: 'Emerging Markets',
      summary: '8ae888cfd4f9c2bad00472d56146beabf132bce4ce47fa32c7c05254833bb90c',
    },
  ],
  [
    '3472.HK',
    {
      isin: 'HK0001224945',
      name: 'CHINAAMC USD DIGITAL MMF',
      short: 'A CAM USDTMMF',
      local: 'A华夏美元数',
      company: 'Chinaamc Digital Ofc - Chinaamc Usd Digital Money Market Fund',
      listed: '2025-12-08',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Cash',
      category: 'Money Market Instruments',
      summary: '2b710bcf009626bd408d9325ed88efbafe70901bd629732d6ed661164a6af735',
      usd: ['9472.HK', '2025-12-08'],
    },
  ],
  [
    '3486.HK',
    {
      isin: 'HK0001254546',
      name: 'EFUND ASIA SEMICONDUCTOR',
      short: 'EFUND A SEMICON',
      local: '易方达亚洲半导体',
      company: 'E Fund ETFs Trust - E Fund (HK) Solactive Asia Semiconductor Select Index ETF',
      listed: '2026-03-26',
      verifiedFrom: '2026-12-11',
      family: 'E Fund Management',
      group: 'Information Technology',
      category: 'Emerging Markets',
      summary: 'a141c74fe67ef831afdc23392e69c851fcd576cb4908c13f8a008b9c7391ec58',
    },
  ],
  [
    '3519.HK',
    {
      isin: 'HK0001298436',
      name: 'HANG SENG HSCEI COVERED CALL ETF',
      short: 'A HSCEICC',
      local: 'A恒生国指备兑',
      company: 'Hang Seng Hscei Covered Call Active Etf',
      listed: '2026-05-11',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Derivatives',
      category: 'Developed Markets',
      summary: '2c20b5e4dd912286d036632ef19b8cd2eaefa26496caf0dee250433bca5b28bd',
    },
  ],
  [
    '3589.HK',
    {
      isin: 'HK0001298378',
      name: 'HANG SENG TECH COVERED CALL ETF',
      short: 'A HSTECHCC',
      local: 'A恒生科技备兑',
      company: 'Hang Seng Investment Funds Series IV - Hang Seng Tech Covered Call Active ETF',
      listed: '2026-05-11',
      verifiedFrom: '2026-12-11',
      family: '',
      group: 'Derivatives',
      category: 'Developed Markets',
      summary: '294515c82e4f8800129905cc215fa3f3a2f89030c00d64081453f4295f77cf18',
    },
  ],
])

export function reviewedEtf(symbol: string) {
  return products.get(symbol)
}

// Two iShares products also appear in the open directory with the same
// ISIN in CNY. Validate that second record in full before binding HKD.
export function pairedDirectory(cols: string[]) {
  if (!/^8\d{4}\.HK$/.test(cols[0])) return
  const ticker = cols[0].slice(1)
  const fund = products.get(ticker)
  if (!fund?.pairedSummary || cols[0] !== fund.cny?.[0]) return
  if (exactDirectory(cols, fund, true)) return ticker
}

export function exactDirectory(cols: string[], fund: Fund, paired = false) {
  return (
    cols.length === 11 &&
    cols[1] === fund.name &&
    cols[2] === (paired ? 'CNY' : 'HKD') &&
    cols[4] === fund.group &&
    cols[5] === fund.category &&
    cols[6] === fund.family &&
    cols[7] === 'HKG' &&
    cols[8] === 'XHKG' &&
    cols[9] === fund.isin &&
    cols[10] === 'False' &&
    cols[3].length <= 512 &&
    createHash('sha256').update(cols[3]).digest('hex') ===
      (paired ? fund.pairedSummary : fund.summary)
  )
}

export function exactMaster(fund: Fund, rows: unknown[], titleCount: number) {
  if (titleCount !== 1 + Number(!!fund.usd) + Number(!!fund.cny)) return false
  return (
    (!fund.usd || exactCounter(fund, rows, fund.usd, 'USD')) &&
    (!fund.cny || exactCounter(fund, rows, fund.cny, 'CNY'))
  )
}
function exactCounter(
  fund: Fund,
  rows: unknown[],
  [symbol, day]: [string, string],
  currency: 'USD' | 'CNY',
) {
  const suffix = currency === 'USD' ? '-U' : '-R'
  const matches = rows.filter((x) => record(x) && x.ticker === symbol)
  const sibling = matches[0]
  return (
    matches.length === 1 &&
    record(sibling) &&
    sibling.full_exchange_name === 'HKSE' &&
    sibling.market === 'hk' &&
    sibling.symbol === 'ALL_HK' &&
    sibling.long_name === fund.company &&
    sibling.currency === currency &&
    sibling.quote_type === 'ETF' &&
    sibling.is_delisted === false &&
    sibling.delisted_at === null &&
    sibling.isin === null &&
    sibling.short_name ===
      (currency === 'CNY' && fund.cnyShort ? fund.cnyShort : fund.short + suffix) &&
    (!fund.theme || sibling.zh_short_name === (fund.siblingLocal ?? fund.local) + suffix) &&
    sibling.first_traded_date === day + 'T00:00:00+00:00'
  )
}
