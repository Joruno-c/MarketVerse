import { expect, it } from 'vitest'
import {
  LandmarkTrips,
  ReturnStack,
  taggedState,
  type ReturnPoint,
  type LandmarkPoint,
} from './marketReturn'
const page: ReturnPoint = {
  market: 'HK',
  real: true,
  roam: false,
  panel: true,
  sector: '金融',
  filter: '全部涨跌',
  selected: 'HKEX:stock:0700.HK:HKD',
  focused: true,
  sheet: '建筑',
  tableOpen: true,
  cap: false,
  table: {
    query: '腾讯',
    at: 2,
    sector: '金融',
    order: 'stable',
    scope: '自选',
    scrollTop: 230,
    facet: 'prior',
  },
}
it('从楼栋查价只保留本次页面的准确往返记录，不用地址栏携带查询', () => {
  const history = new LandmarkTrips(2)
  const view: LandmarkPoint = {
    market: 'HK',
    id: page.selected,
    symbol: '0700.HK',
    query: '滨海大厦',
    theme: '',
    size: 25,
    page: 0,
    companies: true,
    edition: 'single',
    focused: true,
    day: false,
    labels: true,
    info: true,
    listTop: 91,
    detailTop: 10,
  }
  const city = taggedState(null, 'city')
  const stock = taggedState(null, 'stock')
  history.set('city', 'stock', view)
  expect(history.city(city, '#landmarks-HK')).toEqual(view)
  expect(history.city(city, '#landmarks-US')).toBeUndefined()
  expect(history.lookup(stock, '#stocks-HK')).toEqual(view)
  expect(history.lookup(stock, '#stocks-US')).toBeUndefined()
  expect(history.lookup(stock, '#landmarks-HK')).toBeUndefined()
  expect(history.lookup(city, '#stocks-HK')).toBeUndefined()
  expect(history.lookup({ mvEntry: 1 }, '#stocks-HK')).toBeUndefined()
  expect(JSON.stringify(city) + JSON.stringify(stock)).not.toMatch(/0700|滨海大厦/)
  history.set('city', 'changed', view)
  expect(history.lookup(stock, '#stocks-HK')).toBeUndefined()
  history.set('second', 'next', view)
  history.set('third', 'last', view)
  expect(history.city(city, '#landmarks-HK')).toBeUndefined()
  history.forget(taggedState(null, 'second'))
  expect(history.lookup(taggedState(null, 'next'), '#stocks-HK')).toBeUndefined()
})
it('不同访问分开保存，历史只合并标识，超过上限淘汰', () => {
  const visits = new ReturnStack(2)
  visits.save('A', '#stocks-HK', page)
  visits.save('B', '#stocks-HK', { ...page, selected: 'second' })
  const tagged = taggedState({ outer: 1 }, 'A')
  expect(tagged).toEqual({ outer: 1, mvEntry: 'A' })
  expect(visits.read(tagged, '#stocks-HK')?.selected).toBe(page.selected)
  expect(visits.read({ mvEntry: 'B' }, '#stocks-HK')?.selected).toBe('second')
  expect(visits.read(tagged, '')).toBeUndefined()
  visits.save('C', '', page)
  expect(visits.read(tagged, '#stocks-HK')).toBeUndefined()
})
it('演示、持仓及直达链接无返回权限，仅沿可信记录退回', () => {
  const visits = new ReturnStack()
  for (const hash of [
    '#replay',
    '#growth',
    '#portfolio',
    '#community',
    '#landmarks-HK',
    '#stocks-dirty',
  ]) {
    visits.save('A', hash, page)
    expect(visits.read({ mvEntry: 'A' }, hash)).toBeUndefined()
  }
  expect(visits.origin({ mvEntry: 'A' }, '#landmarks-US')).toBeUndefined()
  visits.save('B', '', page)
  visits.visit('L', 'B')
  expect(visits.origin({ mvEntry: 'L' }, '#landmarks-US')).toBe('B')
  expect(visits.origin({ mvEntry: 'L' }, '#growth')).toBeUndefined()
})

it('单栋位置只在匹配的本次浏览中保留，切市可清除目标并保留返回位置', () => {
  const stack = new ReturnStack(1)
  const state = { mvEntry: 'A' }
  stack.save('origin', '#stocks-HK', page)
  stack.visit('A', 'origin', page.selected)
  expect(stack.target(state, '#landmarks-HK')).toBe(page.selected)
  expect(stack.target(state, '#landmarks-US')).toBeUndefined()
  stack.visit('A', 'origin', 'NASDAQ:stock:NVDA:USD', 'US')
  expect(stack.target(state, '#landmarks-US')).toBe('NASDAQ:stock:NVDA:USD')
  expect(stack.target(state, '#landmarks-HK')).toBeUndefined()
  expect(stack.read({ mvEntry: 'origin' }, '#stocks-HK')).toBe(page)
  stack.visit('A', 'origin', page.selected)
  expect(stack.target({ mvEntry: 'other' }, '#landmarks-HK')).toBeUndefined()
  stack.clearTarget(state)
  expect(stack.target(state, '#landmarks-HK')).toBeUndefined()
  expect(stack.origin(state, '#landmarks-HK')).toBe('origin')
  stack.visit('A', 'origin', page.selected)
  stack.save('next', '', page)
  expect(stack.target(state, '#landmarks-HK')).toBeUndefined()
})

it('向导跨市只在当前导航记录中定位，不覆盖上层行情表或泄露到其他市场', () => {
  const seen = new LandmarkTrips(1)
  const key = taggedState(null, 'city')
  seen.aim('city', 'HK', 'HKEX:stock:0700.HK:HKD')
  expect(seen.target(key, '#landmarks-HK')).toBe('HKEX:stock:0700.HK:HKD')
  expect(seen.target(key, '#landmarks-US')).toBeUndefined()
  expect(seen.target(taggedState(null, 'new'), '#landmarks-HK')).toBeUndefined()
  expect(seen.lookup(key, '#stocks-HK')).toBeUndefined()
  expect(seen.city(key, '#landmarks-HK')).toBeUndefined()
  seen.aim('new', 'CN', 'other')
  expect(seen.target(key, '#landmarks-HK')).toBeUndefined()
  seen.forget({ mvEntry: 'new' })
  expect(seen.target({ mvEntry: 'new' }, '#landmarks-CN')).toBeUndefined()
})
