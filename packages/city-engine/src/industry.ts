import { matchesCoin, matchesListing } from './markIdentity'

// The lightweight renderer and WebGL share this table. Industry descriptions
// are display metadata, never an input to valuations or the ledger.
const debtTypes = ['可转债', '政府及政策性债', '公司及企业债', '资产支持证券'] as const
export function isDebtDesign(value: string): value is (typeof debtTypes)[number] {
  return debtTypes.some((type) => type === value)
}
const specialties = [
  '航空枢纽',
  '医药研发',
  '生物科技',
  '医疗器械',
  '证券交易',
  '软件园区',
  '风电',
  '采矿',
  '钢铁',
  '化工',
  '航运',
  '农业',
  '餐饮',
  '酒店',
  '服饰',
  '教育',
  '文娱',
  '光学',
  '综合办公',
  '其他加密资产',
  '租赁住宅',
  '商业街区',
  '高速公路',
  '制剂生产',
  '电气设备',
  '地产开发',
  '商业银行',
  '半导体',
  '电子仪器',
  '生物制品',
  ...debtTypes,
  '建筑工程',
  '通用机械',
  '商务服务',
  '连锁零售',
  '医药流通',
  '信贷服务',
  '汽车零部件',
  '通信设备',
  '食品加工',
  '电力供应',
  '地产信托',
  '油气田',
  '环境服务',
] as const
export type Specialty = (typeof specialties)[number]
export const buildingTypes = [
  '圆环研发楼',
  '云计算中心',
  '双塔传媒',
  '影像中心',
  '物流枢纽',
  '酿造',
  '灌装',
  '工程机械',
  '电池',
  '结算中心',
  '轨道交通',
  '水电',
  '信息技术',
  '通信服务',
  '互联网',
  '指数基金',
  '金融',
  '保险',
  '医疗健康',
  '能源',
  '工业',
  '公用事业',
  '原材料',
  '房地产',
  '新能源',
  '汽车',
  '必选消费',
  '可选消费',
  '消费',
  '主流资产',
  '以太',
  '索拉纳',
  '智能合约',
  '去中心化金融',
  '支付网络',
  '扩容网络',
  '跨链网络',
  '链上数据',
  '域名解析塔',
  '分布式存储',
  '智能计算',
  '社区代币',
  '游戏世界',
  '现金',
  '稳定币',
  ...specialties,
] as const
export type BuildingDesign = (typeof buildingTypes)[number]
export interface BuildingIdentity {
  id?: string
  market?: string
  kind?: string
  symbol?: string
  sector?: string
  industry?: string
}

const exact = new Map<string, BuildingDesign>(buildingTypes.map((name) => [name, name]))
// A listing-specific landmark is never selected by free-form industry text.
exact.delete('域名解析塔')
// On US read-only lots the category is passed in place of a missing
// industry. These are shared silhouettes, not changes to instrument type.
const usSecurities = new Map<string, BuildingDesign>([
  ['债务证券', '公司及企业债'],
  ['交易所交易票据', '公司及企业债'],
  ['优先股及存托份额', '结算中心'],
  ['认股权证', '证券交易'],
  ['认购权', '证券交易'],
  ['组合单位', '指数基金'],
  ['合伙份额', '指数基金'],
  ['基金或信托证券', '指数基金'],
  ['其他挂牌证券', '综合办公'],
])
// The provider labels name-derived themes explicitly. Treat its last word
// as a complete theme, never a suggestion to parse issuer names or tickers.
const themes = new Map<string, BuildingDesign>([
  ['租赁住宅', '租赁住宅'],
  ['商业街区', '商业街区'],
  ['高速公路', '高速公路'],
  ['仓储物流', '物流枢纽'],
  ['产业园区', '软件园区'],
  ['清洁能源', '新能源'],
  ['水务水利', '公用事业'],
  ['能源供应', '能源'],
  ['数据中心', '云计算中心'],
])
const propertyTypes = new Map<string, BuildingDesign>([
  ['租赁住宅', '租赁住宅'],
  ['租赁住房', '租赁住宅'],
  ['保障性租赁住房', '租赁住宅'],
  ['住宅租赁', '租赁住宅'],
  ['长租公寓', '租赁住宅'],
  ['住宅房地产信托', '租赁住宅'],
  ['商业街区', '商业街区'],
  ['购物中心', '商业街区'],
  ['购物中心运营', '商业街区'],
  ['零售房地产信托', '商业街区'],
  ['高速公路', '高速公路'],
  ['高速公路运营', '高速公路'],
  ['收费公路', '高速公路'],
])
const cryptoDesigns = new Map<string, BuildingDesign>([
  ['金融服务', '结算中心'],
  ['链上资产', '链上数据'],
  ['链上基础设施', '云计算中心'],
  ['商业服务', '软件园区'],
  ['社区媒体', '双塔传媒'],
  ['交易平台', '证券交易'],
  ['社区治理', '圆环研发楼'],
  ['封装与桥接', '跨链网络'],
  ['数字收藏', '影像中心'],
  ['教育公益', '教育'],
  ['能源环保', '新能源'],
  ['合成美元', '链上数据'],
])

