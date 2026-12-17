import { describe, expect, test } from 'vitest'
import type { Quote } from '@marketverse/shared'
import { filterQuotes, sortQuotes } from './quoteTable'

function quote(symbol: string, id = symbol): Quote {
  return {
    id,
    symbol,
    name: '示例公司',
    market: 'US',
    exchange: 'NASDAQ',
    kind: 'stock',
    currency: 'USD',
    sector: '科技',
    price: 100,
    change: 0,
    marketCap: 1e9,
    volume: 1000,
    turnover: 1e5,
    rvol: 1,
    timestamp: '2026-12-11T15:00:00Z',
    source: '测试行情',
    mode: 'demo',
  }
}

describe('行情表检索', () => {
  const chip = { ...quote('CHIP', 'chip-id'), name: '星河 Micro', industry: '半导体' }
  const bank = { ...quote('BANK'), name: '星河银行', sector: '金融' }
  const rows = [chip, bank]

  test('按代码、名称、行业和细分行业匹配，忽略大小写和首尾空白', () => {
    for (const term of ['  cHi ', '星河 miCRO', '科技', '导体'])
      expect(filterQuotes(rows, term, [], false)).toEqual([chip])
    expect(filterQuotes(rows, '  ', [], false)).toEqual(rows)
    expect(filterQuotes(rows, 'chip-id', [], false)).toEqual([])
  })

  test('自选按完整编号与关键词取交集，不改变行顺序或引入未载入的代码', () => {
    const stars = [bank.id, 'CHIP', '未加载']
    expect(filterQuotes(rows, '星河', stars, true)).toEqual([bank])
    expect(filterQuotes(rows, '科技', stars, true)).toEqual([])
    expect(filterQuotes(rows, '', [], true)).toEqual([])
    expect(filterQuotes(rows, '星河', stars, false)).toEqual([chip, bank])
    expect(filterQuotes(rows, '', [bank.id, chip.id], true)).toEqual([chip, bank])
    expect(rows).toEqual([chip, bank])
  })
})

describe('行情表排序', () => {
  test('代码不区分大小写，同代码始终按编号升序', () => {
    const rows = [quote('a', '2'), quote('B', '3'), quote('A', '1')]
    expect(sortQuotes(rows, 'symbol', true).map((q) => q.id)).toEqual(['1', '2', '3'])
    expect(sortQuotes(rows, 'symbol', false).map((q) => q.id)).toEqual(['3', '1', '2'])
    expect(rows.map((q) => q.id)).toEqual(['2', '3', '1'])
  })

  test.each(['price', 'change', 'marketCap', 'volume'] as const)(
    '%s 双向排序保留零值，缺失置末，同值按代码和编号升序',
    (key) => {
      const missing = quote('C')
      Reflect.deleteProperty(missing, key)
      const rows = [
        missing,
        { ...quote('b'), [key]: 10 },
        { ...quote('D'), [key]: NaN },
        { ...quote('a', 'A2'), [key]: 10 },
        { ...quote('Z'), [key]: 0 },
        { ...quote('A', 'A1'), [key]: 10 },
        { ...quote('E'), [key]: Infinity },
      ]
      const before = structuredClone(rows)
      const ids = (ascending: boolean) => sortQuotes(rows, key, ascending).map((q) => q.id)
      expect(ids(true)).toEqual(['Z', 'A1', 'A2', 'b', 'C', 'D', 'E'])
      expect(ids(false)).toEqual(['A1', 'A2', 'b', 'Z', 'C', 'D', 'E'])
      expect(rows).toEqual(before)
    },
  )

  test('涨跌幅按数值排序，负数排在平盘之前', () => {
    const rows = [quote('A'), { ...quote('B'), change: 2 }, { ...quote('C'), change: -10 }]
    expect(sortQuotes(rows, 'change', true).map((q) => q.change)).toEqual([-10, 0, 2])
    expect(sortQuotes(rows, 'change', false).map((q) => q.change)).toEqual([2, 0, -10])
  })
})
