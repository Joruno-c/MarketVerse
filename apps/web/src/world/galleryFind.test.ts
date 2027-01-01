import { expect, it } from 'vitest'
import { rankDirectory } from './landmarkRank'
import { galleryMatches, gallerySymbol } from './galleryFind'

const sample = [
  {
    rank: 1,
    symbol: '0700.HK',
    key: '腾讯 0700.hk 深圳 滨海连廊双塔',
    detail: '两座塔楼之间有三道连廊。',
  },
  {
    rank: 3,
    symbol: '0939.HK',
    key: '建设银行 0939.hk 香港 中国建设银行大厦',
    detail: '海旁中央光屏 led',
  },
  { rank: 4, symbol: '1288.HK', key: '农业银行 1288.hk 香港 干诺道中 50 号', detail: '石材门框。' },
  { rank: 19, symbol: '0005.HK', key: '汇丰银行 0005.hk 香港', detail: '双层平台和悬挂桁架。' },
]
const listed = sample.map((q) => q.symbol)
const find = (s: string) => galleryMatches(sample, listed, s)
it('在筛选后的图册里找名称、建筑特征与原排名，保留原数组索引', () => {
  expect(find('')).toEqual([0, 1, 2, 3])
  expect(find('深圳  连廊')).toEqual([0])
  expect(find('香港 银行')).toEqual([1, 2, 3])
  expect(find('香港·石材')).toEqual([2])
  expect(find('ｌＥｄ')).toEqual([1])
  expect(find('干诺道中 ５０ 号')).toEqual([2])
  expect(find('＃ １９')).toEqual([3])
  expect(find('#2')).toEqual([])
  for (const term of ['#', '##1', '#0', '-1', '未知地标', '·', '#3a'])
    expect(find(term)).toEqual([])
})
it('核对带前导零、大小写和柜台后缀的唯一代码，不把股票代码当排名', () => {
  for (const s of [
    '939',
    '0939',
    '00939',
    '００９３９．ｈｋ',
    '0939.HK',
    ' 0939.hk ',
    'HK00939',
    'hk:939',
    'HK.0939',
  ])
    expect(find(s)).toEqual([1])
  for (const s of ['601939', '0939.SH', '0939.SZ', '000939', 'HK000939', 'HK-939', 'HK939.SH'])
    expect(find(s)).toEqual([])
  expect(find('5')).toEqual([3])
  expect(galleryMatches(sample.slice(0, 3), listed, '5')).toEqual([])
  const rows = [{ ...sample[0], symbol: '601939.SH', key: '601939.sh 建设银行' }]
  for (const prefix of ['601', '6019', '60193', '601939'])
    expect(galleryMatches(rows, ['601939.SH'], prefix)).toEqual([0])
  for (const code of ['SH601939', 'sh:601939', 'ＳＨ．６０１９３９'])
    expect(galleryMatches(rows, ['601939.SH'], code)).toEqual([0])
  expect(galleryMatches(rows, ['601939.SH'], 'SZ601939')).toEqual([])
  expect(galleryMatches(rows, ['601939.SH'], '6019.SH')).toEqual([])
  expect(galleryMatches(rows, ['601939.SH'], '601939.hk')).toEqual([])
  expect(galleryMatches(rows, ['601939.SH'], '601939.SZ')).toEqual([])
})
it('被外层筛选排除的短代码不匹配其他公司，输入和文字说明不变', () => {
  const us = Object.freeze([{ ...sample[0], symbol: 'NVDA', key: 'nvda 英伟达 voyager' }])
  expect(galleryMatches(us, ['V', 'NVDA'], 'v')).toEqual([])
  expect(galleryMatches(us, ['V', 'NVDA'], 'ＮＶＤＡ')).toEqual([0])
  expect(galleryMatches(us, ['V', 'NVDA'], 'voyager')).toEqual([0])
})

it('三地各 500 家的公司榜及挂牌榜按代码和排名逐个返回同一项，简称与柜台互不替代', () => {
  let checked = 0
  for (const market of ['US', 'CN', 'HK']) {
    const entries = rankDirectory().filter((q) => q.market === market)
    for (const company of [false, true]) {
      const rows = entries
        .filter((q) => !company || !!q.companyRank)
        .slice(0, 500)
        .map((q, index) => ({
          rank: index + 1,
          symbol: q.symbol,
          key: (q.name + ' ' + q.symbol).normalize('NFKC').toLowerCase(),
          detail: '',
        }))
      const symbols = rows.map((q) => q.symbol)
      expect(symbols).toHaveLength(500)
      expect(new Set(symbols).size).toBe(500)
      for (const [index, q] of rows.entries()) {
        const cases = ['#' + q.rank, q.symbol.toLowerCase()]
        const [code, venue] = q.symbol.split('.')
        if (market === 'HK') cases.push(String(Number(code)), 'HK' + code.padStart(5, '0'))
        if (market === 'CN') cases.push(code, venue + code)
        for (const term of cases) {
          const found = galleryMatches(rows, symbols, term)
          if (found.length !== 1 || found[0] !== index)
            expect(found, [market, company, term].join(' ')).toEqual([index])
        }
        checked++
      }
    }
  }
  expect(checked).toBe(3000)
})

it('跨榜只提示同一市场有精确代码的另一股类，避免用名称包含关系替代', () => {
  let count = 0
  for (const market of ['US', 'HK', 'CN']) {
    const available = rankDirectory().filter(
      (q) => q.market === market && (q.rank <= 500 || (!!q.companyRank && q.companyRank <= 500)),
    )
    const symbols = available.map((q) => q.symbol)
    for (const companies of [true, false]) {
      const members = available
        .filter((q) => (companies ? !!q.companyRank && q.companyRank <= 500 : q.rank <= 500))
        .map((q) => ({
          rank: companies ? q.companyRank! : q.rank,
          symbol: q.symbol,
          // Force a plausible substring match, even for a very short ticker.
          key: q.symbol.toLowerCase() + ' goog fox 0087.hk',
          detail: 'brk.a',
        }))
      expect(members).toHaveLength(500)
      for (const item of available) {
        if (members.some((t) => t.symbol === item.symbol)) continue
        count++
        const input = item.symbol.toLowerCase()
        expect(gallerySymbol(symbols, input)).toBe(item.symbol)
        expect(galleryMatches(members, symbols, input)).toEqual([])
      }
    }
  }
  expect(count).toBe(14)
  for (const input of ['ＢＲＫ－Ａ', 'brk.a', 'brk-A'])
    expect(gallerySymbol(['BRK.B', 'BRK.A'], input)).toBe('BRK.A')
  expect(gallerySymbol(['BRK.B'], 'brk-A')).toBeUndefined()
  expect(gallerySymbol(['GOOGL'], 'GOOG')).toBeUndefined()
  expect(gallerySymbol(['0087.HK'], 'ＨＫ０００８７')).toBe('0087.HK')
  for (const input of ['#2', '087.SH', '00870.HK', '香港', '华为', '铜'])
    expect(gallerySymbol(['0087.HK'], input)).toBeUndefined()
})
