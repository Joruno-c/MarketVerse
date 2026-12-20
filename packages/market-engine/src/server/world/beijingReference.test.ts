import { describe, expect, it, vi } from 'vitest'
import { mainlandAsset } from './mainland'
import { asiaBook, asiaHistory } from './asia'
import { supportsReferenceBars, type WorldItem } from '@marketverse/shared'
import { attachBeijingReferences, beijingHistory, recoverMainland } from './beijingReference'
import { beijingCapital, readBsePage } from './beijingCapital'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
vi.mock('./mainland', async (original) => {
  const module = await original<typeof import('./mainland')>()
  return {
    ...module,
    cnInfo: async () => [module.mainlandAsset('bj', '920001', '示例制造')],
    shenzhenShanghai: async () => [],
    mainlandReits: async () => ({ entries: new Map(), rejected: 0 }),
  }
})
vi.mock('./mainlandBonds', () => ({ mainlandMapBonds: async () => ({ items: [] }) }))
vi.mock('./asiaIndustry', async (original) => ({
  ...(await original<typeof import('./asiaIndustry')>()),
  cniReport: async () => undefined,
}))
const now = Date.parse('2026-12-13T12:00Z')
const profile =
  'symbol,code,exchange,name,area,industry,fullname,enname,cnspell,market,exchange_code,curr_type,list_status,list_date,delist_date,is_hs,act_name,act_ent_type,source,observed_date'
const prices = 'symbol,trade_date,open,high,low,close,pre_close,change,pct_chg,vol,amount'
const root = 'https://money-tree.eyunzhu.com'
const cdn = 'https://money-tree-data.eyunzhu.com'
const query = '?sign=' + 'a'.repeat(32) + '&t=1797323400'
const link = (path: string) => cdn + path + query
function profileRow(code: string, patch: Record<number, string> = {}) {
  const cells = [
    code + '.BJ',
    code,
    'BJ',
    '示例制造',
    '北京',
    '汽车配件',
    '北京示例制造股份有限公司',
    '"Example, Ltd."',
    'SLZZ',
    '北交所',
    'BSE',
    'CNY',
    'L',
    '20231208',
    '',
    'N',
    '',
    '',
    'money_tree',
    '20261211',
  ]
  return Object.assign(cells, patch).join(',')
}
function priceRow(code: string, patch: Record<number, string> = {}) {
  return Object.assign(
    [code + '.BJ', '20261211', '10.1', '11.1', '10', '11', '10', '1', '10', '138.57', '150.1125'],
    patch,
  ).join(',')
}
function source(list: string[], bars: string[], target = link) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input))
    if (url.origin === root)
      return new Response(null, { status: 302, headers: { location: target(url.pathname) } })
    if (url.origin !== cdn) throw new Error('未知网址')
    const text = url.pathname.startsWith('/stocks/') ? [profile, ...list] : [prices, ...bars]
    return new Response('\ufeff' + text.join('\r\n') + '\r\n')
  })
}
const items = (...codes: string[]) =>
  new Map(
    codes.map((code) => [
      code,
      { ...mainlandAsset('bj', code, '示例制造')!, note: '交易状态待核实' },
    ]),
  )
const sector = (text: string) => (text === '汽车配件' ? '汽车' : '待分类')
const a = '920001',
  b = '920002',
  c = '920003',
  d = '920004',
  e = '920005'

