import { describe, it, expect, vi } from 'vitest'
import { readPhoneDirectory as load } from './phoneDirectory'

const at = Date.parse('2026-12-18T21:30:00Z')
const signal = new AbortController().signal
const head =
  'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares'
const us = (...rows: string[]) =>
  [head, ...rows, 'File Creation Time: 1218202616:15|||||||||||'].join('\r\n')
const stock = (s: string, name = 'Example Co. Common Stock') =>
  'Y|' + s + '|' + name + '|Q|Q|N|100|N|N||' + s + '|N'
const hkHead =
  'symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,cik,lei,delisted'
function hkRow(code: string, currency = 'HKD', name = 'Sample Limited') {
  const row = Array<string>(24).fill('')
  Object.assign(row, {
    0: code + '.HK',
    1: name,
    2: '"first line\n8999.HK,summary only"',
    3: currency,
    7: 'HKG',
    8: 'XHKG',
    23: 'False',
  })
  return row.join(',')
}
const cn = (code: string, zwjc = '示例', category = 'A股') => ({ code, zwjc, category })

describe('手机按需股票目录与桌面共用挂牌规则', () => {
  it('只接收带身份列、完整尾标及时效正常的美股目录', async () => {
    const text = us(stock('DALE'))
    expect((await load('US', text, at, signal)).get('usDALE')).toMatchObject({
      id: 'NASDAQ:stock:DALE:USD',
      currency: 'USD',
    })
    for (const bad of [
      text.replace('Financial Status', ''),
      text.replace('1218202616:15', '1105202616:15'),
      text.replace('1218202616:15', '1218202619:15'),
      text.replace('1218202616:15', '0230202616:15'),
      text.split('File Creation')[0],
    ])
      await expect(load('US', bad, at, signal)).rejects.toMatchObject({ code: 'offline' })
  })
  it('拒绝测试、非普通股、保留指数代码、未知交易所和重用代码', async () => {
    const rows = await load(
      'US',
      us(
        stock('DALE'),
        stock('NQNO').replace(/^Y/, 'N'),
        stock('TEST').replace('|100|N|', '|100|Y|'),
        stock('FUND').replace('|Q|Q|N|', '|Q|Q|Y|'),
        stock('TAGS', 'Example Warrants'),
        stock('BCX'),
        stock('IXIC'),
        stock('UNKNOWN').replace('|Q|Q|', '|X|Q|'),
        stock('DUAL.A'),
        stock('DUAL-A'),
        stock('MIX'),
        stock('MIX').replace(/^Y/, 'N'),
        stock('OK.B').replace('|Q|Q|', '|N| |'),
      ),
      at,
      signal,
    )
    expect([...rows.keys()]).toEqual(['usDALE', 'usOK.B'])
    expect(rows.get('usOK.B')?.exchange).toBe('NYSE')
  })
  it('港股多行引号字段不是新柜台，重复、退市、错误或非港元柜台不展示', async () => {
    const hk = [
      hkHead,
      hkRow('0123', 'HKD', '"Sample, Limited"'),
      hkRow('1000', 'USD'),
      hkRow('0000'),
      hkRow('0222', 'CNY'),
      hkRow('81234'),
      hkRow('4888'),
      hkRow('4888').replace('False', 'True'),
      hkRow('4999').replace('XHKG', 'XNYS'),
      hkRow('9900', 'HKD', 'Example REIT'),
      hkRow('1234', 'HKD', 'Example-DR'),
      hkRow('9876') + ',bad',
      hkRow('3312').replace('False', 'True'),
    ]
    const rows = await load('HK', hk.join('\r\n'), at, signal)
    expect([...rows.keys()]).toEqual(['hk00123'])
    expect(rows.get('hk00123')).toMatchObject({
      name: 'Sample, Limited',
      currency: 'HKD',
      exchange: 'HKEX',
    })
    await expect(
      load('HK', hk.join('\n').replace('currency', 'unit'), at, signal),
    ).rejects.toMatchObject({ code: 'offline' })
  })
  it('沪深北三地不可互换，过滤退市、异常字符和重复代码', async () => {
    const stockList = [
      cn('688100'),
      cn('300123'),
      cn('920001'),
      cn('600100'),
      cn('600100', '天际退'),
      cn('000003', '退市示例'),
      cn('000004', '坏\u200b代码'),
      cn('000005', '某基金', '基金'),
      cn('00123'),
      cn('987654'),
      null,
    ]
    const rows = await load('CN', JSON.stringify({ stockList }), at, signal)
    expect([...rows.keys()]).toEqual(['sh688100', 'sz300123', 'bj920001'])
    expect(rows.get('bj920001')).toMatchObject({
      symbol: '920001.BJ',
      exchange: 'BSE',
      currency: 'CNY',
    })
    await expect(load('CN', '{"stockList":{}}', at, signal)).rejects.toBeDefined()
  })
  it('中断解析不返回半份名单，超长和异常时间不进入解析', async () => {
    const stop = new AbortController()
    const now = vi.spyOn(performance, 'now')
    let ms = 0
    now.mockImplementation(() => (ms += 7))
    try {
      const task = load('US', us(stock('DALE')), at, stop.signal)
      stop.abort()
      await expect(task).rejects.toMatchObject({ name: 'AbortError' })
    } finally {
      now.mockRestore()
    }
    await expect(load('CN', '{', at, stop.signal)).rejects.toMatchObject({ name: 'AbortError' })
    await expect(load('HK', ' '.repeat(8388609), at, signal)).rejects.toMatchObject({
      code: 'offline',
    })
    await expect(load('US', us(stock('TEST')), NaN, signal)).rejects.toMatchObject({
      code: 'offline',
    })
  })
})
