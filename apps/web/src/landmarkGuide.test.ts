import { expect, it } from 'vitest'
import { companyDesign, seedOf } from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine'
import { matchTopic, operationTopic } from './dottieGuide'
import { landmarkGuide } from './landmarkGuide'
import { rankDirectory } from './world/landmarkRank'
const q = quotes.find((x) => x.symbol === 'NVDA')!
const label = (s: string) => landmarkGuide(s, q)?.choices.map((c) => c.label)

it('问原型时可以直接按代码定位三地不同柜台，回答明确快照日期', () => {
  for (const [term, company] of [
    ['英伟达总部在哪里', 'NVDA'],
    ['港股００７００的建筑原型', '0700.HK'],
    ['港股 700 的建筑原型', '0700.HK'],
    ['700.HK 的建筑原型', '0700.HK'],
    ['我想参观 600519 的大楼', '600519.SH'],
    ['V 的总部', ' · V · '],
    ['带我去F的大楼', ' · F · '],
    ['A股 601398 的大楼在哪', '601398.SH'],
    ['这栋楼的原型', 'NVDA'],
    ['TSM 的总部', 'TSM'],
  ]) {
    expect(matchTopic(term)).toBe('landmarks')
    expect(label(term), term).toHaveLength(1)
    expect(label(term)?.[0]).toContain(company)
    expect(landmarkGuide(term, q)?.text).toContain('收盘快照')
  }
  expect(landmarkGuide('NVDA 的总部')?.text).toContain('圣克拉拉')
  expect(label('NVDA股票的建筑原型')?.[0]).toContain('NVDA')
  expect(landmarkGuide('NVDA 的总部')?.text).toContain('业务意象')
  expect(landmarkGuide('0700.HK 的总部')?.text).toContain('深圳')
  expect(landmarkGuide('TSM 的总部')?.text).toContain('查挂牌参考价')
  expect(landmarkGuide('TSM 的总部')?.text).toContain('不计入持仓')
})
it('相同名称先列出市场，明确限定后只显示对应的挂牌', () => {
  const labels = label('工商银行的总部原型')
  expect(labels).toHaveLength(2)
  expect(label('A 股工商银行的总部原型')?.[0]).toContain('601398.SH')
  expect(label('港股工商银行的总部原型')?.[0]).toContain('1398.HK')
  expect(label('美股工商银行的总部原型')).toBeUndefined()
  expect(label('谷歌的总部原型')).toHaveLength(2)
  expect(label('GOOGL 的总部')).toHaveLength(1)
  expect(label('GOOG 的总部')?.[0]).toContain(' · GOOG · ')
  expect(label('AAPL 和 NVDA 的原型')).toHaveLength(2)
})
it('不以当前证券替代陌生代码，不从单个字母或否定提问误跳', () => {
  for (const term of [
    '哪里看市值500',
    '港股市值500',
    'A股的地标在哪',
    '不要去NVDA的总部',
    '查找XYZXYZ的总部',
    '不是苹果的总部',
    '市值前500有哪些',
    'A股的建筑原型',
  ])
    expect(label(term), term).toBeUndefined()
  expect(landmarkGuide('这栋楼的原型', { ...q, currency: 'HKD' })).toBeUndefined()
  expect(landmarkGuide('这栋楼的原型')).toBeUndefined()
})
it('所有可见股票的完整代码都可直达同一挂牌，榜外和只读不与其他证券混同', () => {
  const entries = rankDirectory()
  const rows = entries.filter((x) => x.rank <= 500 || Number(x.companyRank) <= 500)
  const bad = []
  for (const x of rows) {
    const guide = landmarkGuide(x.symbol + '的建筑原型')
    const found = guide?.choices ?? []
    const model = guide?.preview
    const design = model && companyDesign(model.tower)
    if (
      found.length !== 1 ||
      found[0].id !== x.id ||
      !model ||
      !design?.site ||
      model.listing.kind !== x.kind ||
      model.listing.id !== x.id ||
      model.tower.id !== x.id ||
      model.tower.symbol !== x.symbol ||
      model.tower.kind !== 'stock' ||
      model.tower.market !== x.market ||
      model.tower.seed !== seedOf(x.id) ||
      model.detail !== design.inspiration ||
      model.title !== design.title ||
      !guide?.text.includes(design.site)
    )
      bad.push(x.symbol)
  }
  expect(bad).toEqual([])
}, 20000)