describe('沪深整市异常时的已核收盘', () => {
  const venue = new Set(['sh', 'sz'] as const)
  const watch = (code: string, name = '示例制造') => ({
    ...mainlandAsset(code.startsWith('6') ? 'sh' : 'sz', code, name)!,
    note: '巨潮公司目录 · 交易状态待核实',
  })
  function company(code: string, patch: Record<number, string> = {}) {
    const sh = code.startsWith('6')
    const exchange = sh ? 'SH' : 'SZ'
    return profileRow(code, {
      0: code + '.' + exchange,
      2: exchange,
      9: code.startsWith('30') ? '创业板' : '主板',
      10: sh ? 'SSE' : 'SZSE',
      ...patch,
    })
  }
  const candle = (code: string, patch: Record<number, string> = {}) =>
    priceRow(code, { 0: watch(code).symbol, ...patch })
  it('只在整所快照缺失时补价，与北交所共用同一份每日文件并保留可查的真实日线', async () => {
    const u = '600001',
      v = '300001'
    const request = source(
      [company(u), company(v, { 13: '20261211' }), profileRow(a)],
      [candle(u), candle(v), priceRow(a)],
    )
    const data = new Map<string, WorldItem>([
      [u, watch(u)],
      [v, watch(v)],
    ])
    expect(await recoverMainland(data, { now, request }, new Set(['sh']))).toMatchObject({
      count: 1,
    })
    expect(data.get(v)?.quote).toBeUndefined()
    expect(await recoverMainland(data, { now, request }, venue)).toMatchObject({ count: 1 })
    expect((await attachBeijingReferences(items(a), { now, request }, sector)).count).toBe(1)
    expect(request).toHaveBeenCalledTimes(4)
    const stock = data.get(v)!
    expect(stock.quote).toMatchObject({
      price: 11,
      mode: 'delayed',
      volume: 13857,
      turnover: 150112.5,
      source: 'MoneyTree · 交易日参考价',
      timestamp: '2026-12-11T00:00:00.000Z',
    })
    expect(supportsReferenceBars(stock)).toBe(true)
    expect((await asiaHistory(stock, { now, request })).bars?.at(-1)).toMatchObject({
      close: 11,
      volume: 13857,
    })
    await expect(asiaHistory({ ...stock, name: '另一家' }, { now, request })).rejects.toThrow()
  })
  it('单行停牌、错交易所、非在市、重复记录、错日、参考量额无效或身份可疑均不补价', async () => {
    const codes = Array.from({ length: 9 }, (_, i) => String(600001 + i))
    const names = codes.map((code) => company(code)),
      bars = codes.map((code) => candle(code))
    names[1] = company(codes[1], { 10: 'SZSE' })
    names[2] = company(codes[2], { 12: 'P' })
    names.push(names[3])
    bars[4] = candle(codes[4], { 1: '20261210' })
    bars[5] = candle(codes[5], { 10: '' })
    bars[6] = candle(codes[6], { 9: '0' })
    bars.push(bars[7])
    const request = source(names, bars)
    const data = new Map<string, WorldItem>(codes.map((code) => [code, watch(code)]))
    data.get(codes[0])!.note = '交易所快照显示停牌标志'
    data.get(codes[8])!.name = '示例'
    expect((await recoverMainland(data, { now, request }, venue)).count).toBe(0)
    expect([...data.values()].some((item) => item.quote)).toBe(false)
  })
  it('只排除身份及退市日期齐全且无相反证据的巨潮历史代码', async () => {
    const codes = ['600110', '600111', '600112', '600113', '600114']
    const delisted = (code: string) => company(code, { 3: '示例制造(退)', 12: 'D', 14: '20250320' })
    const records = codes.map(delisted)
    records.push(records[2], profileRow(a))
    const request = source(records, [candle(codes[1]), priceRow(a)])
    const data = new Map<string, WorldItem>(codes.map((code) => [code, watch(code)]))
    data.get(codes[3])!.name = '另一家公司'
    data.get(codes[4])!.note = '交易所停牌'
    const result = await recoverMainland(data, { now, request }, venue)
    expect(result.removed).toBe(1)
    expect([...data.keys()]).toEqual(codes.slice(1))
  })
  it('巨潮也中断时仅使用国证独立确认名称和代码的当前在市记录', async () => {
    const u = '600021',
      v = '600022'
    const request = source([company(u), company(v)], [candle(u), candle(v)])
    const data = new Map<string, WorldItem>()
    const tags = new Map([
      [u, { name: '示例制造' }],
      [v, { name: '另一家' }],
    ])
    expect(
      (await recoverMainland(data, { now, request }, venue, { date: '2025-10', tags })).added,
    ).toBe(0)
    expect(
      await recoverMainland(data, { now, request }, venue, { date: '2026-06', tags }),
    ).toMatchObject({ added: 1, count: 1 })
    expect([...data.keys()]).toEqual([u])
  })
  it('新股简称仅在上市当日且代码、公告全称、证券简称全部一致时生效', async () => {
    const issue = '920097',
      when = Date.parse('2026-12-20T02:00Z')
    const check = async (code: string, issuer: string, listed = '20261218') => {
      const request = source(
        [profileRow(code, { 3: 'N泓毅', 6: issuer, 13: listed, 19: '20261218' })],
        [priceRow(code, { 1: '20261218' })],
      )
      const data = new Map([[code, mainlandAsset('bj', code, '泓毅股份')!]])
      return (await attachBeijingReferences(data, { now: when, request }, sector)).count
    }
    const full = '安徽泓毅汽车技术股份有限公司'
    expect(await check(issue, full)).toBe(1)
    expect(await check(issue, full, '20261217')).toBe(0)
    expect(await check(issue, '安徽泓毅其他股份有限公司')).toBe(0)
    expect(await check('920098', full)).toBe(0)
  })
})

