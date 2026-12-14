import { describe, expect, it } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { acceptsPrice, beijingArchive, quoteCoverage, classRows } from './coverage'

const archive = { date: '2024-01-12', close: 11.36, volume: 400, turnover: 4530 }
it('按项目身份检索，分开名称主题、现货、外部来源和只有词头相似的条目', () => {
  const project: WorldItem = {
    market: 'CRYPTO',
    exchange: 'COINLORE',
    symbol: 'EUL',
    ref: '89363',
    id: 'COINLORE:crypto:C89363:USD',
    currency: 'USD',
    kind: 'crypto',
    name: 'Euler',
    category: '加密资产',
    board: '全球聚合',
    sector: '去中心化金融',
    industry: '项目归类 · 链上借贷',
  }
  const cases = [
    project,
    { ...project, industry: '项目归类' },
    { ...project, industry: '项目归类未确认' },
    { ...project, exchange: 'KRAKEN' },
    { ...project, industry: '名称主题 · finance' },
    { ...project, cryptoLabel: { source: 'ARC' as const, sourceId: '180', tag: 'Lending' } },
  ]
  expect(classRows(cases).find((row) => row.key === 'cryptoProjects')?.n).toBe(2)
  expect(cases.filter((item) => acceptsPrice(item, 'cryptoProjects'))).toEqual(cases.slice(0, 2))
})
const stock: WorldItem = {
  market: 'CN',
  exchange: 'BSE',
  currency: 'CNY',
  symbol: '920001.BJ',
  id: 'BSE:stock:920001.BJ:CNY',
  ref: '920001',
  kind: 'stock',
  name: '模拟工业',
  category: '股票',
  sector: '工业',
  bjArchive: archive,
}
describe('北交所历史成交', () => {
  it('能单独查阅，仍在缺价名单里', () => {
    expect(acceptsPrice(stock, 'bjArchive')).toBe(true)
    expect(acceptsPrice(stock, 'missing')).toBe(true)
    expect(acceptsPrice(stock, 'priced')).toBe(false)
    expect(quoteCoverage([stock])).toMatchObject({ bjArchive: 1, withPrice: 0, stocksPriced: 0 })
  })
  it('当前报价优先，排除不匹配的证券和损坏的历史资料', () => {
    const cases: Partial<WorldItem>[] = [
      { id: 'BSE:stock:920002.BJ:CNY' },
      { exchange: 'SSE' },
      { currency: 'USD' },
      { symbol: '920001.SH' },
      {
        quote: {
          id: stock.id,
          mode: 'delayed',
          price: 10,
          source: '模拟',
          timestamp: '2024-01-15T07:00:00Z',
        },
      },
      ...[
        { date: '2024-02-30' },
        { date: '2099-03-11' },
        { volume: 0 },
        { volume: 0.1 },
        { turnover: Infinity },
        { close: NaN },
      ].map((fields) => ({ bjArchive: { ...archive, ...fields } })),
    ]
    for (const fields of cases) {
      const item = { ...stock, ...fields }
      expect(beijingArchive(item)).toBeUndefined()
      expect(acceptsPrice(item, 'bjArchive')).toBe(false)
      expect(quoteCoverage([item]).bjArchive).toBe(0)
    }
  })
})
