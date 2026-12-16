import * as T from 'three'
import { it, expect } from 'vitest'
import { buildingDesign, buildingTypes } from './industry'
import { building, colorFor, curveFlag, storefront, surfaces, tintFor } from './architecture'
import { createTowers } from './buildings'
import { modelKey, TowerMotion } from './towerMotion'
import { peakLines } from './silhouette'
import { pitch, type Tower } from './layout'

const sample: Tower = {
  id: 'US/EXAMPLE',
  symbol: 'EXAMPLE',
  kind: 'stock',
  sector: '未分类',
  market: 'US',
  x: 0,
  z: 0,
  width: 2.76,
  height: 8,
  seed: 0,
  change: NaN,
  activity: NaN,
}

it('优先识别跨市场细分行业，类别和行业缺失时逐级回退', () => {
  for (const [industry, design] of [
    ['Medical Instruments & Supplies', '医疗器械'],
    ['Biotechnology: Pharmaceutical Preparations', '生物科技'],
    ['Pharmaceutical Preparations · SIC 2834', '制剂生产'],
    ['化学制剂', '制剂生产'],
    ['电气部件与设备', '电气设备'],
    ['重型电气设备', '电气设备'],
    ['Electrical Industrial Apparatus · SIC 3620', '电气设备'],
    ['Miscellaneous Electrical Machinery, Equipment & Supplies · SIC 3690', '电气设备'],
    ['房地产开发与服务', '地产开发'],
    ['住宅地产开发和管理', '地产开发'],
    ['房地产 · 工业地产开发和管理', '地产开发'],
    ['Real Estate - Development', '地产开发'],
    ['Real Estate Operators (No Developers) & Lessors · SIC 6510', '房地产'],
    ['Drug Manufacturers - General', '医药研发'],
    ['Air Freight/Delivery Services', '物流枢纽'],
    ['Commercial Banks', '商业银行'],
    ['Real Estate Investment Trusts', '地产信托'],
    ['Auto Parts: O.E.M.', '汽车零部件'],
    ['Hospitality', '酒店'],
    ['Entertainment', '影像中心'],
    ['Computer Software: Prepackaged Software', '软件园区'],
    ['Telecommunications Equipment', '通信设备'],
    ['Semiconductors', '半导体'],
    ['Construction Machinery', '工程机械'],
    ['Railroads', '轨道交通'],
    ['Industrial Automation', '工业'],
    ['轨交设备Ⅱ', '轨道交通'],
    ['航空机场', '航空枢纽'],
    ['航运港口', '航运'],
    ['风电设备', '风电'],
    ['工业金属', '采矿'],
    ['IT服务Ⅱ', '软件园区'],
    ['光学光电子', '光学'],
    ['家庭电器及用品', '可选消费'],
    ['证券Ⅱ', '证券交易'],
    ['农产品加工', '农业'],
    ['普钢', '钢铁'],
    ['白酒Ⅱ', '酿造'],
    ['纺织及服饰', '服饰'],
    ['药品及生物科技', '生物科技'],
    ['旅游及消闲设施', '酒店'],
    ['电讯', '通信服务'],
    ['水上运输', '航运'],
    ['航空运输', '航空枢纽'],
    ['专用设备 · 建筑工程与运输机械', '工程机械'],
    ['食品 · 包装食品与肉类', '食品加工'],
    ['化学原料药', '医药研发'],
    ['酒店餐饮与休闲 · 餐饮', '餐饮'],
    ['酒店餐饮与休闲 · 酒店', '酒店'],
    ['酒店餐饮与休闲 · 休闲设施', '文娱'],
    ['信息技术服务 · 数据处理与外包服务', '云计算中心'],
    ['饮料 · 白酒', '酿造'],
    ['饮料 · 软饮料', '灌装'],
    ['Hospitality & Leisure', '酒店'],
    ['Media', '双塔传媒'],
    ['Life Science Tools', '生物科技'],
    ['Prepackaged Software · SIC 7372', '软件园区'],
  ])
    expect(buildingDesign({ ...sample, sector: '消费', industry }), industry).toBe(design)
  expect(buildingDesign({ ...sample, industry: 'Other', sector: '能源' })).toBe('能源')
  expect(buildingDesign({ ...sample, industry: '-', sector: '其他证券' })).toBe('综合办公')
  expect(buildingDesign({ ...sample, industry: '软件开发', kind: 'etf' })).toBe('指数基金')
  expect(buildingDesign({ ...sample, kind: 'cash' })).toBe('现金')
  expect(buildingDesign({ ...sample, kind: 'crypto', symbol: 'V', sector: '社区代币' })).toBe(
    '社区代币',
  )
  expect(buildingDesign({ ...sample, kind: 'crypto' })).toBe('其他加密资产')
  const eth = { ...sample, kind: 'crypto', symbol: 'ETH', market: 'CRYPTO', sector: '社区代币' }
  expect(buildingDesign({ ...eth, id: 'COINLORE:crypto:C80:USD' })).toBe('以太')
  expect(buildingDesign({ ...eth, id: 'COINLORE:crypto:C980:USD' })).toBe('社区代币')
})

