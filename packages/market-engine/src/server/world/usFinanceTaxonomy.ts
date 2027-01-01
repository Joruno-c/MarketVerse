// Chinese labels for FinanceDatabase's independent classification. The source
// values are never used to match an issuer, establish identity or infer a price.
export const financeSectors = new Map([
  ['Energy', '能源'],
  ['Materials', '原材料'],
  ['Industrials', '工业'],
  ['Consumer Discretionary', '可选消费'],
  ['Consumer Staples', '必选消费'],
  ['Health Care', '医疗健康'],
  ['Financials', '金融'],
  ['Information Technology', '信息技术'],
  ['Communication Services', '通信服务'],
  ['Utilities', '公用事业'],
  ['Real Estate', '房地产'],
])
const names = new Map([
  ['Aerospace & Defense', '航空航天与国防'],
  ['Airlines', '航空公司'],
  ['Apparel & Luxury Goods', '服饰与奢侈品'],
  ['Auto Parts', '汽车零部件'],
  ['Automobiles', '汽车制造'],
  ['Banks', '银行'],
  ['Beverages', '饮料'],
  ['Biotechnology', '生物技术'],
  ['Building Materials', '建筑材料'],
  ['Building Products', '建筑制品'],
  ['Capital Markets', '资本市场'],
  ['Chemicals', '化学制品'],
  ['Commercial Services', '商业服务'],
  ['Computers & Hardware', '计算机与硬件'],
  ['Conglomerates', '综合集团'],
  ['Construction & Engineering', '建筑与工程'],
  ['Consumer Lending', '消费信贷'],
  ['Consumer Services', '消费者服务'],
  ['Diversified REITs', '多元化房地产信托'],
  ['Electric Utilities', '电力公用事业'],
  ['Electrical Equipment', '电气设备'],
  ['Electronic Components & Instruments', '电子元件与仪器'],
  ['Entertainment', '娱乐'],
  ['Fixed & Integrated Telecom', '固定及综合电信'],
  ['Food Products', '食品制造'],
  ['Freight & Logistics', '货运与物流'],
  ['Gas Utilities', '燃气公用事业'],
  ['General & Online Retail', '综合及网络零售'],
  ['Grocery & Drug Retail', '食品及药品零售'],
  ['Health Care Providers', '医疗服务'],
  ['Health Care REITs', '医疗房地产信托'],
  ['Health Care Technology', '医疗科技'],
  ['Hospitality & Leisure', '酒店与休闲'],
  ['Hotel REITs', '酒店房地产信托'],
  ['Household Durables', '耐用家居用品'],
  ['Household Products', '家用日用品'],
  ['IT Services', '信息技术服务'],
  ['Industrial Distribution & Rental', '工业分销与租赁'],
  ['Industrial REITs', '工业房地产信托'],
  ['Insurance', '保险'],
  ['Internet Media & Services', '互联网媒体与服务'],
  ['Leisure Products', '休闲用品'],
  ['Life Science Tools', '生命科学工具'],
  ['Machinery', '机械设备'],
  ['Media', '传媒'],
  ['Medical Devices & Supplies', '医疗器械与用品'],
  ['Mining & Metals', '采矿与金属'],
  ['Mortgage Finance', '抵押贷款'],
  ['Mortgage REITs', '抵押型房地产信托'],
  ['Multi-Utilities', '综合公用事业'],
  ['Networking & Communications Equipment', '网络与通信设备'],
  ['Office REITs', '办公房地产信托'],
  ['Oil, Gas & Fuels', '石油、天然气与燃料'],
  ['Oilfield Services & Equipment', '油田服务与设备'],
  ['Packaging', '包装'],
  ['Paper & Wood Products', '造纸与木制品'],
  ['Payments & Specialty Finance', '支付与专业金融'],
  ['Personal Care', '个人护理'],
  ['Pharmaceuticals', '制药'],
  ['Power Producers & Renewables', '发电与可再生能源'],
  ['Professional Services', '专业服务'],
  ['Rail & Road Transport', '铁路与公路运输'],
  ['Real Estate Development & Services', '房地产开发与服务'],
  ['Residential REITs', '住宅房地产信托'],
  ['Retail REITs', '零售房地产信托'],
  ['Semiconductors & Chip Equipment', '半导体与芯片设备'],
  ['Shipping', '航运'],
  ['Software', '软件'],
  ['Specialty REITs', '专业房地产信托'],
  ['Specialty Retail', '专业零售'],
  ['Tobacco', '烟草'],
  ['Transport Infrastructure', '交通基础设施'],
  ['Water Utilities', '水务'],
  ['Wholesale Distributors', '批发分销'],
  ['Wireless Telecom', '无线电信'],
])
const etfs = new Map([
  ...financeSectors,
  ['Alternatives', '另类投资'],
  ['Alternative', '另类投资'],
  ['Cash', '现金管理'],
  ['Money Market Instruments', '货币市场'],
  ['Commodities', '商品资源'],
  ['Commodities Broad Basket', '综合商品'],
  ['Trading', '交易策略'],
  ['Derivatives', '衍生品'],
  ['Factors', '因子策略'],
  ['Equities', '权益'],
  ['Allocation', '资产配置'],
  ['Blend', '混合风格'],
  ['Developed Markets', '发达市场'],
  ['Emerging Markets', '新兴市场'],
  ['Frontier Markets', '前沿市场'],
  ['Growth', '成长'],
  ['Large Cap', '大盘'],
  ['Micro Cap', '微盘'],
  ['Mid Cap', '中盘'],
  ['Small Cap', '小盘'],
  ['Value', '价值'],
  ['Fixed Income', '固定收益'],
  ['Bonds', '债券'],
  ['Commercial Real Estate', '商业房地产'],
  ['Corporate Bonds', '公司债'],
  ['Government Bonds', '政府债'],
  ['High Yield Bonds', '高收益债'],
  ['Inflation-Protected Securities', '通胀保值债券'],
  ['Investment Grade Bonds', '投资级债券'],
  ['Municipal Bonds', '市政债'],
  ['Treasury Bonds', '国债'],
  ['REITs', '房地产信托'],
])
export function financeIndustry(industry: string) {
  return names.get(industry)
}
export function financeTheme(group: string, type: string) {
  const major = etfs.get(group),
    leaf = etfs.get(type)
  if (!major) return leaf
  return leaf && leaf !== major ? major + ' · ' + leaf : major
}

