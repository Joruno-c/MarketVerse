import { it, expect } from 'vitest'
import { plaque } from './plaque'

it.each([
  ['600000.SH', '浦发银行', '浦发', '600000'],
  ['600007.SH', '中国国贸', '国贸', '600007'],
  ['0039.HK', 'The Sample Company Holdings Ltd', 'SA', '0039'],
  ['0001.HK', 'CK Hutchison Holdings Limited', 'CH', '0001'],
  ['09560.HK', '中华精选', '中华', '09560'],
  ['920000.BJ', '中州建设', '中州', '920000'],
  ['TEST', '测试公司', 'TEST', undefined],
  ['APRT', '测试公司', 'APRT', undefined],
  ['BRK.B', 'Berkshire Hathaway', 'BRK.B', undefined],
  ['', '', '?', undefined],
] as const)('保留各地代码与本地简称 %s', (symbol, name, label, code) => {
  const tile = plaque(symbol, name, 821)
  expect(tile.label).toBe(label)
  expect(tile.code).toBe(code)
  expect(tile).toEqual(plaque(symbol, name, 821))
})
it('同名基金使用完整代码，保留前导零', () => {
  const a = plaque('159000.SZ', '科技ETF', 13)
  const b = plaque('159001.SZ', '科技ETF', 13)
  expect(a.label).toBe(b.label)
  expect(a.code).not.toBe(b.code)
})
