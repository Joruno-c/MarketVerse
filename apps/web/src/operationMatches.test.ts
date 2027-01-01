import { test, expect } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { indexedLandmark } from './landmarkGuide'
import { indexListings, operationMatches } from './operationMatches'
import { rankDirectory, rankLanding } from './world/landmarkRank'
import { currentQuote } from './guideQuote'

const symbols = (term: string) =>
  indexListings(term, false, quotes)
    .map((c) => c.symbol)
    .sort()
const ids = (text: string) =>
  operationMatches(text, false, quotes)
    .flatMap((group) => group.rows.map((x) => x.listing?.id))
    .filter(Boolean)
test('索引识别准确的股类和市场，保留同名的不同挂牌', () => {
  for (const [term, code] of [
    [' ｈｋ００７００ ', '0700.HK'],
    ['港股 700', '0700.HK'],
    ['HK.700', '0700.HK'],
    ['ＳＨ６００５１９', '600519.SH'],
    ['a 股 工行', '601398.SH'],
    ['港股工行', '1398.HK'],
    ['brk-b', 'BRK.B'],
    ['美股 MA', 'MA'],
    ['TSLA', 'TSLA'],
  ])
    expect(symbols(term), term).toEqual([code])
  expect(symbols('工行')).toEqual(['1398.HK', '601398.SH'])
  expect(symbols('比亚迪')).toEqual(['002594.SZ', '1211.HK'])
  expect(symbols('Google')).toEqual(['GOOG', 'GOOGL'])
  expect(new Set(ids('工行')).size).toBe(2)
})
test('功能词、半句、错误市场和否定都不触发个股操作，持仓页不检索股票', () => {
  for (const term of [
    '',
    '  ',
    '苹果手机',
    'mac',
    'MACD',
    'Ma',
    'PC',
    'RSI',
    '安卓',
    'A股700',
    '港股 AAPL',
    '美股 腾讯',
    '港股 沪市',
    'AAPL 的 K 线',
    'HK',
    '不要查苹果',
    '工行和腾讯',
    '工行?',
    '腾讯股',
    '00005.SH',
    '比亚',
    '查 TSLA',
    'AAPL\nMSFT',
    '700',
    'A'.repeat(61),
  ])
    expect(ids(term), term).toEqual([])
  expect(operationMatches('Mac', false, quotes).flatMap((g) => g.rows.map((r) => r.key))).toContain(
    'install',
  )
  expect(
    operationMatches('AAPL', false, undefined)
      .flatMap((g) => g.rows)
      .every((r) => !r.listing),
  ).toBe(true)
})
test('索引只传身份，模式不符或刷新后证券变化时不沿用旧价', () => {
  const stock = quotes.find((q) => q.symbol === 'AAPL')!
  const [item] = indexListings('AAPL', false, quotes)
  expect(Object.keys(item).sort()).toEqual([
    'currency',
    'exchange',
    'id',
    'kind',
    'market',
    'name',
    'symbol',
  ])
  expect(currentQuote(item, false, [stock])).toBe(stock)
  expect(currentQuote(item, true, [stock])).toBeUndefined()
  const live = { ...stock, mode: 'live' as const, price: 65 }
  expect(currentQuote(item, true, [live])).toBe(live)
  expect(currentQuote(item, true, [{ ...live, symbol: 'AAPL.A' }])).toBeUndefined()
  expect(indexedLandmark({ ...item, symbol: 'AAPL.A' })).toBeUndefined()
  expect(operationMatches('AAPL', true, quotes).flatMap((g) => g.rows.map((r) => r.key))).toEqual([
    'table',
    'landmarks',
  ])
  expect(operationMatches('AAPL', false, []).flatMap((g) => g.rows.map((r) => r.key))).toEqual([
    'landmarks',
  ])
  expect(operationMatches('AAPL', true, [live]).flatMap((g) => g.rows.map((r) => r.key))).toEqual([
    'table',
    'chart',
    'intraday',
    'watch',
    'landmarks',
  ])
})
test('三地市值前 500 的每个挂牌都能从操作索引准确定位自己的一栋楼', () => {
  const misses: string[] = []
  let count = 0
  for (const entry of rankDirectory()) {
    if (!rankLanding(entry.id, entry.market)) continue
    count++
    const prefix = { US: '美股', HK: '港股', CN: 'A股' }[entry.market]
    const items = indexListings(prefix + ' ' + entry.symbol, false, [])
    const exact = items.find((q) => q.id === entry.id)
    const visit = exact && indexedLandmark(exact)
    if (
      !visit ||
      visit.choices.length !== 1 ||
      visit.choices[0].id !== entry.id ||
      (visit.preview && visit.preview.tower.id !== entry.id)
    )
      misses.push(entry.symbol)
  }
  expect(misses).toEqual([])
  expect(count).toBe(1507)
}, 20000)
