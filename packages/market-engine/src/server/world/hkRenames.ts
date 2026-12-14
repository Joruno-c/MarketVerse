import type { WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'

// Exchange announcements give the effective trading abbreviations and
// continuity of the listed issuer. "first" pins the vendor's first observed
// trade date. For older listings it need not equal the legal listing date.
// Neither URLs nor any supplied websites are fetched.
type Rename = {
  symbol: string
  name: string
  company: string
  short: string
  local: string
  first: string
  effective: string
  // Ordered directory and quote-master hosts from the company disclosures.
  // Use the later of the name/counter date and the matching site disclosure.
  sites?: readonly [string, string]
}
const renamed = new Map<string, Rename>([
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2022/0816/2022081601388.pdf
  [
    'BMG805AL1070',
    {
      symbol: '0412.HK',
      name: 'China Shandong Hi-Speed Financial Group Limited',
      company: 'Shandong Hi-Speed Holdings Group Limited',
      short: 'SDHG',
      local: '山高控股',
      first: '2005-09-29',
      effective: '2022-09-02',
      sites: ['http://www.csfg.com.hk', 'https://www.sdhg.com.hk'],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2023/0914/2023091400850.pdf
  [
    'BMG2118X1056',
    {
      symbol: '0952.HK',
      name: 'China Tonghai International Financial Limited',
      company: 'Quam Plus International Financial Limited',
      short: 'QUAM PLUS FIN',
      local: '华富建业金融',
      first: '2005-09-29',
      effective: '2023-09-14',
      sites: ['http://www.tonghaifinancial.com', 'https://www.quamplus.com'],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0113/2026011300294.pdf
  [
    'KYG2119S1131',
    {
      symbol: '1253.HK',
      name: 'China Greenland Broad Greenstate Group Company Limited',
      company: 'China Green Broad Ecological Technology Company Limited',
      short: 'GREEN BROAD',
      local: '绿博生态',
      first: '2014-07-21',
      effective: '2026-01-13',
      sites: [
        'http://www.greenland-broadgreenstate.com.cn',
        'https://www.greenbroad-ecological.com.cn',
      ],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2022/0920/2022092000790.pdf
  [
    'KYG8918D1088',
    {
      symbol: '1312.HK',
      name: 'Tongfang Kontafarma Holdings Limited',
      company: 'Kontafarma China Holdings Limited',
      short: 'KONTA CHINA',
      local: '华控康泰',
      first: '2012-01-18',
      effective: '2022-09-23',
      sites: ['http://www.tfkf.com.hk', 'https://www.kontafarma.com.hk'],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2024/0116/2024011600337.pdf
  [
    'CNE100003NH7',
    {
      symbol: '1501.HK',
      name: 'Shanghai Kindly Medical Instruments Co., Ltd.',
      company: 'Shanghai INT Medical Instruments Co., Ltd.',
      short: 'INT MEDICAL',
      local: '瑛泰医疗',
      first: '2019-11-08',
      effective: '2024-01-19',
      sites: ['http://www.kdl-int.com', 'https://int-medical.com'],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1123/2026112301116.pdf
  [
    'KYG2006G1313',
    {
      symbol: '1735.HK',
      name: 'Central Holding Group Co. Ltd.',
      company: 'Central AI Technology Group Limited',
      short: 'CENTRAL AI',
      local: '中环智算',
      first: '2018-03-29',
      effective: '2026-11-26',
      sites: ['https://www.centralenergy.cn', 'https://www.centralenergy.cn'],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2021/0622/2021062200925.pdf
  [
    'KYG7013H1056',
    {
      symbol: '1830.HK',
      name: 'Perfect Shape Medical Limited',
      company: 'Perfect Medical Health Management Limited',
      short: 'PERFECT MEDICAL',
      local: '完美医疗',
      first: '2012-02-10',
      effective: '2021-06-25',
      sites: ['http://www.psmedical.com.hk', 'https://perfectmedical.com'],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2025/0226/2025022600527.pdf
  [
    'CNE100004280',
    {
      symbol: '9677.HK',
      name: 'Weihai City Commercial Bank Co., Ltd.',
      company: 'Weihai Bank Co., Ltd.',
      short: 'WEIHAI BANK',
      local: '威海银行',
      first: '2020-10-12',
      effective: '2025-03-28',
      sites: ['http://www.whccb.com', 'https://www.whccb.com'],
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0805/2026080501318.pdf#page=2
  [
    'KYG2118V1178',
    {
      symbol: '0527.HK',
      name: 'China Ruifeng Renewable Energy Holdings Limited',
      company: 'Ruifeng Green Energy AI Computing Holdings Limited',
      short: 'RF GREEN EN AI',
      local: '瑞风绿能智算',
      first: '2006-06-09',
      effective: '2026-08-10',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2022/0829/2022082901050.pdf#page=13
  [
    'BMG3932X1231',
    {
      symbol: '0905.HK',
      name: 'Global Mastermind Capital Limited',
      company: 'Walnut Capital Limited',
      short: 'WALNUT CAP',
      local: '胡桃资本',
      first: '2000-01-24',
      effective: '2022-08-03',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0706/2026070600886.pdf#page=1
  [
    'BMG7403L1384',
    {
      symbol: '1196.HK',
      name: 'Realord Group Holdings Limited',
      company: 'Realord Technology Company Limited',
      short: 'REALORD TECH',
      local: '伟禄科技股份',
      first: '2001-05-28',
      effective: '2026-07-09',
    },
  ],
  // https://www.hkexnews.hk/listedco/listconews/sehk/2026/1127/2026112700809_c.pdf#page=17
  [
    'KYG3774A1085',
    {
      symbol: '1489.HK',
      name: 'GC Construction Holdings Limited',
      company: 'Wisewin Innotech Group Limited',
      short: 'WISEWIN INNOTEC',
      local: '智盈科创',
      first: '2022-10-10',
      effective: '2026-11-13',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1028/2026102801097.pdf#page=2
  [
    'SG1CD6000000',
    {
      symbol: '1570.HK',
      name: 'Weiye Holdings Limited',
      company: 'DJSH International Holdings Limited',
      short: "DJSH INT'L",
      local: '鼎吉盛国际',
      first: '2016-04-06',
      effective: '2026-11-04',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1116/2026111600249.pdf#page=1
  [
    'KYG8061B1077',
    {
      symbol: '1657.HK',
      name: 'SG Group Holdings Limited',
      company: 'Sefon Holdings Limited',
      short: 'SEFON HOLDINGS',
      local: '四方伟业控股',
      first: '2017-03-21',
      effective: '2026-11-19',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2024/0625/2024062501039.pdf#page=1
  [
    'KYG1965A1013',
    {
      symbol: '1981.HK',
      name: 'Cathay Media and Education Group Inc.',
      company: 'Cathay Group Holdings Inc.',
      short: 'CATHAY GP HLDGS',
      local: '华夏控股',
      first: '2020-07-15',
      effective: '2024-06-28',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2021/1209/2021120900455.pdf#page=1
  [
    'HK0001215935',
    {
      symbol: '0103.HK',
      name: 'Shougang Concord Century Holdings Limited',
      company: 'Shougang Century Holdings Limited',
      short: 'SHOUGANG CENT',
      local: '首佳科技',
      first: '2000-01-04',
      effective: '2021-12-14',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2021/0728/2021072801499.pdf#page=1
  [
    'KYG4750S1131',
    {
      symbol: '0776.HK',
      name: 'Imperium Group Global Holdings Limited',
      company: 'Imperium Technology Group Limited',
      short: 'IMPERIUM TEC GP',
      local: '帝国科技集团',
      first: '2005-10-13',
      effective: '2021-08-02',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0603/2026060302470.pdf
  [
    'HK0000218211',
    {
      symbol: '1347.HK',
      name: 'Hua Hong Semiconductor Limited',
      company: 'Hua Hong Grace Semiconductor Limited',
      short: 'HUA HONG GRACE',
      local: '华虹宏力',
      first: '2014-10-15',
      effective: '2026-06-08',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1023/2026102301102_c.pdf#page=1
  [
    'KYG2124H1020',
    {
      symbol: '2175.HK',
      name: 'China General Education Group Limited',
      company: 'Trillion Holding Group Limited',
      short: 'TRILLION HLDG',
      local: '万艺控股集团',
      first: '2021-07-16',
      effective: '2026-10-28',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2022/1221/2022122100023.pdf#page=1
  [
    'KYG9877D1051',
    {
      symbol: '6123.HK',
      name: 'YTO Express (International) Holdings Limited',
      company: 'YTO International Express and Supply Chain Technology Limited',
      short: 'YTO INTL EXP',
      local: '圆通国际快递',
      first: '2014-07-11',
      effective: '2022-12-28',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/gem/2024/0902/2024090202542.pdf#page=8
  [
    'BMG215971026',
    {
      symbol: '8073.HK',
      name: 'China Singyes New Materials Holdings Limited',
      company: 'China Shuifa Singyes New Materials Holdings Limited',
      short: 'SFSY NEW MAT',
      local: '水发兴业新材料',
      first: '2017-07-24',
      effective: '2024-07-31',
    },
  ],
  // https://www1.hkexnews.hk/listedco/listconews/gem/2026/0608/2026060801308.pdf#page=1
  [
    'KYG8442C1886',
    {
      symbol: '8087.HK',
      name: 'China 33 Media Group Limited',
      company: 'China 33 Group Limited',
      short: 'CHINA 33 GROUP',
      local: '中国三三集团',
      first: '2011-02-28',
      effective: '2026-06-15',
    },
  ],
])

export function needsHkRename(i: WorldItem) {
  return i.market === 'HK' && i.kind === 'stock' && !!i.isin && renamed.has(i.isin)
}

// Both sides have passed the per-file host collision check. Only the pinned
// pair for this ISIN may bridge a host change. Do not make either an alias
// for unrelated listings, permit a reversed pair or fetch any website.
export function exactHkRenameSites(
  isin: string,
  directory: string,
  master: string,
  fingerprint: (raw: unknown) => string | null | undefined,
) {
  const pair = renamed.get(isin)?.sites
  return pair
    ? directory === fingerprint(pair[0]) && master === fingerprint(pair[1])
    : directory === master
}

export function exactHkRename(i: WorldItem, r: DojoRow, short: string, local: string) {
  const x = i.isin && renamed.get(i.isin)
  return (
    !!x &&
    i.symbol === x.symbol &&
    i.name === x.name &&
    r.company === x.company &&
    short === x.short &&
    local === x.local &&
    r.name === x.local &&
    r.listed === x.first &&
    r.date >= x.effective
  )
}
