import { describe, it, expect } from 'vitest'
import type { Instrument } from '@marketverse/shared'
import { fetchCorporate } from './index'
import { filedCapital } from './sec'
import { issuerCapital } from './quotelinks'
import { szseCount, szseFundCount } from './mainland'
import { automaticTurnover } from '../../turnover'
import { quotes } from '../../demo'

const now = Date.parse('2026-12-13T16:00Z')
const stamp = Date.parse('2026-12-11T16:00Z')
const apple: Instrument = {
  ...quotes.find((q) => q.symbol === 'AAPL')!,
  category: '科技',
  kind: 'stock',
}
const cn: Instrument = {
  ...apple,
  market: 'CN',
  symbol: '600519.SH',
  exchange: 'SSE',
  id: 'SSE:stock:600519.SH:CNY',
  currency: 'CNY',
}
const hk: Instrument = {
  ...apple,
  market: 'HK',
  symbol: '0700.HK',
  exchange: 'HKEX',
  id: 'HKEX:stock:0700.HK:HKD',
  currency: 'HKD',
}
const get =
  (body: unknown): typeof fetch =>
  async () =>
    Response.json(body)
const feed = (q: Instrument, timestamp = stamp) => ({
  ...quotes[0],
  ...q,
  mode: 'delayed' as const,
  source: '测试行情',
  timestamp: new Date(timestamp).toISOString(),
})