it('跨市场按完整活动匹配，保留机构身份、上级行业及真实标签', () => {
  for (const [industry, expected] of [
    ['银行 · 区域性银行', '商业银行'],
    ['银行 · 其他商业银行', '商业银行'],
    ['Banks - Diversified', '商业银行'],
    ['State Commercial Banks · SIC 6022', '商业银行'],
    ['Savings Institutions, Not Federally Chartered · SIC 6036', '商业银行'],
    ['Mortgage Bankers & Loan Correspondents · SIC 6162', '信贷服务'],
    ['半导体 · 分立器件', '半导体'],
    ['半导体 · 集成电路', '半导体'],
    ['半导体设备与材料', '半导体'],
    ['Semiconductors & Related Devices · SIC 3674', '半导体'],
    ['电子设备及服务 · 电子设备与仪器', '电子仪器'],
    ['Electronic Components, NEC · SIC 3679', '电子仪器'],
    ['Wholesale-Electronic Parts & Equipment, NEC · SIC 5065', '信息技术'],
    ['生物科技 · 生物制品', '生物制品'],
    ['Biological Products, (No Diagnostic Substances) · SIC 2836', '生物制品'],
    ['In Vitro & In Vivo Diagnostic Substances · SIC 2835', '医疗器械'],
    ['Services-General Medical & Surgical Hospitals, NEC · SIC 8062', '医疗健康'],
    ['互联网软件与服务', '互联网'],
    ['互联网媒体与服务', '互联网'],
    ['信息技术服务 · 信息科技咨询与其他服务', '软件园区'],
    ['Retail-Eating  Places · SIC 5812', '餐饮'],
    ['Retail-Eating & Drinking Places · SIC 5810', '餐饮'],
    ['Services-Miscellaneous Amusement & Recreation · SIC 7990', '文娱'],
    ['Household Appliances · SIC 3630', '可选消费'],
    ['Air Transportation, Scheduled · SIC 4512', '航空枢纽'],
    ['Transportation Services · SIC 4700', '物流枢纽'],
    ['Water Transportation · SIC 4400', '航运'],
    ['Deep Sea Foreign Transportation of  Freight · SIC 4412', '航运'],
    ['Ship & Boat Building & Repairing · SIC 3730', '航运'],
    ['Metal Shipping Barrels, Drums, Kegs & Pails · SIC 3412', '原材料'],
    ['专用设备 · 采矿采石冶金机械', '工程机械'],
    ['建筑与工程 · 装饰工程', '建筑工程'],
    ['工业 · 通用机械 · 其他通用机械', '通用机械'],
    ['专业服务', '商务服务'],
    ['Retail-Variety Stores · SIC 5331', '连锁零售'],
    ["Wholesale-Drugs, Proprietaries & Druggists' Sundries · SIC 5122", '医药流通'],
    ['食品及药品零售', '医药流通'],
    ['Credit Services', '信贷服务'],
  ]) {
    const t = Object.freeze({ ...sample, industry })
    expect(buildingDesign(t), industry).toBe(expected)
    expect(t.industry).toBe(industry)
  }
  expect(buildingDesign({ ...sample, industry: 'Blank Checks · SIC 6770', sector: '金融' })).toBe(
    '金融',
  )
  expect(buildingDesign({ ...sample, industry: '半导体设备与材料经销商' })).not.toBe('半导体')
  expect(buildingDesign({ ...sample, sector: '金融', industry: '证券 · 投资银行' })).not.toBe(
    '商业银行',
  )
  expect(buildingDesign({ ...sample, sector: '金融', industry: '银行', kind: 'etf' })).toBe(
    '指数基金',
  )
  expect(
    buildingDesign({
      ...sample,
      symbol: '0700.HK',
      id: '0700.HK',
      market: 'HK',
      industry: '互联网软件与服务',
    }),
  ).toBe('双塔传媒')
})

const facilities = [
  '汽车零部件',
  '通信设备',
  '食品加工',
  '电力供应',
  '地产信托',
  '油气田',
  '环境服务',
]
it('按中英文完整业务区分设备、运营、生产、零售及相邻行业', () => {
  for (const [industry, expected] of [
    ['汽车零配件与设备 · 汽车零配件', '汽车零部件'],
    ['汽车零配件与设备 · 轮胎', '汽车零部件'],
    ['汽车零部件 · 汽车温控', '汽车零部件'],
    ['Motor Vehicle Parts & Accessories · SIC 3714', '汽车零部件'],
    ['Motor Vehicles & Passenger Car Bodies · SIC 3711', '汽车'],
    ['Wholesale-Motor Vehicles & Motor Vehicle Parts & Supplies · SIC 5010', '汽车'],
    ['网络与通信设备', '通信设备'],
    ['Radio & TV Broadcasting & Communications Equipment · SIC 3663', '通信设备'],
    ['Telephone Communications (No Radiotelephone) · SIC 4813', '通信服务'],
    ['食品 · 调味品与食品添加剂', '食品加工'],
    ['食品 · 乳制品', '灌装'],
    ['Food and Kindred Products · SIC 2000', '食品加工'],
    ['Retail-Food Stores · SIC 5400', '必选消费'],
    ['电力公用事业', '电力供应'],
    ['Electric Services · SIC 4911', '电力供应'],
    ['燃气公用事业', '公用事业'],
    ['Real Estate Investment Trusts · SIC 6798', '地产信托'],
    ['住宅房地产信托', '租赁住宅'],
    ['零售房地产信托', '商业街区'],
    ['石油天然气 · 石油天然气的勘探与生产', '油气田'],
    ['Oil &  Gas Field Services, NEC · SIC 1389', '油气田'],
    ['Petroleum Refining · SIC 2911', '能源'],
    ['商业用品与服务 · 环境与设施服务', '环境服务'],
    ['Refuse Systems · SIC 4953', '环境服务'],
    ['专用设备 · 环保设备', '工程机械'],
  ])
    expect(buildingDesign({ ...sample, industry }), industry).toBe(expected)
  for (const industry of facilities)
    expect(buildingDesign({ ...sample, industry, kind: 'etf' })).toBe('指数基金')
  expect(
    buildingDesign({ ...sample, industry: '电力公用事业', symbol: '600900.SH', market: 'CN' }),
  ).toBe('水电')
  expect(
    buildingDesign({ ...sample, industry: 'Real Estate Investment Trusts', symbol: 'EQIX' }),
  ).toBe('云计算中心')
})