// Match whole source descriptions before broad stems such as “材料”,
// “银行”, “surgical” and “retail”. Only the comparison copy is folded.
// Retail-Eating  Places, for example, has a double space in the US feed.
const activities = new Map<string, BuildingDesign>()
function register(design: BuildingDesign, ...names: string[]) {
  for (const name of names) activities.set(name, design)
}
register(
  '商业银行',
  '银行',
  '区域性银行',
  '综合性银行',
  '其他商业银行',
  'banks - regional',
  'banks - diversified',
  'commercial banks',
  'state commercial banks',
  'national commercial banks',
  'commercial banks, nec',
  'savings institution, federally chartered',
  'savings institutions, not federally chartered',
)
register(
  '电子仪器',
  '电子设备与仪器',
  '电子元件与仪器',
  '电子元件',
  '电子元器件',
  'electronic components',
  'electronic components, nec',
  'electronic components & accessories',
)
register(
  '半导体',
  '芯片',
  '集成电路',
  '半导体 · 分立器件',
  '半导体设备与材料',
  '半导体与芯片设备',
  'semiconductors',
  'semiconductors & related devices',
  'semiconductor equipment & materials',
)
register('生物制品', 'biological products, (no diagnostic substances)')
register(
  '建筑工程',
  '建筑与工程',
  '建筑施工',
  '其他专业工程',
  '装饰工程',
  '园林工程',
  'construction - special trade contractors',
  'operative builders',
  'heavy construction other than bldg const - contractors',
  'services-engineering services',
  'water, sewer, pipeline, comm & power line construction',
  'general bldg contractors - residential bldgs',
  'engineering & construction',
  'general bldg contractors - nonresidential bldgs',
)
register(
  '商务服务',
  'services-business services, nec',
  '各种商业与专业服务',
  '专业服务',
  'services-management consulting services',
  '商业服务',
  'services-help supply services',
  'services-miscellaneous business services',
  'services-employment agencies',
  'services-management services',
)
register(
  '通用机械',
  '其他通用机械',
  '通用机械 · 基础件',
  '制冷设备',
  '通用机械 · 锅炉',
  '工业压缩机与泵',
  '机床',
  '数控机床',
)
register(
  '信贷服务',
  '消费信贷',
  'personal credit institutions',
  'credit services',
  'mortgage bankers & loan correspondents',
  'short-term business credit institutions',
  '抵押贷款',
  '消费金融',
)
register(
  '连锁零售',
  '百货商店',
  '专业零售',
  'retail-retail stores, nec',
  'retail-miscellaneous retail',
  'retail-variety stores',
  'retail-department stores',
)
register(
  '医药流通',
  '药品流通',
  '食品及药品零售',
  "wholesale-drugs, proprietaries & druggists' sundries",
  'retail-drug stores and proprietary stores',
)
register(
  '工程机械',
  '采矿采石冶金机械',
  '纺织机械',
  'construction, mining & materials handling machinery & equip',
)
register('航运', 'deep sea foreign transportation of freight', 'ship & boat building & repairing')
register('原材料', 'metal shipping barrels, drums, kegs & pails')
register('服饰', 'footwear, (no rubber)', 'rubber & plastics footwear')
register('可选消费', "games, toys & children's vehicles (no dolls & bicycles)")
register('双塔传媒', 'newspapers: publishing or publishing & printing')
register('必选消费', 'fats & oils')
register('灌装', 'bottled & canned soft drinks & carbonated waters')
register(
  '影像中心',
  'services-motion picture & video tape production',
  'services-motion picture theaters',
  'services-allied to motion picture production',
  'services-video tape rental',
)
register('电子仪器', 'printed circuit boards')
register('采矿', 'miscellaneous metal ores')
register('医疗健康', 'services-general medical & surgical hospitals, nec')
register(
  '医疗器械',
  'electromedical & electrotherapeutic apparatus',
  'in vitro & in vivo diagnostic substances',
)
register('餐饮', 'retail-eating places', 'retail-eating & drinking places')
register(
  '文娱',
  'services-miscellaneous amusement & recreation',
  'services-amusement & recreation services',
)
register('可选消费', 'household appliances')
register('航空枢纽', 'air transportation, scheduled', 'air transportation, nonscheduled')
register('物流枢纽', 'transportation services')
register('航运', 'water transportation')
register('软件园区', '信息科技咨询与其他服务', 'services-computer integrated systems design')
register('互联网', '互联网软件与服务', '互联网媒体与服务')
// A manufacturer and a distributor can share almost the entire description.
// Keep the activity exact, including the qualifying parent for tyre makers.
register(
  '汽车零部件',
  '汽车零配件',
  '汽车配件',
  '汽车零配件与设备 · 轮胎',
  '汽车温控',
  '汽车零部件 · 冲焊与被动安全',
  'auto parts',
  'auto parts: o.e.m.',
  'motor vehicle parts & accessories',
  'tires & inner tubes',
)
register(
  '通信设备',
  '网络与通信设备',
  '通信设备制造',
  'communication equipment',
  'telecommunications equipment',
  'computer communications equipment',
  'communications equipment, nec',
  'radio & tv broadcasting & communications equipment',
  'telephone & telegraph apparatus',
)
register(
  '食品加工',
  '食品制造',
  '包装食品与肉类',
  '调味品与食品添加剂',
  'packaged foods',
  'food and kindred products',
  'grain mill products',
  'canned, frozen & preservd fruit, veg & food specialties',
  'canned, fruits, veg, preserves, jams & jellies',
  'miscellaneous food preparations & kindred products',
  'meat packing plants',
  'sausages & other prepared meat products',
  'poultry slaughtering and processing',
)
register(
  '电力供应',
  '电力公用事业',
  'electric services',
  'electric & other services combined',
  'utilities - regulated electric',
)
register(
  '地产信托',
  '房地产投资信托',
  '多元化房地产信托',
  '抵押型房地产信托',
  'real estate investment trusts',
  'reit - diversified',
  'reit - mortgage',
)
register(
  '油气田',
  '石油天然气的勘探与生产',
  '油气勘探与生产',
  '油田服务与设备',
  '油气设备与服务',
  'crude petroleum & natural gas',
  'oil & gas e&p',
  'oil & gas equipment & services',
  'oil & gas field machinery & equipment',
  'oil & gas field services, nec',
  'oil & gas field exploration services',
  'drilling oil & gas wells',
)
register(
  '环境服务',
  '环境与设施服务',
  '环境治理',
  'waste management',
  'hazardous waste management',
  'refuse systems',
  'sanitary services',
)