describe('北交所交易日参考价', () => {
  it('只请求全市场名单及最近完整交易日的文件，日线按手、千元换算且不泄露签名', async () => {
    const request = source([profileRow(a), profileRow(b)], [priceRow(a), priceRow(b, { 6: '9' })])
    const data = items(a, b, c)
    data.get(b)!.industry = '月报细分'
    const options = { now, request, hk: 'private', eod: 'private' }
    const summary = await attachBeijingReferences(data, options, sector)
    expect(summary).toEqual({ count: 2, date: '2026-12-11', classified: 1, unmatched: 1 })
    const listing = '/stocks/stocks_list.csv',
      daily = '/daily_kline/date/20261211.csv'
    expect(request.mock.calls.map(([u]) => u)).toEqual([
      root + listing,
      link(listing),
      root + daily,
      link(daily),
    ])
    expect(request.mock.calls.map(([, o]) => o?.redirect)).toEqual([
      'manual',
      'error',
      'manual',
      'error',
    ])
    expect(JSON.stringify(request.mock.calls)).not.toContain('private')
    expect(JSON.stringify([...data])).not.toContain('sign=')
    expect(data.get(a)).toMatchObject({
      sector: '汽车',
      industry: '汽车配件',
      quote: {
        id: 'BSE:stock:920001.BJ:CNY',
        mode: 'delayed',
        timestamp: '2026-12-11T00:00:00.000Z',
        source: 'MoneyTree · 交易日参考价',
        price: 11,
        volume: 13857,
        turnover: 150112.5,
        change: 10,
        absoluteChange: 1,
      },
    })
    expect(data.get(a)!.note).toBeUndefined()
    expect(data.get(b)!.industry).toBe('月报细分')
    expect(data.get(b)!.quote?.change).toBeUndefined()
    expect(data.get(c)!.note).toBe('交易状态待核实')
    expect(data.get(c)!.quote).toBeUndefined()
    await attachBeijingReferences(items(a), options, sector)
    expect(request).toHaveBeenCalledTimes(4)
  })
  it('仅接受名称和完整身份匹配的在市记录，不映射旧代码、退市、未来上市、非人民币和过时状态', async () => {
    const patches: Record<number, string>[] = [
      { 0: '830001.BJ' },
      { 1: '920999' },
      { 2: 'SZ' },
      { 3: '其他制造' },
      { 9: '科创板' },
      { 10: 'SSE' },
      { 11: 'HKD' },
      { 12: 'D' },
      { 12: 'G' },
      { 12: 'P' },
      { 13: '20261212' },
      { 13: '20260229' },
      { 14: '20261201' },
      { 18: 'unknown' },
      { 19: '20261210' },
      { 19: '20261212' },
    ]
    const bad = patches.map((_, i) => String(921000 + i))
    const request = source(
      [
        profileRow(a),
        profileRow(b),
        profileRow(b),
        profileRow(c),
        profileRow(d),
        profileRow(e),
        ...bad.map((code, i) => profileRow(code, patches[i])),
      ],
      [a, b, c, d, e, ...bad].map((k) => priceRow(k)),
    )
    const data = items(a, b, c, d, e, ...bad)
    data.get(c)!.id = 'BSE:stock:920909.BJ:CNY'
    data.get(d)!.symbol = '920009.BJ'
    data.get(e)!.quote = {
      id: data.get(e)!.id,
      mode: 'delayed',
      price: 18,
      source: '实时快照',
      timestamp: new Date(now).toISOString(),
    }
    const out = await attachBeijingReferences(data, { request, now }, sector)
    expect(out.count).toBe(1)
    expect([...data].filter(([, v]) => v.quote).map(([k]) => k)).toEqual([a, e])
    expect(data.get(e)!.quote?.price).toBe(18)
  })
  it('仅凭前缀不得合并简称。上市首日和除权标记需完整公司名称复核', async () => {
    const records = [
      profileRow(a, { 3: 'N示例', 13: '20261211' }),
      profileRow(b, { 3: 'XD示例制' }),
      profileRow(c, { 3: 'N示例' }),
      profileRow(d, { 3: 'XD示例制', 6: '示例制衣股份有限公司' }),
      profileRow(e, { 3: '示例制' }),
    ]
    const data = items(a, b, c, d, e)
    const request = source(
      records,
      [...data.keys()].map((k) => priceRow(k)),
    )
    await attachBeijingReferences(data, { now, request }, sector)
    expect([...data].filter(([, v]) => v.quote).map(([k]) => k)).toEqual([a, b])
  })
  it('拒绝重号、旧交易日、零成交、错单位和越界收盘。缺成交额时只保留可核对的价格', async () => {
    const invalid: Record<number, string>[] = [
      { 1: '20261210' },
      { 1: '20261214' },
      { 2: '0' },
      { 3: '10.98' },
      { 4: '11.01' },
      { 5: '0' },
      { 9: '0' },
      { 9: '100.012' },
      { 10: '150112.5' },
      { 10: '0' },
    ]
    const bad = invalid.map((_, i) => String(921000 + i))
    const data = items(a, b, ...bad)
    const request = source(
      [...data.keys()].map((k) => profileRow(k)),
      [
        priceRow(a, { 10: '' }),
        priceRow(b),
        priceRow(b),
        ...bad.map((k, i) => priceRow(k, invalid[i])),
      ],
    )
    expect((await attachBeijingReferences(data, { request, now }, sector)).count).toBe(1)
    expect(data.get(a)!.quote?.volume).toBeUndefined()
    expect(data.get(a)!.quote?.price).toBe(11)
    expect(data.get(b)!.note).toContain('无可核验')
  })
  it('拒绝未知日历和任意重定向。失败后短期不重试，不污染目录', async () => {
    const data = items(a)
    const request = source([], [])
    await expect(
      attachBeijingReferences(data, { request, now: Date.parse('2099-12-13') }, sector),
    ).rejects.toThrow()
    expect(request).not.toHaveBeenCalled()
    for (const target of [
      (p: string) => link(p).replace('eyunzhu.com', 'eyunzhu.com.example.org'),
      (p: string) => link(p).replace('https:', 'http:'),
      (p: string) => link(p).replace('https://', 'https://extra@'),
      () => link('/another.csv'),
      (p: string) => link(p) + '&token=foo',
    ]) {
      const request = source([], [], target)
      for (let i = 0; i < 2; i++)
        await expect(attachBeijingReferences(data, { request, now }, sector)).rejects.toThrow(
          'offline',
        )
      expect(request).toHaveBeenCalledTimes(1)
      expect(data.get(a)!.quote).toBeUndefined()
    }
    const obsolete = source([profileRow(a)], [priceRow(a, { 1: '20261210' })])
    await expect(attachBeijingReferences(data, { request: obsolete, now }, sector)).rejects.toThrow(
      'offline',
    )
    expect(data.get(a)!.industry).toBeUndefined()
    const cancel = new AbortController()
    cancel.abort()
    await expect(
      attachBeijingReferences(data, { request, now, signal: cancel.signal }, sector),
    ).rejects.toThrow()
    expect(request).not.toHaveBeenCalled()
  })
  it('同日并行请求合并。隔两个交易日的名单失效，无法解析时受退避限制', async () => {
    const request = source([profileRow(a)], [priceRow(a)])
    const before = Date.parse('2026-12-14T07:59Z')
    const load = (now: number) => attachBeijingReferences(items(a), { request, now }, sector)
    const both = await Promise.all([load(before), load(before)])
    expect(both.map((v) => v.date)).toEqual(['2026-12-11', '2026-12-11'])
    expect(request).toHaveBeenCalledTimes(4)
    const after = before + 60000 + 86400000
    await expect(load(after)).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(6)
    await expect(load(after + 14 * 60000)).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(6)
    await expect(load(after + 15 * 60000)).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(8)
    const malformed = source(['"未结束'], [])
    for (let i = 0; i < 2; i++) {
      await expect(
        attachBeijingReferences(items(a), { request: malformed, now }, sector),
      ).rejects.toThrow('offline')
    }
    expect(malformed).toHaveBeenCalledTimes(2)
  })
})