it('离线样本的行业补充只适用于匹配挂牌身份和板块的股票', () => {
  const item = { ...sample, id: 'NASDAQ:stock:NVDA:USD', symbol: 'NVDA', sector: '信息技术' }
  expect(buildingDesign(item)).toBe('半导体')
  expect(buildingDesign({ ...item, id: 'NYSE:stock:NVDA:USD' })).toBe('信息技术')
  expect(buildingDesign({ ...item, market: 'CN' })).toBe('信息技术')
  expect(buildingDesign({ ...item, kind: 'security' })).toBe('信息技术')
  expect(buildingDesign({ ...item, id: 'NVDA' })).toBe('信息技术')
  expect(buildingDesign({ ...item, sector: '工业' })).toBe('工业')
  expect(buildingDesign({ ...item, industry: '电子元器件' })).toBe('电子仪器')
  const demo = {
    ...sample,
    id: 'SZSE:stock:000063.SZ:CNY',
    symbol: '000063.SZ',
    market: 'CN',
    sector: '通信服务',
  }
  expect(buildingDesign(demo)).toBe('通信设备')
  expect(buildingDesign({ ...demo, industry: '通讯服务' })).toBe('通信服务')
  expect(buildingDesign({ ...demo, id: '000063.SZ' })).toBe('通信服务')
  expect(buildingDesign({ ...item, id: 'NYSE:stock:BAC:USD', symbol: 'BAC', sector: '金融' })).toBe(
    '商业银行',
  )
  expect(
    buildingDesign({ ...item, id: 'HKEX:stock:2382.HK:HKD', market: 'HK', symbol: '2382.HK' }),
  ).toBe('电子仪器')
})

it('加密赛道只借用相关轮廓，名称主题和同名代码都不替代赛道', () => {
  const project = {
    ...sample,
    id: 'COINLORE:crypto:C987655:USD',
    market: 'CRYPTO',
    symbol: 'BTC',
    kind: 'crypto',
    industry: '名称主题 · dao',
  }
  for (const [sector, expected] of [
    ['社区治理', '圆环研发楼'],
    ['封装与桥接', '跨链网络'],
    ['数字收藏', '影像中心'],
    ['教育公益', '教育'],
    ['能源环保', '新能源'],
    ['合成美元', '链上数据'],
    ['未知', '其他加密资产'],
  ])
    expect(buildingDesign({ ...project, sector }), sector).toBe(expected)
})

function domainTower(symbol: 'ENS' | 'FIDA'): Tower {
  return {
    ...sample,
    id: 'KRAKEN:crypto:' + symbol + ':USD',
    market: 'CRYPTO',
    kind: 'crypto',
    sector: '链上数据',
    industry: '域名服务',
    symbol,
  }
}

it('域名地标只分配给已核对的两组美元现货，名称、赛道和同名代码不能触发', () => {
  for (const symbol of ['ENS', 'FIDA'] as const) {
    const t = domainTower(symbol)
    expect(buildingDesign(t)).toBe('域名解析塔')
    expect(buildingDesign(JSON.parse(modelKey([t]))[0])).toBe('域名解析塔')
    for (const mismatch of [
      { id: 'COINLORE:crypto:C101:USD' },
      { id: 'DEMO:crypto:' + symbol + ':USD' },
      { id: 'KRAKEN:crypto:OTHER:USD', symbol: 'OTHER' },
      { id: 'KRAKEN:crypto:' + symbol + ':EUR' },
      { kind: 'stock' },
      { market: 'US' },
      { symbol: 'XXX' },
      { sector: '域名解析塔' },
      { industry: '域名解析塔' },
      { industry: '数字身份' },
      { industry: '名称主题 · 域名服务' },
    ])
      expect(buildingDesign({ ...t, ...mismatch })).not.toBe('域名解析塔')
  }
  expect(buildingDesign({ ...sample, industry: '域名解析塔' })).not.toBe('域名解析塔')
})

it('域名解析塔保留三个终端、两种塔序和完整顶盖，主体高度跟随行情', () => {
  for (const symbol of ['ENS', 'FIDA'] as const)
    for (const height of [0.16, 2.15, 6.5, 18.72])
      for (const simple of [true, false]) {
        const t = { ...domainTower(symbol), height }
        const pieces = building(t, false, false, simple)
        expect(pieces.length).toBe(simple ? 6 : 24)
        const tips = pieces.filter((p) => p.wing?.[0] === 2 && p.round)
        expect(tips.filter((p) => p.paint === 'glass')).toHaveLength(3)
        const roofs = tips.filter((p) => simple || p.paint === 'strip')
        expect(roofs).toHaveLength(3)
        for (const roof of roofs) {
          const [x, y, , , h] = roof.pos
          if (!simple) expect(roof.exposedTop).toBe(true)
          const highest = symbol === 'ENS' ? x < 0 : x > 0
          if (highest) expect(y + h / 2).toBeCloseTo(height)
          else expect(y + h / 2).toBeLessThan(height)
        }
        for (const {
          pos: [x, y, z, w, h, d],
        } of pieces) {
          expect(Math.abs(x) + w / 2).toBeLessThan(1.455)
          expect(Math.abs(z) + d / 2).toBeLessThan(1.455)
          expect(y - h / 2).toBeGreaterThanOrEqual(-1e-7)
        }
      }
})

