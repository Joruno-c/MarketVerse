import type { WorldItem } from './world'

// Original labels based on issuer disclosures. No runtime access to issuer URLs.
// Re-check both the exchange identity and the exact counter name to avoid code reuse.
type Classification = { name: string; sector: string; industry: string; href: string }
type Bulletin = {
  name: string
  published: string
  description: string
  href: string
  onlyOn?: string
}
const classifications = new Map<string, Classification>([
  // CNInfo 920316 (orgId gfbj0874885) and the BSE prospectus both identify
  // 鑫巨宏. The filing's former code 874885 never supplies a price or shares.
  [
    '920316',
    {
      name: '鑫巨宏',
      sector: '信息技术',
      industry: '光电子器件 · 精密光器件与光纤连接器',
      href: 'https://www.bse.cn/disclosure/2026/2026-12-09/1796802007333_441025.pdf#page=34',
    },
  ],
  [
    '601091',
    {
      name: '沈鼓集团',
      sector: '工业',
      industry: '通用机械 · 工业压缩机与泵',
      href: 'https://www.sse.com.cn/aboutus/mediacenter/ceremony/flashback/details/index.shtml?companyId=601091',
    },
  ],
  [
    '601123',
    {
      name: '马矿股份',
      sector: '原材料',
      industry: '金属矿业 · 铁矿采选',
      href: 'https://static.sse.com.cn/stock/disclosure/announcement/c/202605/002132_20260520_RAN1.pdf#page=77',
    },
  ],
  [
    '603448',
    {
      name: '天博智能',
      sector: '汽车',
      industry: '汽车零部件 · 汽车温控',
      href: 'https://static.sse.com.cn/stock/disclosure/announcement/c/202606/002160_20260605_KTCN.pdf#page=77',
    },
  ],
  [
    '688801',
    {
      name: '燧原科技',
      sector: '信息技术',
      industry: '半导体 · 人工智能芯片',
      href: 'https://www.sse.com.cn/aboutus/mediacenter/ceremony/flashback/details/index.shtml?companyId=688801',
    },
  ],
  [
    '688827',
    {
      name: '钶锐锶',
      sector: '工业',
      industry: '通用机械 · 数控机床',
      href: 'https://www.sse.com.cn/aboutus/mediacenter/ceremony/flashback/details/index.shtml?companyId=688827',
    },
  ],
  [
    '688835',
    {
      name: '高凯技术',
      sector: '工业',
      industry: '工业自动化 · 精密流体控制',
      href: 'https://static.sse.com.cn/stock/disclosure/announcement/c/202606/002156_20260624_XUTP.pdf#page=85',
    },
  ],
  [
    '688837',
    {
      name: '信诺维',
      sector: '医疗健康',
      industry: '生物制品 · 创新药',
      href: 'https://static.sse.com.cn/stock/disclosure/announcement/c/202606/002137_20260618_8178.pdf#page=35',
    },
  ],
  [
    '688845',
    {
      name: '傲拓科技',
      sector: '工业',
      industry: '工业自动化 · 可编程控制器',
      href: 'https://big5.sse.com.cn/site/cht/www.sse.com.cn/disclosure/listedinfo/announcement/c/new/2026-11-27/688845_20261127_QKWD.pdf#page=117',
    },
  ],
  [
    '001248',
    {
      name: '华润新能',
      sector: '新能源',
      industry: '新能源发电 · 风电与光伏',
      href: 'https://disc.static.szse.cn/download/disc/disk03/finalpage/2026-06-26/ded54f3e-b2a1-4356-b151-bd7d9be4cb78.PDF#page=136',
    },
  ],
  [
    '300295',
    {
      name: '*ST三六',
      sector: '通信服务',
      industry: '互联网服务 · 房地产网络营销',
      href: 'https://static.cninfo.com.cn/finalpage/2026-04-23/1225155737.PDF#page=15',
    },
  ],
  [
    '301660',
    {
      name: '粤芯半导',
      sector: '信息技术',
      industry: '半导体 · 晶圆代工',
      href: 'https://static.cninfo.com.cn/finalpage/2026-10-08/1225590835.PDF#page=36',
    },
  ],
  [
    '301661',
    {
      name: 'C猎奇',
      sector: '工业',
      industry: '专用设备 · 光模块制造装备',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-02/1225700534.PDF#page=97',
    },
  ],
  [
    '920097',
    {
      name: '泓毅股份',
      sector: '汽车',
      industry: '汽车零部件 · 冲焊与被动安全',
      href: 'https://dataclouds.cninfo.com.cn/sjother2/documents/2026/2026-12-07/593963f5db76e8e174883f3acf3d548a.pdf#page=14',
    },
  ],
])
const bulletins = new Map<string, Bulletin>([
  [
    '603213',
    {
      name: '镇洋发展',
      published: '2026-12-03',
      description:
        '公司公告称，因换股吸收合并，股票最后交易日为 12 月 3 日，自 12 月 4 日开市起连续停牌。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-03/1225702441.PDF#page=1',
    },
  ],
  [
    '688130',
    {
      name: '晶华微',
      published: '2026-12-12',
      onlyOn: '2026-12-14',
      description: '公司公告称，因拟实施退市风险警示，股票于 12 月 14 日停牌一天。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-12/1225722923.PDF#page=1',
    },
  ],
  [
    '002305',
    {
      name: '*ST南置',
      published: '2026-12-12',
      onlyOn: '2026-12-14',
      description:
        '公司公告称，因拟撤销退市风险警示并保留其他风险警示，股票于 12 月 14 日停牌一天。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-12/1225722908.PDF#page=1',
    },
  ],
  [
    '123267',
    {
      name: '珂玛转债',
      published: '2026-12-11',
      description: '公司公告称，12 月 11 日开市时，珂玛转债与公司股票因筹划交易一同停牌。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-11/1225719328.PDF#page=1',
    },
  ],
  [
    '000972',
    {
      name: '*ST中基',
      published: '2026-12-11',
      description: '公司公告称，12 月 11 日停牌一天，计划于 12 月 14 日开市起复牌。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-11/1225719705.PDF#page=1',
    },
  ],
  [
    '301611',
    {
      name: '珂玛科技',
      published: '2026-12-11',
      description: '公司公告称，因筹划交易，自 12 月 11 日开市起停牌。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-11/1225719328.PDF#page=1',
    },
  ],
  [
    '002717',
    {
      name: '*ST岭南',
      published: '2026-12-12',
      description: '公司根据深交所的终止上市决定，公告股票与岭南转债于 12 月 14 日摘牌。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-12/1225722896.PDF#page=2',
    },
  ],
  [
    '128044',
    {
      name: '岭南转债',
      published: '2026-12-12',
      description: '公司根据深交所的终止上市决定，公告股票与岭南转债于 12 月 14 日摘牌。',
      href: 'https://static.cninfo.com.cn/finalpage/2026-12-12/1225722896.PDF#page=2',
    },
  ],
  [
    '920097',
    {
      name: '泓毅股份',
      published: '2026-12-07',
      description:
        '发行公告列出 12 月 9 日为申购日。申购日不能当作上市日，发行价也不能当作市场报价。',
      href: 'https://dataclouds.cninfo.com.cn/sjother2/documents/2026/2026-12-07/86ca90e5d9a9c5705c4769c32b621630.pdf#page=18',
    },
  ],
])