// Specific industries precede their parent sectors. Keep English phrases and
// Chinese stems together so different markets can share a visual vocabulary.
const rules: ReadonlyArray<readonly [RegExp, BuildingDesign]> = [
  [/^(?:化学制剂|pharmaceutical preparations(?:\s*·\s*sic 2834)?)$/, '制剂生产'],
  [
    /^(?:电气部件与设备|重型电气设备|electrical equipment & parts|electrical industrial apparatus(?:\s*·\s*sic 3620)?|miscellaneous electrical machinery, equipment & supplies(?:\s*·\s*sic 3690)?)$/,
    '电气设备',
  ],
  [/^(?:房地产开发与服务|(?:商业|工业|住宅)地产开发和管理|real estate - development)$/, '地产开发'],
  [/专用设备|机械设备|加工机械|重型电气|环保设备|机床|发动机与涡轮机/, '工程机械'],
  [/环境与设施服务/, '公用事业'],
  [/包装食品|个人护理|个人用品|家常用品|grocery & drug retail/, '必选消费'],
  [/耐用家居|家庭装饰|household durables/, '可选消费'],
  [/化学制剂|原料药/, '医药研发'],
  [/纸制品|纸类与林业|合成金属/, '原材料'],
  [/电脑硬件|电脑与外围|电脑存储|电子元器件/, '信息技术'],
  [/信息技术服务/, '软件园区'],
  [/可替代能源/, '新能源'],
  [/农业与林业机械|纺织服装设备|建筑工程与运输机械/, '工程机械'],
  [/航空运输/, '航空枢纽'],
  [/水上运输/, '航运'],
  [/transport infrastructure/, '物流枢纽'],
  [/life science tools|生命科学工具/, '生物科技'],
  [/^media$/, '双塔传媒'],
  [/hospitality/, '酒店'],
  [/生物医药|生物制品|生物科技|生物技术|基因|疫苗|biotech|genomics|cell therap/, '生物科技'],
  [
    /医疗器械|医疗设备|医疗耗材|医用设备|诊断|medical (?:equipment|devices|instruments|specialities|specialties|electronics)|diagnostics|surgical/,
    '医疗器械',
  ],
  [/制药|制藥|药品|药业|医药|中药|药物|製藥|pharma|drug manufactur|medicinal/, '医药研发'],
  [/医疗|医院|护理|保健|health ?care|\bhospitals?\b|medical|dentist|nursing/, '医疗健康'],
  [/保险|保險|insuranc|insurer/, '保险'],
  [/结算|支付|银行卡|汇款|payment|transaction processing|credit card/, '结算中心'],
  [
    /证券|期货|券商|投行|交易所|资本市场|资产管理|投资银行|财富管理|capital markets|broker|investment (?:bank|manager|service)|asset management|securities|financial exchange/,
    '证券交易',
  ],
  [/房地产|房地產|地产|物业|不动产|real estate|\breits?\b/, '房地产'],
  [
    /银行|銀行|金融|信托|信贷|租赁|bank|financ|lending|mortgage|credit services|savings institutions|investment trust/,
    '金融',
  ],
  [/电池|储能|蓄电|锂电|batter(?:y|ies)|energy storage/, '电池'],
  [/风电|风能|wind (?:power|energy)|windmill/, '风电'],
  [/水电|水力发电|hydroelectric|hydropower/, '水电'],
  [/光伏|太阳能|新能源|绿色能源|可再生|solar|renewable|clean energy/, '新能源'],
  [
    /水务|环保|环境治理|水供|电力|电网|公用事业|供热|燃气|垃圾处理|water utilit|electric utilit|utilit(?:ies|y)|power generation|waste management|environmental service/,
    '公用事业',
  ],
  [
    /石油|油气|天然气|煤炭|油田|能源|炼化|油服|\boil|gas (?:distribution|transmission|production|exploration)|petroleum|coal|drilling|energy/,
    '能源',
  ],
  [/钢铁|特钢|钢材|普钢|冶钢|冶炼|steel|iron ore|metal fabrication/, '钢铁'],
  [
    /矿|有色|铝|铜|黄金|工业金属|小金属|能源金属|贵金属|mining|minerals|precious metal|non ?ferrous|aluminum|copper|silver|gold|uranium/,
    '采矿',
  ],
  [
    /化工|化学|化肥|农药|农化|橡胶|塑料|化纤|化學|chemical|synthetic|plastic|rubber|fertilizer|pesticide/,
    '化工',
  ],
  [
    /建材|材料|水泥|玻璃|造纸|纸业|木材|包装|cement|paper|lumber|wood product|forest product|building product|packaging|container|building material/,
    '原材料',
  ],
  [/铁路|轨道|轨交|列车|高铁|\brail|locomotive/, '轨道交通'],
  [
    /物流|快递|仓储|公路|货运|运输|logistics|freight|trucking|courier|delivery services|warehouse/,
    '物流枢纽',
  ],
  [/航空|机场|航天|空运|airline|aerospace|airport|aircraft/, '航空枢纽'],
  [/海运|航运|港口|水运|船舶|造船|marine|maritime|shipping|shipbuild/, '航运'],
  [
    /汽车|车用|摩托车|乘用车|商用车|汽車|\bauto(?:mobile|motive|s|\b)|motor (?:vehicle|cycle)|vehicle/,
    '汽车',
  ],
  [
    /工程机械|重型机械|重工|construction machinery|farm machinery|heavy equipment|industrial machinery/,
    '工程机械',
  ],
  [/光学|光電|光电子|光电|镜头|面板|显示器|激光|optics?|optical|laser|display tech/, '光学'],
  [
    /芯片|半导体|集成电路|电子元件|电子制造|计算机设备|semiconductor|electronic (?:components|parts)|computer hardware/,
    '信息技术',
  ],
  [
    /云计算|数据中心|算力|数据处理|云服务|cloud|data (?:centers?|process)|computer processing/,
    '云计算中心',
  ],
  [/消费电子|智能手机|智能硬件|consumer electronic|smartphone/, '圆环研发楼'],
  [
    /网络游戏|游戏|体育|文娱|休闲|博彩|游乐|gaming|video games|gambling|casino|leisure|sports/,
    '文娱',
  ],
  [
    /软件|信息服务|人工智能|信息安全|网络安全|it服务|software|computer programm|\bit services|cybersecurity|artificial intelligence/,
    '软件园区',
  ],
  [
    /影视|电影|电视|出版|广播|音像|动漫|娱乐|媒体|advertising|entertainment|broadcast|television|publishing|movies|motion pictures/,
    '影像中心',
  ],
  [/社交|广告|传媒|双塔传媒|interactive media|social media|digital media/, '双塔传媒'],
  [/互联网|网络服务|电商|电子商务|网络零售|internet|e-?commerce|online retail/, '互联网'],
  [/电信|电讯|通信|通讯|移动网络|telecom|communications?|wireless|cable/, '通信服务'],
  [/信息技术|计算机|电子|科技|electronics?|computer|technology/, '信息技术'],
  [/餐饮|餐厅|餐馆|快餐|咖啡|restaurants?|catering|food service/, '餐饮'],
  [/酒店|旅游|宾馆|旅馆|景区|旅行|lodging|hotels?|hospitality|resorts?|travel|tourism/, '酒店'],
  [/教育|培训|学校|education|training|schools?/, '教育'],
  [
    /纺织|鞋|服装|服饰|奢侈品|珠宝|饰品|皮革|apparel|shoes?|footwear|textiles?|clothing|fashion|luxury|jewelry/,
    '服饰',
  ],
  [/酿酒|酒类|啤酒|白酒|葡萄酒|酒业|酒精|brewers?|breweries|distiller|spirits|wine/, '酿造'],
  [/饮料|乳品|乳制品|软饮|乳业|食物饮品|beverages?|dairy/, '灌装'],
  [
    /农业|林业|牧业|渔业|种植|养殖|农产品|饲料|畜牧|农林牧渔|agricult|farming|fishing|aquaculture|livestock/,
    '农业',
  ],
  [
    /食品|超市|烟草|日用|家居用品|日化|必需消费|必选消费|消费必需|食品饮料|食品加工|个人护理|消费者主要零售|food|grocery|tobacco|personal care|household products|consumer staples/,
    '必选消费',
  ],
  [
    /零售|百货|家电|小家电|家庭电器|家具|家用电器|可选消费|非必需消费|商贸|retail|stores|furnitur|consumer discretionary/,
    '可选消费',
  ],
  [
    /工业|工用支援|支援服务|基础建设|电机|机械|设备|制造|工程|建筑|industrial|equipment|manufactur|machinery|engineering|construction/,
    '工业',
  ],
]