describe('北交所股票列表股本', () => {
  const record = {
    xxzqdm: a,
    xxzqjc: '示例制造',
    xxjsrq: '20261211',
    xxzqjb: 'T',
    xxfcbj: '2',
    xxhbzl: '00',
    xxisin: '',
    xxzrzt: 'N',
    xxtpbz: 'F',
    xxzrlx: '连续竞价',
    xxgprq: '20231208',
    fxssrq: '20231208',
    xxzgb: 123456789,
    xxfxsgb: 70000001,
  }
  const page = (content: unknown[], totalElements = content.length, number = 0) => {
    const totalPages = Math.ceil(totalElements / 20)
    return (
      'null(' +
      JSON.stringify([
        {
          content,
          number,
          size: 20,
          numberOfElements: content.length,
          totalElements,
          totalPages,
          firstPage: number === 0,
          lastPage: number === totalPages - 1,
        },
      ]) +
      ')'
    )
  }
  const load = (...pages: string[]) => {
    const base = source([profileRow(a)], [priceRow(a)])
    const request = vi.fn<typeof fetch>(async (url, init) => {
      const u = new URL(String(url))
      if (u.hostname !== 'www.bse.cn') return base(url, init)
      return new Response(pages[Number(u.searchParams.get('page'))])
    })
    return { now, request }
  }
  const first = Array.from({ length: 20 }, (_, i) => ({ ...record, xxzqdm: String(920001 + i) }))
  const dated = new Map([[a, '20231208']])
  it('价量先可见，核对完整的同日列表后加入原始整数股数，当前会话复用整册', async () => {
    const opts = load(page(first, 21), page([{ ...record, xxzqdm: '920021' }], 21, 1))
    const publish = vi.fn()
    const book = await asiaBook('CN', { ...opts, publish })
    const expected = { source: 'BSE', date: '2026-12-11', count: 123456789, tradable: 70000001 }
    expect(book.items[0].referenceShares).toEqual(expected)
    expect(book.items[0].quote?.price).toBe(11)
    expect(publish.mock.calls.at(-1)?.[0].items[0].referenceShares).toBeUndefined()
    expect((await asiaBook('CN', opts)).items[0].referenceShares).toEqual(expected)
    const requests = opts.request.mock.calls.filter(([url]) => String(url).includes('www.bse.cn'))
    expect(requests).toHaveLength(2)
    for (const [index, [url, init]] of requests.entries()) {
      const u = new URL(String(url))
      expect(u.origin + u.pathname).toBe('https://www.bse.cn/nqxxController/nqxxCnzq.do')
      expect(Object.fromEntries(u.searchParams)).toEqual({
        page: String(index),
        typejb: 'T',
        'xxfcbj[]': '2',
        xxzqdm: '',
        sortfield: 'xxzqdm',
        sorttype: 'asc',
      })
      expect(init?.headers).toBeUndefined()
      expect(init?.redirect).toBe('error')
    }
  })
  it('拒绝可执行回调、分页缺口、重复代码、日期漂移和冲突 ISIN，已有收盘保持不变', async () => {
    const one = page([record])
    for (const invalid of [
      one + ';',
      one.slice(4),
      'other' + one.slice(4),
      page(first, 21),
      page(first.slice(1), 21),
    ])
      expect(() => readBsePage(invalid, 0, 1)).toThrow()
    for (const pages of [
      [page(first, 21), page([record], 21, 1)],
      [page(first, 21), page([{ ...record, xxzqdm: '920021', xxjsrq: '20261210' }], 21, 1)],
      [page(first, 21), page([{ ...record, xxzqdm: '920021' }], 22, 1)],
      [
        page([
          { ...record, xxisin: 'CNE1000048X1' },
          { ...record, xxzqdm: b, xxisin: 'CNE1000048X1' },
        ]),
      ],
      [page([{ ...record, xxisin: 'CNE1000048X2' }])],
    ]) {
      const opts = load(...pages)
      const book = await asiaBook('CN', opts)
      expect(book.items[0].quote?.price).toBe(11)
      expect(book.items[0].referenceShares).toBeUndefined()
      const n = opts.request.mock.calls.length
      await expect(beijingCapital(opts, dated)).rejects.toThrow()
      expect(opts.request).toHaveBeenCalledTimes(n)
    }
  })
  it('个股资料缺失、停牌、上市日或名称不符时留空，其他证券仍可核对', async () => {
    for (const patch of [
      { xxzqjc: '示例二' },
      { xxgprq: '20221208', fxssrq: '20221208' },
      { xxtpbz: 'T' },
      { xxzgb: Number.MAX_SAFE_INTEGER + 1 },
      { xxfxsgb: 0 },
      { xxfxsgb: 1.5 },
      { xxfxsgb: 123456790 },
      { xxzgb: '123456789' },
    ]) {
      const opts = load(
        page([
          { ...record, ...patch },
          { ...record, xxzqdm: b },
        ]),
      )
      expect((await asiaBook('CN', opts)).items[0].referenceShares).toBeUndefined()
    }
  })
  it('不跨交易日拼接、不覆盖既有股本、授权模式和取消均不访问公开列表', async () => {
    const opts = load(page([record]))
    const signal = AbortSignal.abort()
    await expect(beijingCapital({ ...opts, signal }, dated)).rejects.toThrow()
    await expect(beijingCapital({ ...opts, tushareWorld: true }, dated)).rejects.toThrow()
    await expect(beijingCapital({ ...opts, eastmoney: true }, dated)).rejects.toThrow()
    await expect(beijingCapital(opts, new Map())).rejects.toThrow()
    expect(opts.request).not.toHaveBeenCalled()
    const data = items(a)
    await attachBeijingReferences(data, opts, sector)
    const apply = await beijingCapital(opts, dated)
    expect(apply(data, Date.parse('2026-12-14T09:00Z'))).toBe(0)
    const old = data.get(a)!
    for (const patch of [
      { board: '主板' },
      { quote: undefined },
      { quote: { ...old.quote!, volume: 0 } },
      { quote: { ...old.quote!, timestamp: '2026-12-10T00:00:00.000Z' } },
      { referenceShares: { source: 'Tushare' as const, date: '2026-12-11', count: 23456 } },
    ]) {
      data.set(a, { ...old, ...patch })
      expect(apply(data, now)).toBe(0)
    }
    data.set(a, old)
    expect(apply(data, now)).toBe(1)
    expect(apply(data, now)).toBe(0)
  })
})

