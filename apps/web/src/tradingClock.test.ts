import { expect, it } from 'vitest'
import { tradingClock } from './tradingClock'
import { matchTopic, requestedClock, operationTopic } from './dottieGuide'
import { guideMatches } from './guideIndex'

const when = (iso: string) => Date.parse(iso)
it('美股次日的北京时间不按固定 12 小时时差换算', () => {
  expect(tradingClock('US', when('2026-12-31T15:00:00Z'))).toMatchObject({
    tag: '常规时段',
    place: '纽约',
    time: '10:00',
    detail: '常规盘至 16:00 · 北京 01-01 05:00',
  })
  expect(tradingClock('US', when('2026-03-06T21:00:00Z')).detail).toBe(
    '下次常规开盘 03-09 09:30 · 北京 21:30',
  )
  expect(tradingClock('US', when('2026-10-30T20:00:00Z')).detail).toBe(
    '下次常规开盘 11-02 09:30 · 北京 22:30',
  )
  expect(tradingClock('US', when('2026-11-27T16:30:00Z'))).toMatchObject({
    half: true,
    detail: '常规盘至 13:00 · 北京 11-28 02:00',
  })
})
it('时钟说明休市、竞价、次日复市和断档，不能用状态代替最新报价', () => {
  for (const [t, tag, detail] of [
    ['01:10', '开市前时段', '下次连续交易 09:30'],
    ['01:35', '连续交易', '12:00 转收市竞价时段'],
    ['04:02', '收盘竞价', '12:08–12:10 随机收市'],
    ['04:08', '随机收市', '实际收市时刻以交易所公告为准'],
    ['06:00', '已收市', '下次连续交易 01-04 09:30'],
  ]) {
    expect(tradingClock('HK', when('2026-12-31T' + t + 'Z'))).toMatchObject({
      tag,
      detail,
      half: true,
    })
  }
  expect(tradingClock('HK', when('2026-12-30T03:30Z')).detail).toBe('12:00 午休 · 13:00 复市')
  expect(tradingClock('CN', when('2026-12-31T03:30Z'))).toMatchObject({
    tag: '午间休市',
    detail: '复市 13:00',
  })
  expect(tradingClock('CN', when('2026-12-31T06:57Z'))).toMatchObject({
    tag: '收盘竞价',
    detail: '15:00 收市',
  })
  expect(tradingClock('CN', when('2027-01-01T06:57Z'))).toMatchObject({ tag: '全天休市' })
  expect(tradingClock('HK', when('2028-06-01T03:30Z'))).toMatchObject({
    tone: 'unknown',
    tag: '日历待核',
  })
  expect(tradingClock('CN', NaN).tag).toBe('时钟待核')
  expect(tradingClock('CRYPTO', when('2027-01-01T03:30Z'))).toMatchObject({
    tag: '全天交易',
    place: 'UTC',
  })
})
it('只将明确的交易时段问题交给本机时钟，不覆盖分析与风险边界', () => {
  for (const question of [
    '几个市场都几点开市？',
    '港股现在收盘了吗',
    '美股几点开盘？',
    'Ａ股中午几点复市',
    '今天是半日市吗',
    '在哪看市场时钟',
    '交易日历在哪',
    '比特币现在还在交易吗',
  ]) {
    expect(matchTopic(question), question).toBe('hours')
    expect(operationTopic(question), question).toBe('hours')
  }
  expect(matchTopic('港股是实时行情吗')).toBe('hkStream')
  expect(matchTopic('港股什么时候开盘，能告诉我买点吗')).toBe('safety')
  for (const question of [
    '末根 K 线收盘价是多少？',
    '当前开盘价高于上一根收盘价吗？',
    '开盘后为什么大跌',
    '请分析港股今天收盘后成交量',
    '不要打开市场时钟',
  ])
    expect(operationTopic(question), question).toBeUndefined()
  expect(requestedClock('US 以外的股票')).toBeUndefined()
  expect(requestedClock('美股和港股几点交易')).toBeUndefined()
  expect(requestedClock('纽约现在几点开盘')).toBe('US')
  expect(requestedClock('港股现在休市吗')).toBe('HK')
  expect(requestedClock('Ａ 股开市了没')).toBe('CN')
  expect(requestedClock('比特币是全天交易吗')).toBe('CRYPTO')
  expect(guideMatches('休市')[0].keys).toContain('hours')
})
