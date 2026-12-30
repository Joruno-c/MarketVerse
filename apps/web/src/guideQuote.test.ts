import { test, expect } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { matchTopic } from './dottieGuide'
import { analysisTarget, currentQuote, lookupRoute, quoteRequest, openGuide } from './guideQuote'
import { rankDirectory } from './world/landmarkRank'

const ask = (s: string) => quoteRequest(s, matchTopic(s), false, quotes)
const symbols = (s: string) =>
  ask(s)
    ?.choices.map((x) => x.symbol)
    .sort()
test('跨市问题按明确证券选择，不借用屏幕上的股票', () => {
  for (const [name, code] of [
    ['打开苹果的分时', 'AAPL'],
    ['港股腾讯Ｋ线', '0700.HK'],
    ['港股700的K线', '0700.HK'],
    ['看 HK.00700 的走势', '0700.HK'],
    ['在 A 股看工行的K线', '601398.SH'],
    ['港股工商银行的分时', '1398.HK'],
    ['打开 SH600519', '600519.SH'],
    ['看京东物流的 K 线', '2618.HK'],
    ['看腾讯音乐的走势', '1698.HK'],
    ['打开BTC的分时', 'BTC'],
    ['比特币的自选提醒', 'BTC'],
    ['特斯拉的日 K', 'TSLA'],
    ['苹果手机怎么打开微软的分时', 'MSFT'],
    ['纳斯达克市场 AAPL 的走势', 'AAPL'],
    ['美股怎么看 AAPL 的 MA5 和 BOLL', 'AAPL'],
    ['加密资产的以太坊走势', 'ETH'],
    ['BRK.B 的K线', 'BRK.B'],
    ['查PBR.A', 'PBR.A'],
    ['NVDA股票分时', 'NVDA'],
    ['AAPLk线', 'AAPL'],
    ['看 GOOG 的 K 线', 'GOOG'],
  ])
    expect(symbols(name), name).toEqual([code])
  expect(symbols('工行的 K 线')).toEqual(['1398.HK', '601398.SH'])
  expect(symbols('谷歌的股票')).toEqual(['GOOG', 'GOOGL'])
  expect(symbols('AAPL 和 NVDA 的分时')).toEqual(['AAPL', 'NVDA'])
  expect(symbols('港股腾讯与美股苹果的分时')).toEqual(['0700.HK', 'AAPL'])
})
test('通用功能保留上下文，指名未知、冲突、排除或太多目标时先问清', () => {
  for (const s of [
    '怎么打开 K 线',
    '分时在哪里',
    '日 K 怎么看',
    'MA5 是什么',
    'MACD 怎么看',
    '苹果手机怎么看 K 线',
    '怎么在 Mac 上看分时',
    '怎么打开自选',
    '看这只股票的分时',
    'K线和布林带',
    '推荐买哪只股票',
    'NVDA与AAPL对比',
    '腾讯的总部在哪',
    '输入苹果的密码',
  ])
    expect(ask(s), s).toBeUndefined()
  for (const s of [
    '美股工商银行的K线',
    '美股京东物流K线',
    '火星科技的分时',
    'ZZZZYYYY 的 K 线',
    '港股AAPL的K线',
    'A股腾讯走势',
    '不是 NVDA 的分时',
    '不要带我看苹果的 K 线',
    'NVDA AAPL GOOG GOOGL MSFT TSLA',
    '100000.SH的分时',
    '加密资产的腾讯K线',
  ])
    expect(ask(s), s).toMatchObject({ choices: [], message: expect.any(String) })
})
test('多股查价保留顺序，明确市场后消除同名歧义，只交接挂牌身份', () => {
  for (const [question, market, symbols] of [
    ['帮我一起查港股腾讯和阿里的股价', 'HK', ['0700.HK', '9988.HK']],
    ['查一下港股 00700、09988 和 1211 的行情', 'HK', ['0700.HK', '9988.HK', '1211.HK']],
    ['港股同时查京东物流、京东', 'HK', ['2618.HK', '9618.HK']],
    ['多股查价：AAPL, NVDA，MSFT ASML TSLA', 'US', ['AAPL', 'NVDA', 'MSFT', 'ASML', 'TSLA']],
    ['请帮我查美股微软和苹果的价格', 'US', ['MSFT', 'AAPL']],
    ['查 ＡＡＰＬ 和 ｂｒｋ－ｂ', 'US', ['AAPL', 'BRK.B']],
    ['查询 A 股工行和茅台的报价', 'CN', ['601398.SH', '600519.SH']],
    ['同时查询 600519.SH、SZ002594', 'CN', ['600519.SH', '002594.SZ']],
  ] as const) {
    const result = ask(question)
    expect(result, question).toMatchObject({ real: false, group: market })
    expect(
      result?.choices.map((s) => s.symbol),
      question,
    ).toEqual(symbols)
    for (const item of result!.choices) {
      expect(Object.keys(item).sort()).toEqual([
        'currency',
        'exchange',
        'id',
        'kind',
        'market',
        'name',
        'symbol',
      ])
    }
    expect(quoteRequest(question, matchTopic(question), true, []), question).toMatchObject({
      real: true,
      group: market,
    })
  }
})
test('多股查价逐项确认，不漏掉未知公司、混入只读股或代选另一市场', () => {
  for (const question of [
    '查一下腾讯和工行',
    '查 AAPL 和 0700.HK',
    '查美股苹果和腾讯',
    '查港股腾讯和腾讯控股',
    '查 AAPL, NVDA 和苹果',
    '批量查询美股 AAPL 以及 PBR.A',
    '查 AAPL NVDA MSFT TSLA AMZN GOOG',
    '查微软和火星科技',
    '一起查苹果公司子公司和NVDA',
    '港股一起查美股苹果和微软',
    '多股查价 腾讯、腾讯虚构、阿里',
    '查 NVDA 和 BTC',
    '查美股GOOGLE和苹果',
  ]) {
    expect(ask(question), question).toMatchObject({ choices: [], message: expect.any(String) })
  }
  for (const question of [
    '多股查价怎么用',
    'NVDA 与 AAPL 对比',
    '怎么同时查两只股票',
    '你推荐我买苹果和微软的股票吗',
    '查苹果和微软的密码',
    '别查微软和腾讯',
    '苹果和英伟达的分时',
    '查 AAPL 还有 MSFT 的走势',
  ])
    expect(ask(question)?.group, question).toBeUndefined()
})