// Only the two known equity headers carry a trustworthy delisting flag.
// The latest dataset appends CIK and LEI before that flag. Never infer the
// position by looking for a value such as "False" in an arbitrary column.
const extendedEquity =
  'symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,cik,lei,delisted'.split(
    ',',
  )
export function financeStatusColumn(header: readonly string[], fund: boolean) {
  const legacy = fund ? 10 : 21
  if (
    header.length === legacy + 1 &&
    header[legacy] === 'delisted' &&
    header.indexOf('delisted') === legacy &&
    !header.includes('cik') &&
    !header.includes('lei')
  )
    return legacy
  if (
    !fund &&
    header.length === extendedEquity.length &&
    extendedEquity.every((name, i) => header[i] === name)
  )
    return extendedEquity.length - 1
  return -1
}

/** Quoted summaries may contain line breaks and escaped quotes. Preserve
 * column boundaries, never let an unterminated field create spurious assets. */
export function* csvRows(text: string) {
  let field = '',
    quoted = false,
    ended = false,
    row: string[] = [],
    size = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    size++
    if (size > 100000 || row.length > 64) throw new Error('csv')
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (quoted) {
        quoted = false
        ended = true
      } else if (!field && !ended) quoted = true
      else throw new Error('csv')
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(field)
      ended = false
      field = ''
      if (c !== ',') {
        if (c === '\r' && text[i + 1] === '\n') i++
        if (row.length > 1 || row[0]) yield row
        row = []
        size = 0
      }
    } else {
      if (ended) throw new Error('csv')
      field += c
    }
  }
  if (quoted) throw new Error('csv')
  if (row.length || field) yield [...row, field]
}
