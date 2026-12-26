import { expect, it } from 'vitest'
import { ReturnStack, taggedState, type ReturnPoint } from './marketReturn'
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