function family(term: string): BuildingDesign | undefined {
  const trimmed = term.trim()
  if (trimmed === '其他证券') return undefined
  const match = exact.get(trimmed)
  if (match) return match
  const text = trimmed.toLowerCase().replace(/\s+/g, ' ')
  const activity = activities.get(text.replace(/\s*·\s*sic \d{4}$/, ''))
  if (activity) return activity
  return rules.find(([pattern]) => pattern.test(text))?.[1]
}

// The bundled demo has broad sectors only. Use these groups only for
// known, fully qualified demo listings whose sector still agrees. A detail
// provided by the source always takes priority over a demo fallback.
const demoGroups = new Map<string, [string, BuildingDesign]>()
function demoGroup(sector: string, design: BuildingDesign, ...symbols: string[]) {
  for (const symbol of symbols) demoGroups.set(symbol, [sector, design])
}
demoGroup(
  '金融',
  '商业银行',
  'BAC',
  'JPM',
  '0005.HK',
  '0939.HK',
  '1398.HK',
  '601398.SH',
  '600036.SH',
  '601288.SH',
)
demoGroup('信息技术', '半导体', 'NVDA', 'AVGO', '0981.HK', '688981.SH', '603501.SH', '688256.SH')
demoGroup('信息技术', '电子仪器', '002475.SZ', '2382.HK')
demoGroup('可选消费', '餐饮', 'MCD')
demoGroup('通信服务', '通信设备', '000063.SZ')
demoGroup('必选消费', '食品加工', '603288.SH')
demoGroup('能源', '油气田', '0883.HK', 'SLB')
demoGroup('公用事业', '电力供应', '0002.HK', '0006.HK', '601985.SH', 'AEP', 'DUK', 'NEE', 'SO')
demoGroup('房地产', '地产信托', 'SPG')