describe('股本快照和换手率', () => {
  it('Quotelinks 仅取与代码对应的历史发行人披露股数', () => {
    const raw = {
      symbol: 'ABC-B',
      tickers: [{ symbol: 'ABC-B' }],
      cik: 123456,
      shares_outstanding: { date: '2026-12-01', value: 123000 },
    }
    expect(issuerCapital(raw, 'ABC-B', now)).toMatchObject({
      date: '2026-12-01',
      total: 123000,
      asOf: 'filing',
      unit: '股',
    })
    expect(issuerCapital(raw, 'ABC-A', now)).toBeUndefined()
    expect(issuerCapital({ ...raw, tickers: [] }, 'ABC-B', now)).toBeUndefined()
    expect(issuerCapital(raw, 'ABC-B', Date.parse('2026-11-30'))).toBeUndefined()
    expect(
      issuerCapital(
        { ...raw, shares_outstanding: { date: '2026-12-01', value: 1.1 } },
        'ABC-B',
        now,
      ),
    ).toBeUndefined()
  })
  it('深交所 A 股报表按亿股保留两位小数，校验名称、代码、精度、日期', async () => {
    const metadata = {
      catalogid: '1110',
      tabkey: 'tab1',
      subname: '2026-12-11 ',
      name: 'A股列表',
      recordcount: 1,
      cols: { agdm: 'A股代码', agzgb: 'A股总股本<br>（亿股）', agltgb: 'A股流通股本<br>（亿股）' },
    }
    const data = [{ agdm: '000001', agzgb: '1,100.80', agltgb: '93.44' }]
    const page = { metadata, data }
    const q = { ...cn, symbol: '000001.SZ', exchange: 'SZSE' }
    const result = await fetchCorporate(q, { now, request: get([page]) })
    expect(result.capital).toMatchObject({
      unit: '股',
      asOf: 'report',
      total: 110080000000,
      float: 9344000000,
      precision: 1000000,
      date: '2026-12-11',
    })
    expect(automaticTurnover(feed(q), result, now)).toBeUndefined()
    expect(szseCount([page], '000002', now)).toBeUndefined()
    expect(
      szseCount([{ metadata: { ...metadata, cols: {} }, data }], '000001', now),
    ).toBeUndefined()
    expect(
      szseCount([{ metadata, data: [{ ...data[0], agzgb: '90.00' }] }], '000001', now),
    ).toBeUndefined()
    expect(
      szseCount([{ metadata, data: [{ ...data[0], agzgb: '100.0' }] }], '000001', now),
    ).toBeUndefined()
    expect(szseCount([page], '000001', Date.parse('2025-12-01'))).toBeUndefined()
  })
  it('按市场限定上游，手数换股，待实施分红不进入可选记录', async () => {
    const paths: string[] = []
    const request: typeof fetch = async (url) => {
      const u = new URL(String(url))
      paths.push(decodeURIComponent(u.search))
      if (u.hostname === 'push2delay.eastmoney.com')
        return Response.json({
          rc: 0,
          data: {
            f57: '600519',
            f84: 3000000,
            f85: 2000000,
            f47: 137,
            f86: Date.parse('2026-12-11T08:01Z') / 1000,
            f168: 0.69,
          },
        })
      const row = {
        SECUCODE: '600519.SH',
        SECURITY_CODE: '600519',
        EX_DIVIDEND_DATE: '2026-12-21 00:00:00',
        PRETAX_BONUS_RMB: 280.2423,
        ASSIGN_PROGRESS: '实施分配',
      }
      return Response.json({
        success: true,
        result: {
          data: [
            row,
            { ...row, EX_DIVIDEND_DATE: '2026-12-25', ASSIGN_PROGRESS: '董事会预案' },
            { ...row, EX_DIVIDEND_DATE: '2026-12-22', NOTICE_DATE: '2026-12-15' },
            { ...row, EX_DIVIDEND_DATE: '2026-12-23', EQUITY_RECORD_DATE: '2026-02-29' },
            { ...row, SECUCODE: '600001.SH' },
          ],
        },
      })
    }
    const result = await fetchCorporate(cn, { now, request, eastmoney: true })
    expect(paths.some((p) => p.includes('secid=1.600519'))).toBe(true)
    expect(result.capital?.activity?.volume).toBe(13700)
    expect(result.dividends).toEqual([
      { exDate: '2026-12-21', perUnit: '28.02423', currency: 'CNY' },
    ])
    const q = feed(cn)
    expect(automaticTurnover(q, result, now)?.rate).toBe(13700 / 2000000)
    expect(automaticTurnover({ ...q, id: 'other' }, result, now)).toBeUndefined()
    expect(automaticTurnover({ ...q, mode: 'demo' }, result, now)).toBeUndefined()
    expect(automaticTurnover(q, result, Date.parse('2026-12-14T04:00Z'))).toBeUndefined()
    result.capital!.activity!.percentage = 68.5
    expect(automaticTurnover(q, result, now)).toBeUndefined()
  })
  it('深市 ETF 以列标题的份额日期、万份精度为准，不信任返回的网页链接', async () => {
    const q: Instrument = {
      ...cn,
      symbol: '159915.SZ',
      kind: 'etf',
      exchange: 'SZSE',
      id: 'SZSE:etf:159915.SZ:CNY',
    }
    const sys_key =
      "<a href='http://www.szse.cn/market/trend/index.html?code=159915'><u>159915</u></a>"
    const title =
      "当前规模<br>（万份）<span class='tip'><span class='tipTxt'><i></i>更新时间说明</span></span><br>（2026-12-10）"
    const view = (dqgm = title, patch = {}) => [
      {
        metadata: {
          catalogid: '1945',
          tabkey: 'tab1',
          name: 'ETF列表',
          subname: '2026-12-11',
          recordcount: 1,
          cols: { sys_key: '证券代码', dqgm },
        },
        data: [{ sys_key, dqgm: '1,234,560.23', ...patch }],
      },
    ]
    const calls: string[] = []
    const request: typeof fetch = async (url) => {
      calls.push(String(url))
      return Response.json(view())
    }
    const d = await fetchCorporate(q, { now, request })
    expect(calls).toEqual([
      'https://www.szse.cn/api/report/ShowReport/data?SHOWTYPE=JSON&CATALOGID=1945&TABKEY=tab1&txtQueryKeyAndJC=159915',
    ])
    expect(d.capital).toEqual({
      total: 12345602300,
      date: '2026-12-10',
      asOf: 'report',
      unit: '份',
      precision: 100,
      source: { provider: '深圳证券交易所', href: 'https://www.szse.cn/' },
    })
    expect(automaticTurnover(feed(q), d, now)).toBeUndefined()
    expect(szseFundCount(view(), '159916', now)).toBeUndefined()
    expect(szseFundCount(view(), '159915', Date.parse('2026-12-10'))).toBeUndefined()
    for (const bad of [
      view(title.replace('万份', '万元')),
      view(title.replace('12-10', '12-12')),
      view(title.replace('12-10', '02-29')),
      view(title, { sys_key: sys_key.replace('159915', '159900') }),
      view(title, { sys_key: sys_key.replace('www.szse.cn', 'invalid.example') }),
      view(title, { dqgm: '16.012' }),
      view(title, { dqgm: '0.00' }),
      view(title, { dqgm: '12,23.00' }),
      [...view(), ...view()],
    ])
      expect(szseFundCount(bad, '159915', now)).toBeUndefined()
    await fetchCorporate({ ...q, exchange: 'SSE', symbol: '510300.SH' }, { now, request })
    expect(calls).toHaveLength(1)
  })
  it('缺失、超期、报价不符和单位不明时不画换手率', async () => {
    const check = async (delta: object) => {
      const request = get({
        rc: 0,
        data: {
          f57: 'AAPL',
          f84: 5000,
          f85: 4000,
          f86: stamp / 1000,
          f47: 10,
          f168: 0.25,
          ...delta,
        },
      })
      const result = await fetchCorporate(apple, { now: stamp, request, eastmoney: true })
      return automaticTurnover(feed(apple), result, stamp)
    }
    expect((await check({}))?.rate).toBe(0.0025)
    for (const patch of [
      { f57: 'APPL' },
      { f84: 0 },
      { f85: 5001 },
      { f85: 4000.1 },
      { f86: (stamp - 7200000) / 1000 },
      { f47: 10.5 },
      { f168: 25 },
      { f168: undefined },
      { f86: stamp / 1000 + 70 },
    ]) {
      expect(await check(patch)).toBeUndefined()
    }
  })
  it('美股 ETF 使用独立份额，科创板按股数，港股代码补齐五位', async () => {
    const etf: Instrument = {
      ...apple,
      kind: 'etf',
      exchange: 'ARCA',
      symbol: 'SPY',
      id: 'ARCA:etf:SPY:USD',
    }
    const f = Array(72).fill('')
    Object.assign(f, {
      2: 'SPY.AM',
      6: '100',
      30: '2026-12-11 16:08:00',
      35: 'USD',
      56: 'GP-ETF',
      71: '1000000',
    })
    const request: typeof fetch = async () => new Response('v_usSPY="' + f.join('~') + '";')
    const result = await fetchCorporate(etf, { now, tencent: true, request })
    expect(result.capital?.activity?.timestamp).toBe('2026-12-11T21:08:00.000Z')
    expect(automaticTurnover(feed(etf), result, now)).toMatchObject({
      basis: 'total',
      rate: 0.0001,
      shares: 1000000,
    })
    const star = { ...cn, symbol: '688981.SH' }
    const s = Array(83).fill('')
    Object.assign(s, {
      2: '688981',
      6: '64200428',
      30: '20261211161500',
      38: '3.21',
      61: 'GP-A-KCB',
      72: '2000593909',
      73: '8562476876',
      82: 'CNY',
    })
    const starData = await fetchCorporate(star, {
      now,
      tencent: true,
      request: async () => new Response('v_sh688981="' + s.join('~') + '";'),
    })
    expect(automaticTurnover(feed(star), starData, now)?.volume).toBe(64200428)
    const urls: string[] = []
    const capture: typeof fetch = async (url) => {
      urls.push(String(url))
      return new Response('')
    }
    await fetchCorporate(hk, { now, request: capture, eastmoney: true, tencent: true })
    expect(urls.some((u) => u.includes('116.00700'))).toBe(true)
    expect(urls.some((u) => u.endsWith('hk00700'))).toBe(true)
  })
  it('披露和资料更新时间不会当成交易日，拒绝同日冲突的股本事实', async () => {
    const raw = {
      taxonomy: 'dei',
      cik: 320193,
      tag: 'EntityCommonStockSharesOutstanding',
      units: { shares: [{ filed: '2026-10-20', end: '2026-10-01', val: 120 }] },
    }
    expect(filedCapital(raw, 320193, now)).toMatchObject({ total: 120, asOf: 'filing' })
    raw.units.shares.push({ ...raw.units.shares[0], val: 119 })
    expect(filedCapital(raw, 320193, now)).toBeUndefined()
    const result = await fetchCorporate(apple, {
      now,
      request: get({
        'General::Code': 'AAPL',
        'General::UpdatedAt': '2026-12-11',
        'SharesStats::SharesOutstanding': 14500000000,
      }),
    })
    expect(result.capital?.asOf).toBe('updated')
    expect(automaticTurnover(feed(apple), result, now)).toBeUndefined()
  })
})

