import { expect, it } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { initial, matches, type Order } from './mapModel'

function listing(symbol: string, kind: WorldItem['kind'] = 'stock'): WorldItem {
  return {
    id: 'NYSE:' + kind + ':' + symbol + ':USD',
    name: '模拟 ' + symbol,
    market: 'US',
    currency: 'USD',
    sector: '工业',
    category: '样本',
    exchange: 'NYSE',
    symbol,
    kind,
  }
}

it('不搜索时所有排序都跳过搜索字段，筛选后的首个有效查询才逐项建立索引', () => {
  const reads: string[] = []
  const rows = [
    listing('BD', 'security'),
    listing('AAA', 'etf'),
    listing('NVDA'),
    listing('ZZZ'),
    listing('AAPL'),
    listing('ABC'),
  ].map((q) => ({
    ...q,
    get name() {
      reads.push(q.symbol)
      return q.name
    },
  }))
  const all = matches(rows, initial, [])
  expect(all.map((q) => q.symbol)).toEqual(['AAPL', 'NVDA', 'ABC', 'ZZZ', 'AAA', 'BD'])
  const orders: Order[] = ['stable', 'code', 'cap', 'gainers', 'losers', 'turnover']
  for (const order of orders)
    expect(matches(rows, { ...initial, order, query: ' \t　' }, [])).toHaveLength(rows.length)
  expect(reads).toEqual([])
  const options = { ...initial, stars: true, query: '模拟' }
  expect(matches(rows, options, [rows[2].id])).toHaveLength(1)
  expect(matches(rows, { ...options, query: 'ｎｖｄａ' }, [rows[2].id])[0]).toBe(rows[2])
  expect(reads).toEqual(['NVDA'])
  expect(rows.map((q) => q.symbol)).toEqual(['BD', 'AAA', 'NVDA', 'ZZZ', 'AAPL', 'ABC'])
})

it('同名币按来源顺序或编号排序，编号比较不读取分类和名称', () => {
  const rows: WorldItem[] = ['31', '3', '16'].map((id) => ({
    ...listing('TWIN', 'crypto'),
    id: 'COINLORE:crypto:C' + id + ':USD',
    market: 'CRYPTO',
    exchange: 'COINLORE',
    get name(): string {
      throw new Error('只按代码与编号排序时不应建立搜索索引')
    },
  }))
  expect(matches(rows, initial, []).map((q) => q.id)).toEqual(rows.map((q) => q.id))
  expect(matches(rows, { ...initial, order: 'code' }, []).map((q) => q.id)).toEqual(
    [rows[1], rows[2], rows[0]].map((q) => q.id),
  )
})

it('全 ID、兼容字符与短代码精确匹配排在部分匹配前，更新后沿用新目录内容', () => {
  const exact = listing('BRK.B')
  const hint = { ...listing('AAPL'), alias: 'BRK.B ' + exact.id }
  const short = { ...listing('ONE'), id: 'short-id' }
  const old = { ...listing('CAT'), alias: '旧分类' }
  const current = { ...old, alias: '新分类' }
  for (const query of ['ｂｒｋ．ｂ', 'ＮＹＳＥ：stock:brk.b：usd', ' brk.   b ']) {
    const found = matches([hint, exact], { ...initial, query }, [])
    expect(found).toEqual([exact, hint])
  }
  expect(matches([short], { ...initial, query: 'SHORT-ID' }, [])[0]).toBe(short)
  expect(matches([old], { ...initial, query: '旧分类' }, [])[0]).toBe(old)
  expect(matches([current], { ...initial, query: '旧分类' }, [])).toHaveLength(0)
  expect(matches([current], { ...initial, query: '新分类' }, [])[0]).toBe(current)
})
