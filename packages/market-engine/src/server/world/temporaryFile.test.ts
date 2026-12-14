import { expect, it } from 'vitest'
import { parseQuoteFile, quoteColumns } from './quoteFile'
import { investable } from '../../instruments'

const now = Date.parse('2026-12-14T00:00:00Z')
function row(symbol: string, kind: string, code = symbol) {
  const data = [
    'HK',
    'HKEX:' + kind + ':' + code + ':HKD',
    symbol,
    '示例柜台',
    '主板',
    '股票',
    '金融',
    '',
    '',
    '12.35',
    '1.5',
    '100',
    '1235',
    '',
    '2026-12-11T08:00:00Z',
    '本机模拟',
  ]
  return new TextEncoder().encode(quoteColumns + '\n' + data.join(','))
}
it.each(['stock', 'etf', 'security'])(
  '本机旧名单中 %s 类型的临时柜台可读，但不能自动记账',
  (kind) => {
    const one = parseQuoteFile(row('8551.HK', kind), 'HK', now).items[0]
    expect(one).toMatchObject({
      kind: 'security',
      category: '临时柜台',
      id: 'HKEX:' + kind + ':8551.HK:HKD',
    })
    expect(one.quote?.price).toBe(12.35)
    expect(investable(one)).toBe(false)
  },
)
it('本机非临时柜台保持可用，临时柜台仍核对代码', () => {
  expect(investable(parseQuoteFile(row('8550.HK', 'stock'), 'HK', now).items[0])).toBe(true)
  expect(() => parseQuoteFile(row('8551.HK', 'stock', '8550.HK'), 'HK', now)).toThrow()
})

it.each(['7200.HK', '7300.HK', '7500.HK', '7709.HK', '6228.HK'])(
  '本机旧名单中的 %s 只能作为只读证券',
  (symbol) => {
    for (const kind of ['stock', 'etf']) {
      const one = parseQuoteFile(row(symbol, kind), 'HK', now).items[0]
      expect(one).toMatchObject({
        kind: 'security',
        category: '只读证券',
        id: 'HKEX:' + kind + ':' + symbol + ':HKD',
      })
      expect(investable(one)).toBe(false)
      expect(one.quote?.price).toBe(12.35)
    }
  },
)
it.each(['7401.HK', '7601.HK'])('%s 不因相邻产品号段失去股票身份', (symbol) => {
  expect(investable(parseQuoteFile(row(symbol, 'stock'), 'HK', now).items[0])).toBe(true)
})

it('本机文件仍拒绝不规范的五位前导零代码', () => {
  expect(() => parseQuoteFile(row('07300.HK', 'stock'), 'HK', now)).toThrow()
})
