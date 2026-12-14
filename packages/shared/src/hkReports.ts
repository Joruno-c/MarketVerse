import type { WorldItem } from './world'

export const HK_TABLE_HREF =
  'https://www.hkex.com.hk/-/media/HKEX-Market/Products/Securities/Stock-Code-Allocation-Plan/scap.pdf'

/** Stock Code Allocation Plan, 12 March 2026, pages 1–2. A range cannot
 * determine the current issuer, exchange ratio, or the end of a parallel line. */
export function hkTemporaryCounter(symbol: string): '主板' | 'GEM' | undefined {
  if (!/^\d{4,5}\.HK$/.test(symbol)) return
  const code = Number(symbol.slice(0, -3))
  if (code >= 8551 && code <= 8600) return 'GEM'
  if ((code >= 2900 && code <= 2999) || (code >= 82900 && code <= 82999)) return '主板'
}

type Business = Readonly<{
  name: string
  alias: string
  issuer: string
  isin: string
  sector: string
  industry: string
  published: string
  document: string
  href: string
  identityHref: string
}>

function pages(pdf: string, business: number, identity: number) {
  return { href: pdf + '#page=' + business, identityHref: pdf + '#page=' + identity }
}

// Original descriptions of issuer activities. These are not exchange
// classifications. No runtime calls to issuers or identifier services.
const businesses = new Map<string, Business>([
  [
    '01312',
    {
      name: 'Tongfang Kontafarma Holdings Limited',
      alias: '华控康泰',
      isin: 'KYG8918D1088',
      issuer: '华控康泰集团有限公司',
      sector: '医疗健康',
      industry: '制药 · 化学药、原料药与健康服务',
      published: '2026-04-23',
      document: '2025 年年报',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0423/2026042302056.pdf',
        9,
        1,
      ),
    },
  ],
  [
    '01735',
    {
      name: 'Central Holding Group Co. Ltd.',
      alias: '中环智算',
      isin: 'KYG2006G1313',
      issuer: '中环智算科技控股集团有限公司',
      sector: '工业',
      industry: '新能源工程 · 光伏电池与工程总承包',
      published: '2026-04-29',
      document: '2025 年环境、社会及管治报告（更名前）',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/sehk/2026/0429/2026042904178.pdf',
        5,
        5,
      ),
    },
  ],
  [
    '01830',
    {
      name: 'Perfect Shape Medical Limited',
      alias: '完美医疗',
      isin: 'KYG7013H1056',
      issuer: '完美医疗健康管理有限公司',
      sector: '可选消费',
      industry: '消费者服务 · 医疗美容与健康护理',
      published: '2026-11-16',
      document: '截至 2026 年 9 月的中期业绩公告',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1116/2026111601407.pdf',
        6,
        1,
      ),
    },
  ],
  [
    '00032',
    {
      name: 'The Cross-Harbour (Holdings) Limited',
      alias: '港通控股',
      isin: 'HK0032009356',
      issuer: '港通控股有限公司',
      sector: '工业',
      industry: '综合服务 · 驾驶培训与投资管理',
      published: '2026-03-20',
      document: '2025 年全年业绩公告',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/sehk/2026/0320/2026032001275_c.pdf',
        7,
        1,
      ),
    },
  ],
  [
    '00977',
    {
      name: 'KUXIN',
      alias: '酷芯',
      isin: 'CNE100008398',
      issuer: '合肥酷芯微电子股份有限公司',
      sector: '信息技术',
      industry: '半导体 · 视觉处理 AI 芯片设计',
      published: '2026-11-30',
      document: '全球发售招股章程',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/sehk/2026/1130/2026113000010_c.pdf',
        137,
        1,
      ),
    },
  ],
  [
    '01123',
    {
      name: 'China-Hongkong Photo Products Holdings Limited',
      alias: '中港照相',
      isin: 'BMG2106Y1075',
      issuer: '中港照相器材集团有限公司',
      sector: '可选消费',
      industry: '专业零售 · 影像产品与家电',
      published: '2026-06-23',
      document: '截至 2026 年 3 月的全年业绩公告',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0623/2026062300549_c.pdf',
        10,
        1,
      ),
    },
  ],
  [
    '02206',
    {
      name: 'SICHUAN NEAUTUS TRADITION-H',
      alias: '新荷花',
      isin: 'CNE1000081J1',
      issuer: '四川新荷花中药饮片股份有限公司',
      sector: '医疗健康',
      industry: '中药 · 中药饮片',
      published: '2026-10-30',
      document: '全球发售招股章程',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/sehk/2026/1030/2026103000020_c.pdf',
        10,
        2,
      ),
    },
  ],
  [
    '02636',
    {
      name: 'SHENZHEN TRANSSION HOLDI-H',
      alias: '传音控股',
      isin: 'CNE100007ZN0',
      issuer: '深圳传音控股股份有限公司',
      sector: '信息技术',
      industry: '消费电子 · 手机与智能终端',
      published: '2026-08-18',
      document: '2026 年半年度报告',
      href: 'https://static.cninfo.com.cn/finalpage/2026-08-18/1225476410.PDF#page=12',
      identityHref: 'https://static.cninfo.com.cn/finalpage/2026-10-16/1225606076.PDF#page=1',
    },
  ],
  [
    '03275',
    {
      name: 'CHANGZHOU MICROINTELLIGEN-H',
      alias: '微亿智造',
      isin: 'CNE1000080R6',
      issuer: '常州微亿智造科技股份有限公司',
      sector: '工业',
      industry: '工业自动化 · 具身智能机器人',
      published: '2026-11-23',
      document: '全球发售招股章程',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/sehk/2026/1123/2026112300008_c.pdf',
        145,
        2,
      ),
    },
  ],
  [
    '03364',
    {
      name: 'YUEN KEE FOOD GROUP CO L-H',
      alias: '袁记食品',
      isin: 'CNE100007X70',
      issuer: '袁记食品集团股份有限公司',
      sector: '可选消费',
      industry: '酒店餐饮与休闲 · 中式快餐',
      published: '2026-11-27',
      document: '全球发售招股章程',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/sehk/2026/1127/2026112700026_c.pdf',
        12,
        1,
      ),
    },
  ],
  [
    '03707',
    {
      name: 'SSI NEW MATERIAL ZHENJIAN-H',
      alias: '贝斯特材',
      isin: 'CNE1000082V4',
      issuer: '镇江贝斯特新材料股份有限公司',
      sector: '原材料',
      industry: '电子功能材料 · 声学与电子陶瓷',
      published: '2026-11-27',
      document: '全球发售招股章程',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1127/2026112700022_c.pdf',
        12,
        2,
      ),
    },
  ],
  [
    '06113',
    {
      name: 'BitStrat Holdings Limited',
      alias: '比特策略',
      isin: 'KYG9350R1002',
      issuer: '比特策略控股有限公司',
      sector: '工业',
      industry: '商业服务 · 电话营销与投资',
      published: '2026-08-27',
      document: '2026 年中期业绩公告',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0827/2026082701959.pdf',
        5,
        1,
      ),
    },
  ],
  [
    '06915',
    {
      name: 'JIANGXI BIO',
      alias: '江西生物',
      isin: 'CNE100007Q61',
      issuer: '江西生物制品研究所股份有限公司',
      sector: '医疗健康',
      industry: '生物科技 · 抗血清制品',
      published: '2026-06-22',
      document: '全球发售招股章程',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0622/2026062200066_c.pdf',
        11,
        2,
      ),
    },
  ],
  [
    '06935',
    {
      name: 'ADASPACE TECHNOLOGY CO L-H',
      alias: '国星宇航',
      isin: 'CNE1000081W4',
      issuer: '成都国星宇航科技股份有限公司',
      sector: '工业',
      industry: '商业航天 · 卫星与星基服务',
      published: '2026-11-05',
      document: '全球发售招股章程',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1105/2026110500056_c.pdf',
        10,
        2,
      ),
    },
  ],
  [
    '07672',
    {
      name: 'JIANGSU XINDE SEMICONDUCT-H',
      alias: '芯德半导体',
      isin: 'CNE1000081K9',
      issuer: '江苏芯德半导体科技股份有限公司',
      sector: '信息技术',
      industry: '半导体 · 芯片封装与测试',
      published: '2026-10-30',
      document: '全球发售招股章程',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/sehk/2026/1030/2026103000028_c.pdf',
        10,
        1,
      ),
    },
  ],
  [
    '08035',
    {
      name: 'Janco Holdings Limited',
      alias: '骏高控股',
      isin: 'KYG5017F1090',
      issuer: '骏高控股有限公司',
      sector: '工业',
      industry: '货运与物流 · 空海运代理与仓储',
      published: '2026-08-26',
      document: '2026 年中期业绩公告',
      ...pages(
        'https://www1.hkexnews.hk/listedco/listconews/gem/2026/0826/2026082601651.pdf',
        13,
        1,
      ),
    },
  ],
  [
    '08222',
    {
      name: 'E Lighting Group Holdings Limited',
      alias: '壹照明',
      isin: 'KYG3003A1013',
      issuer: '壹照明集团控股有限公司',
      sector: '可选消费',
      industry: '专业零售 · 灯饰与家居',
      published: '2026-11-20',
      document: '2026/27 年中期报告',
      ...pages(
        'https://www.hkexnews.hk/listedco/listconews/gem/2026/1120/2026112000764_c.pdf',
        5,
        1,
      ),
    },
  ],
])

/** For the map and issuer links only. Exact directory identity is mandatory.
 * Never infer a fungible security, price, or corporate action from a name. */
export function hkIssuerBusiness(item: WorldItem): Business | undefined {
  const code = item.ref
  if (
    item.market !== 'HK' ||
    item.exchange !== 'HKEX' ||
    item.kind !== 'stock' ||
    item.category !== '股票' ||
    item.currency !== 'HKD' ||
    !code ||
    item.symbol !== code.slice(1) + '.HK' ||
    item.id !== 'HKEX:stock:' + item.symbol + ':HKD' ||
    hkTemporaryCounter(item.symbol)
  )
    return
  const b = businesses.get(code)
  if (
    !b ||
    item.name !== b.name ||
    item.isin !== b.isin ||
    (item.alias !== undefined && item.alias !== b.alias)
  )
    return
  return { ...b }
}