it('行业模板选型一致，屋顶始终抵达目标，活动量和涨跌缺失不会污染着色器', () => {
  expect(buildingTypes).toHaveLength(92)
  expect(new Set(buildingTypes)).toHaveLength(buildingTypes.length)
  for (const industry of buildingTypes) {
    const asset = industry === '域名解析塔' ? domainTower('ENS') : { ...sample, industry }
    expect(buildingDesign(asset)).toBe(industry)
    expect(modelKey([asset])).not.toBe(modelKey([sample]))
    expect(modelKey([asset])).toBe(modelKey([{ ...asset, change: 5, activity: 2 }]))
    for (const simple of [false, true]) {
      const pieces = building(asset, false, false, simple)
      expect(pieces.length, industry).toBeLessThanOrEqual(simple ? 6 : 24)
      // Two unused curved cells are reserved for the editor and server walls.
      expect(
        pieces.some((p) => p.attr[0] === surfaces.lobby + curveFlag),
        industry,
      ).toBe(false)
      expect(
        pieces.some((p) => p.attr[0] === surfaces.podium + curveFlag),
        industry,
      ).toBe(false)
      expect(
        pieces.every(({ pos, attr, color }) =>
          [...pos, ...attr, color.r, color.g, color.b].every(Number.isFinite),
        ),
        industry,
      ).toBe(true)
      expect(
        pieces.some(({ pos: [, y, , , h] }) => Math.abs(y + h / 2 - asset.height) < 1e-6),
        industry,
      ).toBe(true)
    }
  }
})

it('名称主题按完整词识别，只读项目无需依赖代码，普通行业不套用园区主题', () => {
  for (const [term, design] of [
    ['租赁住宅', '租赁住宅'],
    ['商业街区', '商业街区'],
    ['高速公路', '高速公路'],
    ['仓储物流', '物流枢纽'],
    ['产业园区', '软件园区'],
    ['清洁能源', '新能源'],
    ['水务水利', '公用事业'],
    ['能源供应', '能源'],
    ['数据中心', '云计算中心'],
  ]) {
    for (const market of ['CN', 'HK']) {
      const entry = { market, sector: '房地产', kind: 'stock', industry: '名称主题 · ' + term }
      expect(buildingDesign(entry)).toBe(design)
      expect(buildingDesign({ ...entry, kind: 'security', symbol: 'TEST' })).toBe(design)
    }
  }
  expect(buildingDesign({ sector: '房地产', industry: '产业园区' })).toBe('房地产')
  expect(buildingDesign({ sector: '房地产', industry: '名称主题 · 产业园区服务' })).toBe('房地产')
  expect(buildingDesign({ sector: '房地产', industry: '名称主题 · 水务水利综合服务' })).toBe(
    '房地产',
  )
  expect(buildingDesign({ sector: '房地产', industry: '名称主题 · 产业园区 · 高速公路' })).toBe(
    '房地产',
  )
  expect(buildingDesign({ sector: '房地产', kind: 'security' })).toBe('房地产')
  expect(buildingDesign({ sector: '房地产', industry: '购物中心建设' })).not.toBe('商业街区')
  expect(buildingDesign({ sector: '房地产', industry: '购物中心' })).toBe('商业街区')
  expect(buildingDesign({ industry: '地产 · 保障性租赁住房' })).toBe('租赁住宅')
  expect(buildingDesign({ industry: '公路 · 高速公路运营' })).toBe('高速公路')
  expect(buildingDesign({ industry: '高速公路工程' })).not.toBe('高速公路')
  expect(buildingDesign({ industry: '普通租赁' })).toBe('金融')
  expect(
    buildingDesign({ kind: 'crypto', industry: '名称主题 · 商业街区', sector: '社区代币' }),
  ).toBe('社区代币')
})

it('沪深只读项目保留独立轮廓，缺价时按目录高度显示并守住地块', () => {
  for (const simple of [true, false]) {
    const signatures = new Set<string>()
    for (const topic of ['租赁住宅', '商业街区', '高速公路']) {
      for (const height of [2.15, 3.1]) {
        const t: Tower = {
          ...sample,
          market: 'CN',
          sector: '房地产',
          width: 1.96,
          height,
          x: 3,
          z: -2,
          industry: '名称主题 · ' + topic,
          changeMissing: height === 2.15,
          luxury: 0,
          grade: 0,
        }
        const model = building(t, false, false, simple)
        const plain = building({ ...t, industry: topic }, false, false, simple)
        expect(model).toEqual(plain)
        if (height === 2.15) signatures.add(JSON.stringify(model.map((p) => p.pos)))
        expect(model.length).toBeLessThanOrEqual(simple ? 6 : 39)
        const drawn = model.filter((p) => !p.stage)
        expect(Math.max(...drawn.map(({ pos }) => pos[1] + pos[4] / 2))).toBeCloseTo(height)
        for (const {
          pos: [x, y, z, w, h, d],
        } of drawn) {
          expect(Math.abs(x - t.x * pitch) + w / 2).toBeLessThan(1.455)
          expect(Math.abs(z - t.z * pitch) + d / 2).toBeLessThan(1.455)
          expect(y - h / 2).toBeGreaterThanOrEqual(-1e-7)
        }
      }
    }
    expect(signatures.size).toBe(3)
  }
})