// Retain the original landmark variations in the offline catalog. A token
// sharing a ticker with a US stock must never inherit the stock's building.
function landmark(t: BuildingIdentity): BuildingDesign | undefined {
  if (t.id?.includes(':')) {
    if (!matchesListing(t.symbol ?? '', t.kind, t.id, t.market)) return
    if (t.kind === 'stock' && t.market && t.symbol && !t.industry?.trim()) {
      const demo = demoGroups.get(t.symbol)
      if (demo && t.sector === demo[0]) return demo[1]
    }
  }
  switch (t.symbol) {
    case 'TSLA':
      return '汽车'
    case 'AAPL':
    case '1810.HK':
      return '圆环研发楼'
    case 'MSFT':
    case 'EQIX':
      return '云计算中心'
    case 'GOOGL':
    case '0700.HK':
      return '双塔传媒'
    case 'NFLX':
    case 'DIS':
    case '1024.HK':
      return '影像中心'
    case 'AMZN':
    case 'UPS':
    case 'PLD':
    case '9618.HK':
      return '物流枢纽'
    case '600519.SH':
    case '000858.SZ':
      return '酿造'
    case 'CAT':
    case '600031.SH':
      return '工程机械'
    case 'KO':
    case '600887.SH':
      return '灌装'
    case '300750.SZ':
    case '002594.SZ':
      return '电池'
    case 'V':
    case '0388.HK':
      return '结算中心'
    case '601318.SH':
      return '保险'
    case '0066.HK':
    case '601766.SH':
      return '轨道交通'
    case '600900.SH':
    case '600886.SH':
      return '水电'
    case '1876.HK':
      return '灌装'
    case '601919.SH':
      return '航运'
    case 'AMT':
      return '通信服务'
  }
}

