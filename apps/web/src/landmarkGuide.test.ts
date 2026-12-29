import { expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { matchTopic } from './dottieGuide'
import { landmarkGuide } from './landmarkGuide'
import { rankDirectory } from './world/landmarkRank'
const q = quotes.find((x) => x.symbol === 'NVDA')!
const label = (s: string) => landmarkGuide(s, q)?.choices.map((c) => c.label)

it('问原型时可以直接按代码定位三地不同柜台，回答明确快照日期', () => {
  for (const [term, company] of [
    ['英伟达总部在哪里', 'NVDA'],
    ['港股００７００的建筑原型', '0700.HK'],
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
  expect(landmarkGuide('TSM 的总部')?.text).toContain('仅供查看')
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
    const found = landmarkGuide(x.symbol + '的建筑原型')?.choices ?? []
    if (found.length !== 1 || found[0].id !== x.id) bad.push(x.symbol)
  }
  expect(bad).toEqual([])
}, 20000)