const bonds = ['可转债', '政府及政策性债', '公司及企业债', '资产支持证券']
it('深市现券优先使用产品类别，不把资产支持证券、不动产和证券公司次级债当股票行业', () => {
  for (const [sector, industries] of [
    [
      '政府及政策性债',
      ['地方政府债券', '政策性金融债', '政策性银行债', '政府支持债券', '附息式国债', '贴现式国债'],
    ],
    ['资产支持证券', ['信贷资产支持证券', '企业资产支持证券', '不动产资产支持证券']],
    ['公司及企业债', ['证券公司次级债券', '非公开发行可交换公司债券']],
  ] as const) {
    for (const industry of industries) {
      const item = { ...sample, market: 'CN', sector, industry }
      expect(buildingDesign(item)).toBe(sector)
      if (sector !== '公司及企业债')
        expect(buildingDesign({ ...item, sector: '其他证券' })).toBe(sector)
    }
  }
  expect(
    buildingDesign({
      ...sample,
      market: 'CN',
      sector: '房地产',
      industry: '不动产资产支持证券服务',
    }),
  ).not.toBe('资产支持证券')
})
it('按完整债券类别选择建筑，B 股缺少行业时不推断发行人业务', () => {
  for (const sector of bonds) {
    const listed: Tower = { ...sample, market: 'CN', sector, industry: undefined, width: 1.96 }
    expect(buildingDesign(listed)).toBe(sector)
    expect(buildingDesign({ ...listed, kind: 'security' })).toBe(sector)
    expect(buildingDesign({ ...listed, kind: 'etf' })).toBe('指数基金')
    expect(buildingDesign({ ...listed, sector: sector + '服务' })).not.toBe(sector)
    expect(
      building(listed, false, false, false).find((p) => p.attr[0] === surfaces.lobby)?.attr[1],
    ).toBe(0)
  }
  const bShare = { ...sample, market: 'CN', sector: 'B 股', name: '示例制药公司' }
  expect(buildingDesign(bShare)).toBe('综合办公')
  expect(buildingDesign({ ...bShare, industry: '生物科技' })).toBe('生物科技')
})

it('美股其他证券按类别借用造型，细分行业、市场和普通股票不受影响', () => {
  const entry = { ...sample, sector: '其他证券' }
  for (const [industry, expected] of [
    ['债务证券', '公司及企业债'],
    ['交易所交易票据', '公司及企业债'],
    ['认股权证', '证券交易'],
    ['认购权', '证券交易'],
    ['优先股及存托份额', '结算中心'],
    ['组合单位', '指数基金'],
    ['合伙份额', '指数基金'],
    ['基金或信托证券', '指数基金'],
    ['其他挂牌证券', '综合办公'],
    ['医药研发', '医药研发'],
  ])
    expect(buildingDesign({ ...entry, industry })).toBe(expected)
  expect(buildingDesign({ ...entry, sector: '能源', industry: '组合单位' })).toBe('能源')
  expect(buildingDesign({ ...entry, market: 'HK', industry: '组合单位' })).toBe('综合办公')
  expect(buildingDesign({ ...entry, industry: '组合单位附属服务' })).not.toBe('指数基金')
})

it.each([
  ['债券', bonds],
  ['细分行业', ['半导体', '电子仪器', '生物制品', '商业银行']],
  ['商业服务与工业', ['建筑工程', '通用机械', '商务服务', '连锁零售', '医药流通', '信贷服务']],
  ['设备、工厂与公用设施', facilities],
] as const)('%s楼体在缺价与正常报价间升降，近远景复用相同批次且屋顶可选', (_, types) => {
  const lots: Tower[] = types.map((sector, x) => ({
    ...sample,
    id: 'BOND/' + x,
    market: 'CN',
    sector,
    x: x % 4,
    z: Math.floor(x / 4),
    width: 1.96,
    height: 2.15,
    luxury: 0,
    grade: 0,
    changeMissing: true,
  }))
  const camera = new T.OrthographicCamera(-16, 16, 16, -16, 0.1, 80)
  camera.position.set(10, 20, 20)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  for (const far of [false, true]) {
    const state = new TowerMotion()
    const group = createTowers(JSON.parse(modelKey(lots)), '', true, false, true, lots[0], far)
    const matrices = new Set<T.InstancedBufferAttribute>()
    for (const height of [2.15, 8.25, 2.15]) {
      const rows = lots.map((t) => ({
        ...t,
        height,
        changeMissing: height === 2.15,
        change: height === 2.15 ? NaN : 1,
      }))
      state.retarget('CN', rows, false, true)
      group.userData.load(camera, state)
      expect(group.children).toHaveLength(2)
      for (const mesh of group.children as T.InstancedMesh[]) matrices.add(mesh.instanceMatrix)
      expect(matrices.size).toBe(2)
      for (const row of rows) {
        const roof = building(row, false, false, far).find(
          (p) => !p.stage && Math.abs(p.pos[1] + p.pos[4] / 2 - height) < 1e-6,
        )!
        // Stay on the visible roof, away from the sub-pixel pivots of its dormant ornaments.
        const origin = new T.Vector3(roof.pos[0] + roof.pos[3] * 0.1, 20, roof.pos[2])
        const ray = new T.Raycaster(origin, new T.Vector3(0, -1, 0))
        const hit = ray.intersectObject(group, true)[0]
        expect(hit.object.userData.ids[hit.instanceId!]).toBe(row.id)
        expect(hit.point.y).toBeCloseTo(height, 4)
      }
    }
  }
})