export function buildingDesign(t: BuildingIdentity): BuildingDesign {
  if (t.kind === 'cash') return '现金'
  if (t.kind === 'etf') return '指数基金'
  if (t.kind === 'crypto') {
    if (
      t.market === 'CRYPTO' &&
      t.sector === '链上数据' &&
      t.industry === '域名服务' &&
      (t.symbol === 'ENS' || t.symbol === 'FIDA') &&
      t.id === 'KRAKEN:crypto:' + t.symbol + ':USD'
    )
      return '域名解析塔'
    switch (matchesCoin(t.symbol ?? '', t.id) ? t.symbol : undefined) {
      case 'BTC':
        return '主流资产'
      case 'ETH':
        return '以太'
      case 'SOL':
        return '索拉纳'
      case 'XRP':
        return '支付网络'
    }
    return cryptoDesigns.get(t.sector ?? '') ?? exact.get(t.sector ?? '') ?? '其他加密资产'
  }
  const term = t.industry?.trim()
  if (t.market === 'CN') {
    // An exchange product class takes precedence over the detail. Words
    // such as 证券公司 or 不动产 in the latter are not issuer industries.
    if (t.sector && isDebtDesign(t.sector)) return t.sector
    if (!term && t.sector === 'B 股') return '综合办公'
    const label = term || t.sector
    if (
      label &&
      /^(?:地方政府债券?|地方债|政策性?银行债券?|政策性金融债|附息式国债|贴现式国债|政府支持债券)$/.test(
        label,
      )
    )
      return '政府及政策性债'
    if (label && /^(?:企业|信贷|不动产)资产支持证券$/.test(label)) return '资产支持证券'
  }
  if (term && t.market === 'US' && t.sector === '其他证券') {
    const category = usSecurities.get(term)
    if (category) return category
  }
  const theme = term?.match(/^名称主题\s*·\s*(.*)$/)?.[1]
  if (theme !== undefined) return themes.get(theme) || (t.sector && family(t.sector)) || '综合办公'
  // A CNI label may carry a fourth-level activity after the separator.
  // Do not let a combined parent (hotels, restaurants and leisure) swallow
  // the leaf. SEC records put the SIC code last; keep their description.
  const detail = term?.split('·').at(-1)?.trim()
  const property = detail && propertyTypes.get(detail)
  if (property) return property
  const industry =
    (detail && detail !== term && !/^SIC\b/i.test(detail) && family(detail)) ||
    (term && family(term))
  return landmark(t) || industry || (t.sector && family(t.sector)) || '综合办公'
}
