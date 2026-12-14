import { it, expect } from 'vitest'
import { fundNameTheme } from './fundTheme'
import { parseMainland } from './mainland'

function fund(alias: string, type = '15') {
  const code = type === '23' ? '163001' : type === '26' ? '160137' : '159001'
  return parseMainland(
    {
      date: 20261211,
      time: 150000,
      list: [[code, '示例基金', 1, 1, 0, 0, 500, 500, 1, 1, 1, 'EU', type, alias]],
    },
    'sz',
    true,
    Date.parse('2026-12-13T19:00Z'),
  )[0]
}
it.each([
  ['港股通信息技术ETF示例', '电子与信息技术'],
  ['港股通通信ETF示例', '通信与卫星'],
  ['富国货币ETF示例', '货币'],
  ['国货ETF示例', '消费与零售'],
  ['上证券商ETF示例', '证券与保险'],
  ['科创芯片ETF示例', '半导体与芯片'],
  ['科创债ETF示例', '信用与其他债券'],
  ['科创创业人工智能ETF示例', '人工智能与机器人'],
  ['中证500现金流ETF示例', '现金流'],
  ['创业板新能源车ETF示例', '新能源车与电池'],
  ['恒生中国企业ETF示例', '香港市场'],
  ['银行ETF科技', '银行'],
  ['沪深300ＥＴＦ示例', '沪深300'],
  ['XD港股通红利ETF示例', '红利与股息'],
])('reads %s without overwriting exchange product types or prices', (name, theme) => {
  expect(fund(name)).toMatchObject({
    category: 'ETF',
    industry: '跨市场股票 ETF',
    fundTheme: theme,
    quote: { price: 1 },
  })
})
it('keeps LOF read-only, ignores subscription-only funds and does not borrow manager names', () => {
  expect(fund('互联网医疗LOFC', '23')).toMatchObject({
    kind: 'security',
    category: 'LOF',
    fundTheme: '医疗与制药',
  })
  expect(fund('医疗LOF', '26').fundTheme).toBeUndefined()
  for (const name of [
    '货币',
    '医疗LOF',
    '其他ETF黄金',
    '中药ETF联接',
    '中药ETF-LOF',
    '中药ETFETF',
    'ETF半导体',
    '未知ETF示例',
    '金选300C类ETF',
  ])
    expect(fund(name).fundTheme, name).toBeUndefined()
})
it('requires the provider to confirm the listing and actual product kind', () => {
  const row = fund('芯片ETF示例')
  expect(fundNameTheme({ ...row, kind: 'stock' })).toBeUndefined()
  expect(fundNameTheme({ ...row, currency: 'USD' })).toBeUndefined()
  expect(fundNameTheme({ ...row, market: 'HK' })).toBeUndefined()
  expect(fundNameTheme({ ...row, exchange: 'SSE' })).toBeUndefined()
  expect(fundNameTheme({ ...row, id: 'SZSE:etf:159002.SZ:CNY' })).toBeUndefined()
  expect(fundNameTheme({ ...row, alias: undefined, name: row.alias! })).toBeUndefined()
})