describe('北交所日线发布空窗', () => {
  const after = Date.parse('2026-12-14T08:00Z')
  it('整册提示列出历史日和待核交易日，目录不增加报价或参考股本', async () => {
    const request = source([profileRow(a)], [priceRow(a)])
    const book = await asiaBook('CN', { request, now: after })
    expect(book.source).toContain('MoneyTree')
    expect(book.partial).toBe(true)
    expect(book.notes).toContainEqual(
      expect.stringMatching(
        /截至 2026-12-11，暂未核实 2026-12-14 收盘。上个交易日有 1 项历史收盘可查/,
      ),
    )
    expect(book.items).toHaveLength(1)
    expect(book.items[0].quote).toBeUndefined()
    expect(book.items[0].referenceShares).toBeUndefined()
    expect(book.items[0].bjArchive?.date).toBe('2026-12-11')
    expect(request).toHaveBeenCalledTimes(4)
  })
  it('原目录复查失败或下一交易日收盘后不遗留旧档', async () => {
    for (const minutes of [15, 1440]) {
      const names = [profileRow(a)]
      const request = source(names, [priceRow(a)])
      const data = items(a)
      await attachBeijingReferences(data, { request, now: after }, sector)
      expect(data.get(a)?.bjArchive?.close).toBe(11)
      if (minutes === 15) names[0] = '"损坏'
      await expect(
        attachBeijingReferences(data, { request, now: after + minutes * 60000 }, sector),
      ).rejects.toThrow('offline')
      expect(data.get(a)?.bjArchive).toBeUndefined()
      expect(request).toHaveBeenCalledTimes(6)
    }
  })
  it('周一收市前后的同份周五数据分开处理。旧档只显示历史收盘，不计为行情或日线', async () => {
    const request = source(
      [profileRow(a), profileRow(b), profileRow(c, { 12: 'D', 14: '20260501', 19: '20260524' })],
      [priceRow(a), priceRow(b)],
    )
    const prior = items(a)
    await attachBeijingReferences(prior, { request, now: after - 1 }, sector)
    expect(prior.get(a)?.quote?.price).toBe(11)
    const x = items(a, c),
      y = items(b)
    y.get(b)!.industry = '既有分类'
    const options = { request, now: after }
    const [summary] = await Promise.all(
      [x, y].map((data) => attachBeijingReferences(data, options, sector)),
    )
    expect(summary).toEqual({
      count: 0,
      classified: 1,
      unmatched: 2,
      date: '2026-12-14',
      archiveDate: '2026-12-11',
      archived: 1,
    })
    expect(x.get(a)).toMatchObject({
      sector: '汽车',
      industry: '汽车配件',
      note: '交易状态待核实',
      bjArchive: { date: '2026-12-11', close: 11, volume: 13857, turnover: 150112.5 },
    })
    expect(x.get(c)?.bjArchive).toBeUndefined()
    expect(y.get(b)?.industry).toBe('既有分类')
    expect(y.get(b)?.bjArchive?.date).toBe('2026-12-11')
    expect(x.get(a)?.quote).toBeUndefined()
    expect(supportsReferenceBars(x.get(a)!)).toBe(false)
    await expect(asiaHistory(x.get(a)!, options)).rejects.toThrow('unconfigured')
    const fake = prior.get(a)!
    fake.quote!.timestamp = '2026-12-14T00:00:00.000Z'
    await expect(beijingHistory(fake, options)).rejects.toThrow('unsupported')
    expect(request).toHaveBeenCalledTimes(8)
    expect(request.mock.calls.map(([u]) => String(u))).not.toContain(
      root + '/daily_kline/date/20261214.csv',
    )
  })
  it('旧名单短缓存到期后重新核实。当天日线发布后切回当天并清除旧档', async () => {
    const names = [profileRow(a)],
      bars = [priceRow(a)]
    const request = source(names, bars)
    const data = items(a)
    const load = (minutes: number) =>
      attachBeijingReferences(data, { request, now: after + minutes * 60000 }, sector)
    await load(0)
    names[0] = profileRow(a, { 19: '20261214' })
    bars[0] = priceRow(a, { 1: '20261214', 5: '10.5' })
    await load(14)
    expect(data.get(a)?.bjArchive?.close).toBe(11)
    expect(request).toHaveBeenCalledTimes(4)
    expect((await load(15)).count).toBe(1)
    expect(data.get(a)?.quote?.price).toBe(10.5)
    expect(data.get(a)?.bjArchive).toBeUndefined()
    expect(request).toHaveBeenCalledTimes(8)
  })
  it('拒绝当前与旧目录混合回填。错期、坏行、其他交易所混批均不得读取旧价', async () => {
    const current = profileRow(b, { 19: '20261214' })
    const req = source([profileRow(a), current], [priceRow(a), priceRow(b, { 1: '20261214' })])
    const data = items(a, b)
    expect((await attachBeijingReferences(data, { request: req, now: after }, sector)).count).toBe(
      1,
    )
    expect(data.get(a)?.bjArchive).toBeUndefined()
    expect(data.get(a)?.industry).toBeUndefined()
    expect(data.get(b)?.quote?.price).toBe(11)
    expect(req.mock.calls[2][0]).toBe(root + '/daily_kline/date/20261214.csv')
    for (const extra of [
      '920222.BJ,920222',
      profileRow(c, { 19: '20261210' }),
      current.replace('920002.BJ', '000001.SZ'),
    ]) {
      const request = source([profileRow(a), extra], [priceRow(a)])
      await expect(
        attachBeijingReferences(items(a), { request, now: after }, sector),
      ).rejects.toThrow('offline')
      expect(request).toHaveBeenCalledTimes(2)
    }
    for (const extra of [priceRow(c, { 1: '20261210' }), '920222.BJ,20261211']) {
      const request = source([profileRow(a)], [priceRow(a), extra])
      await expect(
        attachBeijingReferences(items(a), { request, now: after }, sector),
      ).rejects.toThrow('offline')
      expect(request).toHaveBeenCalledTimes(4)
    }
  })
  it('缺成交额、身份不明、上市日期晚于历史日、量额越界均不补历史或分类', async () => {
    const data = items(a, b, c, d, e, '920006', '920007', '920008', '920009')
    data.get(e)!.ref = '0.920666'
    const request = source(
      [
        profileRow(a),
        profileRow(b, { 3: '其他制造' }),
        profileRow(c, { 13: '20261214' }),
        profileRow(d),
        profileRow(e),
        profileRow('920006'),
        profileRow('920007'),
        profileRow('920008'),
        profileRow('920008'),
        profileRow('920009'),
      ],
      [
        priceRow(a, { 10: '' }),
        priceRow(b),
        priceRow(c),
        priceRow(d, { 10: '150112.5' }),
        priceRow(e),
        priceRow('920006', { 9: '0' }),
        priceRow('920007', { 5: '42' }),
        priceRow('920008'),
        priceRow('920009'),
        priceRow('920009'),
      ],
    )
    expect((await attachBeijingReferences(data, { request, now: after }, sector)).archived).toBe(0)
    for (const item of data.values()) {
      expect(item.bjArchive).toBeUndefined()
      expect(item.industry).toBeUndefined()
      expect(item.quote).toBeUndefined()
    }
  })
  it('当日主档明确但日线缺失或拒绝访问均不尝试历史替代。授权模式不请求', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() - 20 * 60000)
    try {
      for (const status of [404, 401, 500, 429]) {
        const request = vi.fn<typeof fetch>(async (u) =>
          String(u).endsWith('stocks_list.csv')
            ? new Response([profile, profileRow(a, { 19: '20261214' })].join('\n'))
            : new Response('', { status }),
        )
        for (const extra of [{ eastmoney: true }, { tushareWorld: true }])
          await expect(
            attachBeijingReferences(items(a), { request, now: after, ...extra }, sector),
          ).rejects.toThrow('unsupported')
        expect(request).not.toHaveBeenCalled()
        const data = items(a)
        await expect(
          attachBeijingReferences(data, { request, now: after }, sector),
        ).rejects.toThrow()
        expect(data.get(a)?.bjArchive).toBeUndefined()
        expect(request.mock.calls.map(([u]) => u)).toEqual([
          root + '/stocks/stocks_list.csv',
          root + '/daily_kline/date/20261214.csv',
        ])
      }
    } finally {
      clock.mockRestore()
    }
  })
})