it('模型说明区分同名挂牌，问楼高或价格时保留行情入口', () => {
  for (const ask of [
    '这栋楼有什么特色',
    '英伟达的建筑看点',
    'A 股比亚迪大楼长什么样',
    'TSLA 大楼设计灵感',
    '小米的建筑取材在哪里',
  ]) {
    expect(matchTopic(ask), ask).toBe('landmarks')
  }
  expect(matchTopic('这栋楼为什么这么高')).toBe('building')
  expect(landmarkGuide('这栋楼有什么特色', q)?.preview?.tower.id).toBe(q.id)
  expect(landmarkGuide('比亚迪的总部')?.preview).toBeUndefined()
  expect(landmarkGuide('不存在的 XYZ123 的总部', q)?.preview).toBeUndefined()
  expect(landmarkGuide('A股比亚迪大楼长什么样')?.preview?.tower.symbol).toBe('002594.SZ')
  expect(landmarkGuide('港股比亚迪大楼长什么样')?.preview?.tower.symbol).toBe('1211.HK')
  expect(landmarkGuide('TSM 总部')?.preview?.tower.id).toContain(':security:')
})
it('按完整公司名选择子公司，名称中含集团简称时也不替换柜台', () => {
  for (const [phrase, symbol] of [
    ['腾讯音乐总部', '1698.HK'],
    ['京东物流的大楼', '2618.HK'],
    ['京东健康', '6618.HK'],
    ['网易云音乐', '9899.HK'],
    ['比亚迪电子', '0285.HK'],
    ['港股阿里巴巴', '9988.HK'],
    ['在 A 股找中车', '601766.SH'],
    ['NVIDIA的总部', 'NVDA'],
    ['港股 BYD 大楼', '1211.HK'],
    ['APPLE总部', 'AAPL'],
    ['港股腾讯', '0700.HK'],
    ['港股百度', '9888.HK'],
  ]) {
    expect(label(phrase), phrase).toHaveLength(1)
    expect(label(phrase)?.[0]).toContain(' · ' + symbol + ' · ')
  }
  expect(label('GOOGLE 的大楼')).toHaveLength(2)
  expect(label('腾讯音乐和腾讯的总部')).toHaveLength(2)
  expect(label('京东和京东物流')).toHaveLength(3)
  expect(label('美股京东物流的总部')).toBeUndefined()
  expect(label('美股这栋腾讯音乐的原型')).toBeUndefined()
  expect(label('新APPLEPARK的原型')).toBeUndefined()
  expect(label('A 股腾讯的总部')).toBeUndefined()
})

it('按图册楼名、门牌和现实原型找公司，保留股类和市场，拒绝含混的指令', () => {
  const cases = [
    ['干诺道中 50 号是哪家公司的楼？', ['1288.HK']],
    ['港股「干诺石廊」是哪家公司？', ['1288.HK']],
    ['A 股 六角大楼属于哪家公司？', ['002594.SZ']],
    ['深交所的六角大楼是哪家公司？', ['002594.SZ']],
    ['港交所的六角大楼是哪家公司？', ['1211.HK']],
    ['上交所的六角大楼是哪家公司？', []],
    ['北交所六角大楼属于哪家公司？', []],
    ['纳斯达克原基威特广场属于哪家公司？', []],
    ['纽交所原基威特广场是哪家？', ['BRK.A', 'BRK.B']],
    ['哪家公司用了六角大楼作为原型', ['002594.SZ', '1211.HK']],
    ['哪家公司的建筑取材于原基威特广场', ['BRK.A', 'BRK.B']],
    ['长兴船坞属于哪家公司', ['600150.SH', '603268.SH']],
    ['恒力长兴船坞是哪家公司的楼？', ['603268.SH']],
    ['江南长兴船坞是哪家公司？', ['600150.SH']],
    ['Starbase 发射场对应的是谁？', ['SPCX']],
    ['请问港股中国建设银行大厦是哪家公司？', ['0939.HK']],
    ['同顺分时窗是哪家公司？', ['300033.SZ']],
    ['长江集团中心是哪几家公司？', ['0001.HK', '1038.HK', '1113.HK']],
    ['美股干诺道中 50 号是哪家公司？', []],
    ['北京 · 干诺道中 50 号是哪家公司？', []],
    ['未来无名楼是哪家公司？', []],
  ] as const
  for (const [term, symbols] of cases) {
    expect(matchTopic(term), term).toBe('landmarks')
    const result = landmarkGuide(term, q)!
    expect(result.choices.map((c) => c.label.split(' · ')[1]).sort(), term).toEqual(
      [...symbols].sort(),
    )
    expect(result.preview?.tower.symbol).toBe(symbols.length === 1 ? symbols[0] : undefined)
  }
  for (const term of [
    '美股港股六角大楼是哪家公司？',
    '上交所深交所六角大楼是哪家公司？',
    '港股和A股六角大楼属于哪家公司？',
  ]) {
    const result = landmarkGuide(term, q)
    expect(result?.choices).toEqual([])
    expect(result?.text).toContain('多个市场或交易所')
  }
  for (const term of [
    '不要找六角大楼是哪家公司',
    '不是港股而是A股的六角大楼是哪家公司',
    '别查干诺石廊是哪家公司',
    '不是长兴船坞对应的公司',
    '不想看港股六角大楼是哪家',
  ])
    expect(landmarkGuide(term, q)).toBeUndefined()
  for (const term of [
    '同花顺的分时走势怎么看',
    '股价最高的是哪家公司',
    '最近市值最高的是哪家公司',
    '盈利增长的是哪一家公司',
    '日线成交量领先的是哪家公司',
    '换手率和波动率最低的是哪家公司',
    '自选股涨幅最高的是哪家公司',
    '持仓中回撤最多的是哪家公司',
    '想买入的是哪家公司',
    '查港股 1288.HK 的报价',
  ])
    expect(matchTopic(term)).not.toBe('landmarks')
})

it('逐个核对两个榜上每一座楼的名称和完整原型，结果必须含原挂牌', () => {
  const seen = new Set<string>()
  for (const row of rankDirectory()) {
    if (row.rank > 500 && (!row.companyRank || row.companyRank > 500)) continue
    const m = companyDesign({ ...row, industry: row.theme, sector: row.theme, siteStudy: true })!
    for (const name of [m.title, m.site!]) {
      const input = name + '是哪家公司的楼？'
      const result = landmarkGuide(input, q)
      expect(matchTopic(input), input).toBe('landmarks')
      expect(operationTopic(input), input).toBe('landmarks')
      expect(
        result?.choices.map((x) => x.id),
        input,
      ).toContain(row.id)
      if (name === m.title) expect(result?.preview?.tower.id, name).toBe(row.id)
    }
    seen.add(m.title)
  }
  expect(seen.size).toBe(1507)
})
