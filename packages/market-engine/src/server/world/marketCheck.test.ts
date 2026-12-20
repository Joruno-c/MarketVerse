import { expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { checkSnapshots, parseSnapshots } from './marketCheck'
const now = Date.parse('2026-12-20T00:00Z')
const us: WorldItem = {
  symbol: 'TEST',
  id: 'NASDAQ:stock:TEST:USD',
  name: 'Example Systems Inc',
  market: 'US',
  exchange: 'NASDAQ',
  ref: 'TEST',
  currency: 'USD',
  sector: '通信',
  kind: 'stock',
  category: '股票',
}
const hk: WorldItem = {
  ...us,
  id: 'HKEX:stock:2356.HK:HKD',
  symbol: '2356.HK',
  ref: '02356',
  market: 'HK',
  exchange: 'HKEX',
  currency: 'HKD',
  isin: 'HK1234567891',
}
function line(i: WorldItem, edit: Partial<Record<number, string>> = {}) {
  const us = i.market === 'US'
  const f = Array<string>(us ? 73 : 78).fill('')
  Object.assign(
    f,
    {
      0: us ? '200' : '100',
      1: 'Example',
      2: us ? i.symbol + '.OQ' : i.ref,
      3: '101.00',
      4: '100.00',
      5: '98.80',
      6: '105',
      30: us ? '2026-12-18 16:05:00' : '2026/12/18 16:08:00',
      31: '1.00',
      32: '1.00',
      33: '102',
      34: '98',
      36: '105',
      37: '10500',
      46: 'Example Systems',
    },
    us ? { 35: 'USD', 56: 'GP' } : { 63: 'GP', 75: 'HKD', 76: '1' },
    edit,
  )
  return 'v_' + (us ? 'us' + i.symbol : 'hk' + i.ref) + '="' + f.join('~') + '";'
}
it('港元和美元延迟价按交易所本地时钟核实，不从资料中拼入涨跌额或市值', () => {
  for (const [i, time] of [
    [us, '21:05'],
    [hk, '08:08'],
  ] as const) {
    const rows = parseSnapshots([i], line(i), now)
    expect(rows).toEqual([
      {
        id: i.id,
        price: 101,
        volume: 105,
        source: expect.stringContaining('延迟快照'),
        mode: 'delayed',
        timestamp: '2026-12-18T' + time + ':00.000Z',
      },
    ])
  }
  const summer = parseSnapshots(
    [us],
    line(us, { 30: '2026-07-01 12:05:00' }),
    Date.parse('2026-07-01T16:10Z'),
  )
  expect(summer[0]?.timestamp).toBe('2026-07-01T16:05:00.000Z')
})
it.each([
  { 0: '100' },
  { 3: '101.000100', 4: '100.000000', 31: '1.000500', 32: '1.00' },
  { 2: 'TEST.N' },
  { 2: 'OTHER.OQ' },
  { 35: 'CAD' },
  { 56: 'ETF' },
  { 3: '0' },
  { 4: '-100' },
  { 5: '97.90' },
  { 6: '0' },
  { 36: '106' },
  { 37: '20000' },
  { 31: '8' },
  { 32: '0.1' },
  { 32: '-1' },
  { 46: 'Reused Ticker Inc' },
  { 30: '2026-12-17 16:00:00' },
  { 30: '2026-12-18 16:30:00' },
  { 30: '2026-12-18 08:30:00' },
])('冲突、越界或缺少证据时保留美股缺价 %j', (change) => {
  expect(parseSnapshots([us], line(us, change), now)).toEqual([])
})
it('允许可由报价精度解释的变化，但不据此推算涨跌幅', () => {
  const text = line(us, {
    3: '2.31',
    4: '2.35',
    5: '2.30',
    31: '-0.04',
    32: '-1.49',
    33: '2.38',
    34: '2.26',
    37: '243',
  })
  expect(parseSnapshots([us], text, now)[0]).toMatchObject({ price: 2.31 })
  expect(parseSnapshots([us], text, now)[0].change).toBeUndefined()
})
it('美股提前收市、未来快照和港股错币种、暂停标记、重复记录均不进入价格', () => {
  expect(parseSnapshots([us], line(us), Date.parse('2026-12-18T21:04Z'))).toEqual([])
  expect(
    parseSnapshots([us], line(us, { 30: '2026-11-27 15:00:00' }), Date.parse('2026-11-27T22:00Z')),
  ).toEqual([])
  for (const input of [
    line(hk, { 75: 'CNY' }),
    line(hk, { 76: '2' }),
    line(hk, { 2: '02357' }),
    line(hk) + '\n' + line(hk),
    'message=alert(1)',
    line(hk, { 30: '2026/12/18 16:13:00' }),
  ])
    expect(parseSnapshots([hk], input, now)).toEqual([])
})
it('交易所、授权或同日零成交不符时不发出批量请求', async () => {
  const request = vi.fn<typeof fetch>()
  const none = {
    ...hk,
    hkIndication: { source: 'AlphaDojo', basis: 'noVolume', price: 100, date: '2026-12-18' },
  } as const
  await expect(checkSnapshots('HK', 7, [hk], { now, request })).rejects.toMatchObject({
    code: 'unconfigured',
  })
  const result = await checkSnapshots(
    'HK',
    7,
    [us, none, { ...hk, isin: undefined }, { ...hk, ref: '01230' }],
    { now, request, tencent: true },
  )
  expect(result.rows).toEqual([])
  expect(request).not.toHaveBeenCalled()
})
it('限流前已核实的部分可保留，停下后不再请求下一批或使用个人密钥', async () => {
  const targets = Array.from({ length: 102 }, (_, n) => ({
    ...us,
    symbol: 'T' + n,
    ref: 'T' + n,
    id: 'NASDAQ:stock:T' + n + ':USD',
  }))
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(line(targets[2])))
    .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'Retry-After': '3' } }))
  const data = await checkSnapshots('US', 9, targets, {
    now,
    request,
    tencent: true,
    eod: 'synthetic-example',
  })
  expect(data).toMatchObject({
    eligible: 102,
    attempted: 50,
    partial: true,
    rows: [{ id: targets[2].id }],
  })
  expect(request).toHaveBeenCalledTimes(2)
  const [url, init] = request.mock.calls[0]
  expect(String(url)).toBe(
    'https://qt.gtimg.cn/q=' +
      targets
        .slice(0, 50)
        .map((i) => 'us' + i.symbol)
        .join(','),
  )
  expect(init?.redirect).toBe('error')
  expect(init?.headers).toBeUndefined()
})