describe('北交所整市日线', () => {
  async function arrange(patch: Record<number, string> = {}, badDay = '', denied = '', gap = '') {
    const request = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input))
      if (url.origin !== root) throw Error('非公开整市文件')
      if (url.pathname.startsWith('/stocks/'))
        return new Response([profile, profileRow(a, patch), profileRow(b)].join('\n') + '\n')
      const day = url.pathname.slice(-12, -4)
      if (denied === day) return new Response('', { status: 429 })
      const x = priceRow(a, { 1: day, 2: day === badDay ? '19' : '10.5' })
      return new Response(
        [prices, x, ...(gap === day ? [x] : []), priceRow(b, { 1: day })].join('\n') + '\n',
      )
    })
    const opts = { request, now }
    const data = items(a, b)
    await attachBeijingReferences(data, opts, sector)
    return { opts, x: data.get(a)! as WorldItem, y: data.get(b)! as WorldItem, request }
  }
  it('整表一次，四个交易日按升序连续，量按股，对照原报价，历史不写回', async () => {
    const { opts, request, x, y } = await arrange()
    const before = structuredClone(x)
    expect(supportsReferenceBars(x)).toBe(true)
    const [one, two] = await Promise.all([asiaHistory(x, opts), asiaHistory(y, opts)])
    expect(one.points).toEqual(two.points)
    expect(two.bars?.[0].open).toBe(10.1)
    expect(one.bars).toHaveLength(4)
    expect(one.points.map((p) => new Date(p.time * 1000).toISOString().slice(0, 10))).toEqual([
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
    ])
    expect(one.bars?.at(-1)).toMatchObject({
      open: 10.5,
      close: 11,
      high: 11.1,
      low: 10,
      volume: 13857,
    })
    expect(x).toEqual(before)
    expect(x.quote).not.toHaveProperty('bar')
    await asiaHistory(x, opts)
    expect(request.mock.calls.map((c) => c[0])).toEqual(
      [
        '/stocks/stocks_list.csv',
        ...['11', '10', '09', '08'].map((i) => '/daily_kline/date/202612' + i + '.csv'),
      ].map((path) => root + path),
    )
  })
  it('不接受错配的公司、币种、交易所、行情、批次或替代源，不发送交易代码', async () => {
    const { opts, request, x } = await arrange()
    for (const patch of [
      { name: '另一公司' },
      { currency: 'HKD' as const },
      { exchange: 'SSE' },
      { kind: 'etf' as const },
      { ref: '0.920002' },
      { symbol: '830001.BJ' },
      ...[
        { price: 1 },
        { turnover: 0 },
        { volume: 100 },
        { id: 'z' },
        { source: '本机文件' },
        { timestamp: '2026-12-10T00:00:00.000Z' },
      ].map((d) => ({ quote: { ...x.quote!, ...d } })),
    ]) {
      await expect(beijingHistory({ ...x, ...patch }, opts)).rejects.toThrow('unsupported')
    }
    await expect(beijingHistory(x, { ...opts, tushareWorld: true })).rejects.toThrow('unsupported')
    await expect(beijingHistory(x, { ...opts, eastmoney: true })).rejects.toThrow('unsupported')
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('首日及上市前、冲突、重复行都在断点停止', async () => {
    for (const args of [
      [{ 13: '20261211' }],
      [{ 13: '20261210' }],
      [{}, '20261209'],
      [{}, '', '', '20261209'],
    ] as const) {
      const { opts, x } = await arrange(args[0], args[1], args[2], args[3])
      const h = await beijingHistory(x, opts)
      expect(h.bars).toHaveLength('13' in args[0] && args[0][13] === '20261211' ? 1 : 2)
    }
  })
  it('首日后遇限流保留连续部分，不继续访问或重复请求', async () => {
    const { opts, x, request } = await arrange({}, '', '20261209')
    const h = await beijingHistory(x, opts)
    expect(h.bars).toHaveLength(2)
    await beijingHistory(x, opts)
    expect(request).toHaveBeenCalledTimes(4)
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60000)
    try {
      const fail = await arrange({}, '', '20261210')
      for (let i = 0; i < 2; i++)
        await expect(beijingHistory(fail.x, fail.opts)).rejects.toThrow('throttled')
      expect(fail.request).toHaveBeenCalledTimes(3)
    } finally {
      clock.mockRestore()
    }
  })
})