it('四城软件园区在近景共用代码灯墙，远景仅保留双翼、悬挑、连廊和基座', () => {
  for (const [market, kind, id, symbol, sector, industry] of [
    ['CN', 'stock', 'SSE:stock:688111.SH:CNY', '688111.SH', '信息技术', '计算机软件 · 应用软件'],
    [
      'US',
      'stock',
      'NASDAQ:stock:ADBE:USD',
      'ADBE',
      '信息技术',
      'Services-Prepackaged Software · SIC 7372',
    ],
    ['HK', 'stock', 'HKEX:stock:0046.HK:HKD', '0046.HK', '信息技术', '信息技术服务'],
    ['CRYPTO', 'crypto', 'COINLORE:crypto:C64697:USD', 'OGN', '商业服务', 'business platform'],
  ] as const) {
    const source = { ...sample, market, kind, id, symbol, sector, industry, seed: undefined }
    expect(buildingDesign(source)).toBe('软件园区')
    // The listed software companies can now have their own architecture.
    // Exercise the same industry fallback with unassigned listing IDs.
    const example = { CN: '688997.SH', US: 'SOFTEXAMPLE', HK: '99997.HK', CRYPTO: symbol }[market]
    const t = { ...source, id: id.replace(symbol, example), symbol: example }
    expect(buildingDesign(t)).toBe('软件园区')
    const near = building(t, true, false, false)
    const far = building(t, true, false, true)
    expect(near).toHaveLength(22)
    expect(far).toHaveLength(6)
    expect([...near, ...far].every((p) => !p.round && p.id === t.id)).toBe(true)
    expect(near.filter((p) => p.attr[0] === surfaces.editor)).toHaveLength(2)
    expect(far.every((p) => !p.wing && p.attr[0] !== surfaces.editor)).toBe(true)
    for (const cap of [surfaces.chip, surfaces.solar]) {
      const roof = near.find((p) => p.attr[0] === cap)!
      const wall = near.find((p) => p.attr[0] === surfaces.editor && p.wing === roof.wing)!
      expect(Math.abs(roof.pos[0])).toBeLessThan(Math.abs(wall.pos[0]))
      expect(wall.paint).toBeUndefined()
    }
    for (const pieces of [near, far]) {
      const span = pieces.find((p) => p.attr[0] === surfaces.atrium)!
      const shafts = pieces.filter((p) => p.attr[0] === 1)
      expect(shafts).toHaveLength(2)
      for (const shaft of shafts)
        expect(Math.abs(shaft.pos[0]) - shaft.pos[3] / 2).toBeCloseTo(span.pos[3] / 2)
    }
  }
})

it('价格改变时软件园连廊随两翼升降，连廊上下仍透空，点击不会穿透走廊', () => {
  const camera = new T.OrthographicCamera(-8, 8, 20, -1, 0.01, 50)
  camera.position.z = 20
  camera.updateMatrixWorld()
  for (const seed of [0, 6, 13, 21]) {
    const t = { ...sample, industry: '计算机软件 · 应用软件', seed }
    const group = createTowers([t], '', false, false, true, t, false)
    const motion = new TowerMotion()
    for (const height of [1.35, 18.72, 4.6]) {
      const current = { ...t, height }
      motion.retarget(t.market, [current], false, true)
      group.userData.load(camera, motion)
      expect(group.children).toHaveLength(1)
      const { floor } = storefront(current)
      const hit = (fraction: number) => {
        const eye = new T.Vector3(0, floor + (height - floor) * fraction, 10)
        return new T.Raycaster(eye, new T.Vector3(0, 0, -1)).intersectObject(group, true)[0]
      }
      expect(hit(0.28)).toBeUndefined()
      expect(hit(0.65)).toBeUndefined()
      const bridge = hit(0.482)
      expect(bridge.object.userData.ids[bridge.instanceId!]).toBe(t.id)
    }
  }
})

