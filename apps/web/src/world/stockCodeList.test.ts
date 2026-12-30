import { expect, it } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { checkGuideGroup, localGroupPreview } from './stockCodeList'

function item(
  symbol: string,
  market: WorldItem['market'] = 'US',
  exchange = 'NYSE',
  currency: WorldItem['currency'] = 'USD',
): WorldItem {
  return {
    id: [exchange, 'stock', symbol, currency].join(':'),
    symbol,
    market,
    exchange,
    currency,
    ref: symbol,
    name: '测试公司 ' + symbol,
    kind: 'stock',
    sector: '工业',
    category: '股票',
  }
}
const apple = item('AAPL'),
  a = item('BRK.A'),
  b = item('BRK.B')
const us = localGroupPreview([
  a,
  b,
  apple,
  item('DJI'),
  { ...item('EXA'), usNonCommon: 'preferred' },
])

it('Dottie 清单再次核对所有代码和柜台，任一项变化不允许只添加其中几只', () => {
  const known = [apple, b]
  const match = us('AAPL BRK.B', [])
  expect(checkGuideGroup(known, match)).toEqual({ items: known })
  for (const wrong of [
    [apple],
    [b, apple],
    [apple, a],
    [apple, { ...b, exchange: 'NASDAQ' }],
    [apple, { ...b, id: 'NYSE:stock:BRK.A:USD' }],
    [apple, { ...b, currency: 'HKD' as const }],
    [apple, { ...b, kind: 'security' as const }],
    [apple, { ...b, market: 'CN' as const }],
  ])
    expect(checkGuideGroup(wrong, match).error).toContain('挂牌')
  expect(checkGuideGroup(known, us('AAPL EXA', [])).error).toContain('第 2 个')
  expect(checkGuideGroup(known, undefined).error).toContain('挂牌')
})

it('本地核对保持输入顺序，区分股类和精确代码', () => {
  expect(us('　ｂｒｋ－ｂ，ａａｐｌ、BRK.A', [])).toEqual({ items: [b, apple, a] })
  expect(us('AAPL \r\nBRK-B\t ', [a])).toEqual({ items: [apple, b] })
  expect(us('Brk.b', [])).toBeUndefined()
  expect(us('  AAPL  ', [a])).toBeUndefined()
  expect(us('AAPL BRK', [])?.error).toContain('第 2 个代码')
  expect(us('BRK.B BRK-B', [])?.error).toContain('重复')
  expect(us('BRK.B AAPL', [apple])?.error).toContain('重复')
  expect(us('AAPL, AAPL, AAPL, AAPL', [a, b])?.error).toContain('最多选 5 只')
  expect(us('AAPL,', [])?.error).toBeTruthy()
  expect(us('AAPL MSFT'.repeat(22), [])?.error).toContain('太长')
})

it('按本机目录区分沪、深、北，拒绝冲突后缀，不拿相似串补齐', () => {
  const sh = item('600519.SH', 'CN', 'SSE', 'CNY'),
    sz = item('000001.SZ', 'CN', 'SZSE', 'CNY'),
    bj = item('920001.BJ', 'CN', 'BSE', 'CNY')
  const cn = localGroupPreview([sh, sz, bj])
  for (const input of [
    '600519 000001 920001',
    'SH600519，sz000001；BJ920001',
    '600519.sh、000001.sz 920001.bj',
  ])
    expect(cn(input, [])).toEqual({ items: [sh, sz, bj] })
  for (const input of [
    '600519 000001.SH',
    '000001 519',
    '600519 bj000001',
    'sh600519.sz 000001',
    '600519,0700.HK',
  ])
    expect(cn(input, [])?.error, input).toContain('无法查价')
})

it('港币及人民币柜台只指向各自可核对的证券', () => {
  const hk = item('0700.HK', 'HK', 'HKEX', 'HKD'),
    rmb = item('80700.HK', 'HK', 'HKEX', 'CNY')
  const check = localGroupPreview([hk, rmb])
  for (const code of ['700', '0700', '00700', '0700.HK', 'HK00700']) {
    expect(check(code + '；80700', []), code).toEqual({ items: [hk, rmb] })
    expect(check(code + '；0700.HK', [])?.error).toContain('重复')
  }
  expect(localGroupPreview([hk])('700 80700', [])?.error).toContain('第 2 个代码')
  expect(check('80700 080700', [])?.error).toContain('第 2 个代码')
})

it('指数、受限股和多个交易所重名的代码都不能静默加入，也不接收额外的表格字段', () => {
  const ambiguous = localGroupPreview([a, b, item('BRK-B', 'US', 'NASDAQ')])
  expect(ambiguous('BRK.A BRK.B', [])?.error).toContain('多条挂牌')
  for (const code of [
    'DJI',
    'EXA',
    'BRK',
    'AAPL:USD',
    '123',
    '750.33',
    'https://invalid.local',
    '苹果',
    '%41APL',
    'AＡPŁ',
  ]) {
    const result = us('BRK-A;' + code, [])
    expect(result?.error, code).toContain('无法查价')
    expect(result?.items).toBeUndefined()
  }
})