function verified<T extends { name: string }>(item: WorldItem, entries: ReadonlyMap<string, T>) {
  if (item.market !== 'CN' || item.currency !== 'CNY') return
  const code = item.symbol.slice(0, 6)
  const row = entries.get(code)
  if (!row || item.name !== row.name) return
  const [exchange, suffix] = code.startsWith('6')
    ? ['SSE', 'SH']
    : code.startsWith('92')
      ? ['BSE', 'BJ']
      : ['SZSE', 'SZ']
  const kind = code === '128044' || code === '123267' ? 'security' : 'stock'
  if (
    item.kind !== kind ||
    item.category !== (kind === 'stock' ? '股票' : '可转债') ||
    item.exchange !== exchange ||
    item.symbol !== code + '.' + suffix ||
    item.id !== exchange + ':' + kind + ':' + item.symbol + ':CNY'
  )
    return
  return row
}
/** Used only as fallback for unclassified listings, never an exchange classification. */
export function issuerBusiness(item: WorldItem) {
  if (item.kind === 'stock') return verified(item, classifications)
}
/** Historical evidence next to an absent price. No inference of current status. */
export function datedBulletin(item: WorldItem, now: number) {
  if (item.quote || !Number.isFinite(now)) return
  const note = verified(item, bulletins)
  if (!note) return
  if (
    note.onlyOn &&
    Math.floor((now + 8 * 3600000) / 86400000) !== Date.parse(note.onlyOn) / 86400000
  )
    return
  const elapsed = now + 8 * 3600000 - Date.parse(note.published)
  if (elapsed >= 0 && elapsed < 30 * 86400000) return note
}