it('云计算中心机柜面向四侧，三座风机不超过主屋面，缩放与楼高变化保持同一项目', () => {
  const camera = new T.OrthographicCamera(-8, 8, 20, -1, 0.01, 50)
  camera.position.z = 20
  camera.updateMatrixWorld()
  for (const symbol of ['MSFT', 'EQIX']) {
    const t = { ...sample, id: 'NASDAQ:stock:' + symbol + ':USD', symbol, seed: undefined }
    const group = createTowers([t], '', false, false, true, t, false)
    const motion = new TowerMotion()
    for (const height of [1.35, 18.72, 4.6]) {
      const current = { ...t, height }
      const close = building(current, true, false, false)
      const far = building(current, true, false, true)
      expect(close).toHaveLength(23)
      expect(far).toHaveLength(5)
      expect(far.every((p) => !p.wing && p.attr[0] >= 0)).toBe(true)
      const racks = close.filter((p) => p.attr[0] === surfaces.rack)
      const fans = close.filter((p) => p.attr[0] === surfaces.cooler)
      expect(racks).toHaveLength(4)
      expect(fans).toHaveLength(3)
      motion.retarget(t.market, [current], false, true)
      group.userData.load(camera, motion)
      expect(group.children).toHaveLength(1)
      const directions = new Set<string>()
      for (const {
        pos: [x, y, z, , , d],
        yaw,
      } of racks) {
        const normal = yaw ? new T.Vector3(Math.sign(x), 0, 0) : new T.Vector3(0, 0, Math.sign(z))
        directions.add(normal.toArray().join())
        const eye = new T.Vector3(x, y, z).addScaledVector(normal, 5)
        const hit = new T.Raycaster(eye, normal.negate()).intersectObject(group, true)[0]
        expect(hit.object.userData.ids[hit.instanceId!]).toBe(t.id)
        expect(hit.distance).toBeCloseTo(5 - d / 2, 4)
      }
      expect(directions.size).toBe(4)
      for (const {
        pos: [x, y, z, , h],
      } of fans) {
        const ray = new T.Raycaster(new T.Vector3(x, 20, z), new T.Vector3(0, -1, 0))
        const hit = ray.intersectObject(group, true)[0]
        expect(hit.point.y).toBeCloseTo(y + h / 2, 4)
        expect(hit.point.y).toBeLessThan(height)
      }
    }
  }
})

it('塔吊的臂架和主柱只在近景绘制桁架，桁架材质不会串到圆形屋顶图集', () => {
  const t = { ...sample, industry: '建筑工程' }
  const close = building(t, false, false, false)
  const far = building(t, false, false, true)
  const frame = close.filter((p) => p.attr[0] === surfaces.truss)
  expect(frame).toHaveLength(2)
  expect(frame[0].wing).toBe(frame[1].wing)
  expect(frame[0].pos[4]).toBeGreaterThan(frame[0].pos[3])
  expect(frame[1].pos[4]).toBeLessThan(frame[1].pos[3])
  expect(far.some((p) => p.attr[0] === surfaces.truss)).toBe(false)
  expect(Math.min(...Object.values(surfaces)) + curveFlag).toBeGreaterThan(7.5)
})

it('航运门架的双索和吊具对准箱体，楼高变化后悬空处仍可透视和拾取', () => {
  const view = new T.OrthographicCamera(-8, 8, 20, -1, 0.01, 50)
  view.position.z = 20
  view.updateMatrixWorld()
  for (const seed of [0, 7, 14, 21]) {
    const t = { ...sample, industry: '航运港口', seed }
    const close = building(t, false, false, false)
    const far = building(t, false, false, true)
    expect(close.length).toBeLessThanOrEqual(24)
    expect(far).toHaveLength(6)
    expect(far.some((p) => p.attr[0] === surfaces.truss)).toBe(false)
    expect(close.filter((p) => p.attr[0] === surfaces.truss)).toHaveLength(3)
    const cargo = close.find((p) => p.attr[0] === surfaces.portal)!
    const ropes = close.filter((p) => p.wing === cargo.wing && p.pos[3] < t.width * 0.016)
    expect(ropes).toHaveLength(2)
    const x = cargo.pos[0]
    expect((ropes[0].pos[0] + ropes[1].pos[0]) / 2).toBeCloseTo(x)
    const group = createTowers([t], '', true, false, true, t, false)
    const frame = new TowerMotion()
    for (const height of [1.35, 18.72, 4.6]) {
      frame.retarget(t.market, [{ ...t, height }], false, true)
      group.userData.load(view, frame)
      expect(group.children).toHaveLength(1)
      const { floor } = storefront({ ...t, height })
      const hitAt = (fraction: number) => {
        const eye = new T.Vector3(x, floor + (height - floor) * fraction, 10)
        return new T.Raycaster(eye, new T.Vector3(0, 0, -1)).intersectObject(group, true)[0]
      }
      expect(hitAt(0.5)).toBeUndefined()
      const hit = hitAt(0.62)
      expect(hit.object.userData.ids[hit.instanceId!]).toBe(t.id)
    }
  }
})

it('新增厂房、设施和信托楼在远景保留识别特征，历史轮廓跟随标高', () => {
  for (const industry of facilities) {
    const t = { ...sample, industry, height: 2.15, width: 1.96, luxury: 0, grade: 0 }
    const far = building(t, false, false, true)
    expect(far.every((p) => p.wing === undefined && p.attr[0] !== surfaces.truss)).toBe(true)
    const close = building(t, false, false, false)
    const round = far.filter((p) => p.round)
    if (industry === '汽车零部件') {
      expect(round.filter((p) => p.profile?.[0] && p.profile[0] < 1)).toHaveLength(2)
      expect(new Set(round.map((p) => p.pos[0])).size).toBe(2)
    } else if (industry === '通信设备') {
      const dish = round.find((p) => p.profile?.[0] && p.profile[0] < 1)!
      expect(dish.pos[3]).toBeGreaterThan(t.width * 0.7)
    } else if (industry === '食品加工') {
      expect(round).toHaveLength(2)
      expect(round.every((p) => p.profile && p.profile[0] < p.profile[2])).toBe(true)
    } else if (industry === '地产信托') {
      // A vertical ray through the courtyard must reach the lower deck.
      for (const parts of [far, close])
        expect(
          parts.some(
            ({ pos: [x, y, z, w, , d] }) =>
              y > t.height * 0.5 && Math.abs(x) < w / 2 && Math.abs(z) < d / 2,
          ),
        ).toBe(false)
    } else if (industry === '环境服务') {
      expect(round.some((p) => p.attr[0] === surfaces.basin + curveFlag)).toBe(true)
    } else {
      expect(close.filter((p) => p.attr[0] === surfaces.truss)).toHaveLength(
        industry === '电力供应' ? 3 : 1,
      )
    }
    for (const height of [2.15, 14.4]) {
      const outline = peakLines({ ...t, height })
      expect(outline.every(Number.isFinite)).toBe(true)
      expect(Math.max(...outline.filter((_, i) => i % 3 === 1))).toBeCloseTo(height)
    }
  }
})