describe('公告解析、来源隔离与缺失', () => {
  it('无密钥美股分红来源保留署名，跳过预测和未注明的币种', async () => {
    const raw = {
      symbol: 'SPY',
      type: 'etf',
      as_of: '2026-12-13',
      dividend: {
        last_payment: { amount: 1.889, ex_date: '2026-09-18', pay_date: '2026-10-30' },
        next_ex_date: '2026-12-18',
        next_pay_date: '2027-01-29',
        next_dividend: { amount: 1.889, ex_date: '2026-12-18', pay_date: '2027-01-29' },
      },
      attribution: { source: 'SmarterDividends', source_url: 'https://smarterdividends.com' },
    }
    const q: Instrument = { ...apple, symbol: 'SPY', kind: 'etf', exchange: 'ARCA' }
    const result = await fetchCorporate(q, { now, request: get(raw) })
    expect(result.dividends).toEqual([
      { exDate: '2026-09-18', payDate: '2026-10-30', perUnit: '1.889' },
    ])
    expect(result.dividendSource?.provider).toBe('SmarterDividends')
    expect(result.dividendPreview).toEqual({ exDate: '2026-12-18', payDate: '2027-01-29' })
    for (const patch of [
      { next_ex_date: '2026-12-25' },
      { next_pay_date: '2026-12-28' },
      { next_ex_date: '2026-12-01', next_dividend: { ex_date: '2026-12-01' } },
      {
        next_pay_date: '2026-12-01',
        next_dividend: { ex_date: '2026-12-18', pay_date: '2026-12-01' },
      },
    ]) {
      const d = await fetchCorporate(q, {
        now,
        request: get({ ...raw, dividend: { ...raw.dividend, ...patch } }),
      })
      expect(d.dividendPreview).toBeUndefined()
      expect(d.dividends).toEqual(result.dividends)
    }
    expect(
      (await fetchCorporate(q, { now, request: get({ ...raw, symbol: 'WRONG' }) })).dividends,
    ).toHaveLength(0)
  })
  it('未选择东方财富时不访问，选择后核对美股类别、交易所、ADR 和港股币种', async () => {
    const r = {
      SECURITY_CODE: 'TSM',
      SECUCODE: 'TSM.N',
      ASSIGN_TYPE: 'Cash',
      PLAN_EXPLAIN: '每1份ADR派1.085439美元股息',
      EX_DIVIDEND_DATE: '2026-12-10 00:00:00',
      BONUS_PAY_DATE: '2027-01-07 00:00:00',
    }
    const q = { ...apple, symbol: 'TSM', exchange: 'NYSE' }
    const calls: string[] = []
    const request: typeof fetch = async (url) => {
      calls.push(String(url))
      return Response.json({
        success: true,
        result: {
          data: [
            r,
            { ...r, SECUCODE: 'TSM.O', PLAN_EXPLAIN: '每1股派5美元股息' },
            { ...r, PLAN_EXPLAIN: '每1份派5美元股息' },
          ],
        },
      })
    }
    await fetchCorporate(q, { now, request })
    expect(calls.sort()).toEqual([
      'https://api.quotelinks.com/v1/company/TSM',
      'https://smarterdividends.com/api/v1/stocks/TSM',
    ])
    calls.length = 0
    const data = await fetchCorporate(q, { now, request, eastmoney: true })
    expect(calls).toHaveLength(3)
    expect(data.dividends).toHaveLength(1)
    expect(data.dividends[0]).toMatchObject({
      perUnit: '1.085439',
      currency: 'USD',
      adr: true,
      payDate: '2027-01-07',
    })
    const quote = { ...hk, symbol: '0005.HK' }
    const news = {
      SECURITY_CODE: '00005',
      SECUCODE: '00005.HK',
      IS_BFP: '0',
      EX_DIVIDEND_DATE: '2026/11/05',
      DIVIDEND_DATE: '2026/12/17',
      PLAN_EXPLAIN: '每股派美元0.1元,每股派港元0.783194元',
    }
    const result = await fetchCorporate(quote, {
      now,
      eastmoney: true,
      request: get({
        success: true,
        result: {
          data: [
            news,
            { ...news, EX_DIVIDEND_DATE: '2026/12/16' },
            { ...news, EX_DIVIDEND_DATE: '2026/12/11', NOTICE_DATE: '2026/02/29' },
            { ...news, EX_DIVIDEND_DATE: '2026/11/23', EQUITY_RECORD_DATE: '2026/12/20' },
          ],
        },
      }),
    })
    expect(result.dividends).toHaveLength(1)
    expect(result.dividends[0]).toMatchObject({
      currency: 'USD',
      perUnit: '0.1',
      alternate: true,
      payDate: '2026-12-17',
    })
  })
  it('只使用授权源的未复权金额和派息币种，隐藏冲突日和错误消息', async () => {
    const key = 'local-only'
    const paths: string[] = []
    const capture: typeof fetch = async (url) => {
      paths.push(String(url))
      if (!String(url).includes('/div/')) throw new Error(key)
      const row = { date: '2026-08-03', unadjustedValue: '3.210', value: 0.51, currency: 'HKD' }
      return Response.json([
        row,
        row,
        { ...row, date: '2026-02-31' },
        { ...row, date: '2026-08-04' },
        { ...row, date: '2026-08-04', unadjustedValue: 8 },
        { ...row, date: '2026-08-07', currency: 'EUR' },
      ])
    }
    const disabled = await fetchCorporate(hk, { now, request: capture, eod: key })
    expect(disabled.dividends).toEqual([])
    expect(paths).toHaveLength(0)
    const result = await fetchCorporate(hk, { now, request: capture, eod: key, corporateEod: true })
    expect(paths.some((u) => u.includes('/div/0700.HK?'))).toBe(true)
    expect(result.dividends).toEqual([{ exDate: '2026-08-03', currency: 'HKD', perUnit: '3.21' }])
    expect(result.notes.join('')).toContain('多笔')
    expect(JSON.stringify(result)).not.toContain(key)
    await expect(
      fetchCorporate(
        { ...hk, symbol: '..%2f' },
        { now, request: capture, eod: key, corporateEod: true },
      ),
    ).rejects.toThrow()
    expect(paths).toHaveLength(2)
  })
  it('同日冲突不会被后备资料覆盖。拒绝日期矛盾或尚未公告的远期记录', async () => {
    const q: Instrument = {
      ...apple,
      kind: 'etf',
      symbol: 'VTI',
      exchange: 'ARCA',
      id: 'ARCA:etf:VTI:USD',
    }
    const row = {
      date: '2026-12-01',
      paymentDate: '2026-12-14',
      recordDate: '2026-12-01',
      declarationDate: '2026-11-20',
      currency: 'USD',
      unadjustedValue: '0.5',
    }
    const calls: string[] = []
    const request: typeof fetch = async (url) => {
      calls.push(String(url))
      return Response.json([row, { ...row, unadjustedValue: '1.21' }])
    }
    const d = await fetchCorporate(q, { now, request })
    expect(d.dividends).toHaveLength(0)
    expect(d.notes.join('')).toContain('多笔')
    expect(calls).toHaveLength(1)
    const future = {
      ...row,
      date: '2026-12-21',
      recordDate: '2026-12-21',
      paymentDate: '2026-12-29',
    }
    const filtered = await fetchCorporate(q, {
      now,
      request: get([
        { ...row, recordDate: '2026-12-15' },
        { ...row, recordDate: '2026-11-10' },
        { ...row, recordDate: '2026-02-29' },
        { ...row, declarationDate: '2026-02-30' },
        { ...future, declarationDate: undefined },
        { ...future, declarationDate: '2026-12-14' },
        row,
      ]),
    })
    expect(filtered.dividends.map((r) => r.exDate)).toEqual(['2026-12-01'])
  })
  it('仅匹配有日期的现金派息，不执行页面脚本，不将每十份当成每份', async () => {
    const fields = (line: string[]) =>
      '<tr>' + line.map((t) => '<td>' + t + '</td>').join('') + '</tr>'
    const fund =
      '<title>指数(510300)基金分红</title>每10份分红' +
      fields(['2026年', '2026-01-16', '2026-01-19', '每10份派现金1.2300元', '2026-01-27'])
    const result = await fetchCorporate(
      { ...cn, symbol: '510300.SH', kind: 'etf' },
      { now, request: async () => new Response(fund), eastmoney: true },
    )
    expect(result.dividends[0]).toMatchObject({ perUnit: '0.123', payDate: '2026-01-27' })
    const page =
      '<title>00700 腾讯控股</title>除净日 派送日' +
      fields([
        '13/08/2026',
        '2026/12',
        '中期息人民币 2.51 或港元 2.9003',
        '25/08/2026',
        '--',
        '--',
        '30/09/2026',
      ]) +
      fields(['13/11/2026', '2026/12', '不派第三次中期息', '--', '--', '--', '--'])
    const records = await fetchCorporate(hk, {
      now,
      request: async () => new Response(page),
      etnet: true,
    })
    expect(records.dividends).toHaveLength(1)
    expect(records.dividends[0]).toMatchObject({
      currency: 'CNY',
      perUnit: '2.51',
      alternate: true,
      exDate: '2026-08-25',
    })
  })
})