test('上手和索引只响应明确的操作请求', () => {
  for (const s of ['操作索引', '请帮我打开操作索引', '操作索引在哪？', '打开功能索引'])
    expect(openGuide(s)).toBe('index')
  for (const s of ['三步上手', '新手教程', '重新开始', '帮我打开上手指引'])
    expect(openGuide(s)).toBe(s === '重新开始' ? undefined : 'tour')
  for (const s of ['不要打开操作索引', '三步上手的第二步难吗', '新手引导要上传隐私吗'])
    expect(openGuide(s)).toBeUndefined()
})
test('命中只保存身份，更新、断线、错币种、过期和只读挂牌分别处理', () => {
  const name = '港股腾讯的分时'
  const answer = ask(name)!
  const item = answer.choices[0]
  const q = quotes.find((x) => x.id === item.id)!
  expect(q.symbol).toBe('0700.HK')
  expect(JSON.stringify(answer)).not.toMatch(
    /港股腾讯的分时|"price"|"marketCap"|"change"|"timestamp"|"turnover"|"volume"/,
  )
  expect(currentQuote(item, false, quotes)).toBe(q)
  expect(currentQuote(item, true, quotes)).toBeUndefined()
  expect(currentQuote(item, false, [])).toBeUndefined()
  const latest = { ...q, price: 456, mode: 'live' as const }
  expect(currentQuote(item, true, [latest])?.price).toBe(456)
  for (const bad of [
    { id: 'X' },
    { market: 'US' as const },
    { currency: 'USD' as const },
    { exchange: 'US' },
    { kind: 'etf' as const },
    { symbol: '0070.HK' },
  ]) {
    expect(currentQuote(item, true, [{ ...latest, ...bad }])).toBeUndefined()
  }
  expect(lookupRoute(item, true).table).toEqual({ id: q.id, market: 'HK', symbol: '0700.HK' })
  expect(lookupRoute(item, false).table).toBeUndefined()
  const tsm = ask('看TSM的分时')!.choices[0]
  expect(lookupRoute(tsm, true)).toMatchObject({ tower: true, label: '去图鉴查参考价' })
  expect(lookupRoute(tsm, true).table).toBeUndefined()
  expect(currentQuote(tsm, true, [{ ...latest, ...tsm, kind: 'stock' }])).toBeUndefined()
})
test('完整快照代码逐个核对，无同名异股或技术指标误替代', () => {
  const fail = []
  for (const r of rankDirectory()) {
    const result = quoteRequest('打开 ' + r.symbol + ' 的 K 线', 'chart', true, [])
    if (result?.choices.length !== 1 || result.choices[0].id !== r.id)
      fail.push([r.symbol, result?.choices.map((x) => x.symbol)])
  }
  expect(fail).toEqual([])
}, 20000)

test('解读前也要跨市场核对，被明确排除的独立分句不抢走正确股票', () => {
  const nv = quotes.find((q) => q.symbol === 'NVDA')!
  const check = (s: string) => analysisTarget(s, nv, false, quotes)
  for (const sample of [
    '别讲 AAPL，改看分时均价',
    '先别讲腾讯控股，改看NVDA的分时均价',
    '先别谈 V 型反转，只看分时成交量',
    'NVDA 的分时成交量',
    '别说MACD，只看MA和RSI',
    '2026-12-15 末根K线的OHLC和VWAP有什么不同？',
    '1000股在组合里市值占比',
    '4000美元或600000元',
    '2026年12月15日的涨跌',
    '前一交易日涨了多少？',
    'T+1 是什么意思？',
    '我不是不看英伟达的K线',
  ])
    expect(check(sample), sample).toBeUndefined()
  for (const sample of [
    '请分析港股腾讯的分时涨跌',
    '看工商银行的K线成交量',
    '我不是不看 AAPL 的分时均价',
    '英伟达和苹果的收盘价相差多少',
    '看0700.HK的首尾涨跌',
    '美股京东物流的K线',
    '能分析一下火星科技的K线吗',
    '港股的分时',
    'ZZZZYYYY 的涨幅',
    '看600519的日线涨幅',
  ])
    expect(check(sample)?.message, sample).toBeTruthy()
  expect(check('请分析港股腾讯的K线')?.request?.choices[0].symbol).toBe('0700.HK')
  expect(check('工商银行的涨幅')?.request?.choices).toHaveLength(2)
  expect(check('英伟达和AAPL的K线')?.request?.choices).toHaveLength(2)
  expect(check('我不是不看 AAPL 的分时均价')?.message).toContain('请先切换解读证券')
})