it('分栋楼翼仅在近景成组，屋顶和灯带跟随各自主体，晶圆切割线不拆成网格构件', () => {
  for (const industry of ['商业银行', '电子仪器', '半导体', '生物制品']) {
    const t = { ...sample, industry }
    const far = building(t, false, false, true)
    expect(far.every((p) => p.wing === undefined)).toBe(true)
    const near = building(t, false, false, false)
    const wings = new Set(near.map((p) => p.wing).filter((w) => w?.[0] === 1))
    expect(wings.size).toBeGreaterThanOrEqual(3)
    if (industry === '电子仪器') {
      const tips = near.filter((p) => p.attr[0] === surfaces.coin)
      expect(tips).toHaveLength(3)
      for (const tip of tips)
        expect(near.some((p) => p.wing === tip.wing && p.attr[0] === surfaces.edge)).toBe(true)
    }
    if (industry === '半导体') {
      const wafer = near.find((p) => p.round && p.attr[0] === surfaces.chip + curveFlag)!
      const die = near.find((p) => !p.round && p.attr[0] === surfaces.chip)!
      expect(wafer.wing).toBe(die.wing)
      expect(wafer.pos[3]).toBeGreaterThan(die.pos[3])
      for (const rim of near.filter((p) => p.round && p !== wafer)) {
        expect(rim.pos[1] + rim.pos[4] / 2).toBeLessThan(wafer.pos[1] + wafer.pos[4] / 2)
      }
    }
  }
})

it('细分行业的远景轮廓互异，近景旋转、退台和屋顶装饰不侵入人行道', () => {
  const types = buildingTypes.slice(buildingTypes.indexOf('航空枢纽'))
  for (const simple of [false, true]) {
    const unique = new Set<string>()
    for (const industry of types) {
      const t = { ...sample, industry, grade: 4, luxury: 1 }
      unique.add(
        JSON.stringify(
          building(t, true, false, simple).map(({ pos, yaw, round, profile }) => [
            pos,
            yaw,
            round,
            profile,
          ]),
        ),
      )
      for (const seed of [0, 1, 6, 8, 17, 27, 111, 998]) {
        for (const height of [1.35, 18.72]) {
          const pieces = building({ ...t, seed, height }, true, false, simple)
          const valid = pieces.every(({ pos: [x, y, z, w, h, d], yaw, round, profile }) => {
            const c = Math.abs(Math.cos(yaw)),
              s = Math.abs(Math.sin(yaw))
            const span = (a: number, b: number) =>
              (round ? Math.hypot(a * c, b * s) : a * c + b * s) / 2
            return (
              Math.min(w, h, d) > 0 &&
              y >= h / 2 &&
              y + h / 2 <= height + 0.55 &&
              Math.abs(x) + span(w, d) < 1.455 &&
              Math.abs(z) + span(d, w) < 1.455 &&
              (!profile || profile.every((k) => k > 0 && k <= 1))
            )
          })
          expect(valid, industry + ' #' + seed).toBe(true)
          expect(pieces.length, industry).toBeLessThanOrEqual(simple ? 6 : 39)
        }
      }
    }
    expect(unique).toHaveLength(types.length)
  }
})

it('缺失涨跌用中性颜色，行情恢复时原地更新，重复缺失不会重写缓冲区', () => {
  const frame = new TowerMotion()
  const view = new T.OrthographicCamera(-12, 12, 12, -12, 0.01, 100)
  view.position.set(0, 0, 18)
  view.updateMatrixWorld()
  const template = { ...sample, industry: '软件开发' }
  const group = createTowers(
    JSON.parse(modelKey([template])),
    '',
    false,
    false,
    true,
    template,
    false,
  )
  const render = (change: number, changeMissing?: boolean) => {
    frame.retarget('US', [{ ...template, change, changeMissing }], false, true)
    group.userData.load(view, frame)
    return group.children[0] as T.InstancedMesh
  }
  const mesh = render(NaN)
  const colors = mesh.instanceColor!
  const blank = colors.array.slice()
  const stable = colors.version
  for (const reverse of [true, false]) expect(colorFor(NaN, reverse)).toEqual(colorFor(0, reverse))
  expect(colors.array.every(Number.isFinite)).toBe(true)
  expect(render(NaN)).toBe(mesh)
  expect(colors.version).toBe(stable)
  expect(render(2)).toBe(mesh)
  expect(colors.array).not.toEqual(blank)
  expect(tintFor(2, false)).not.toEqual(tintFor(NaN, false))
  expect(render(2, true)).toBe(mesh)
  expect(colors.array).toEqual(blank)
  expect(mesh.geometry.getAttribute('detail').array.every(Number.isFinite)).toBe(true)
})
