import { expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { snapshotCaption } from './snapshotCaption'

it('练习转入行情后，窄屏沿用数据商和时间精度，不能把收盘日期显示成零时成交', () => {
  const hk = quotes.find((q) => q.symbol === '0700.HK')!
  const row = { ...hk, mode: 'delayed' as const, timestamp: '2026-12-30T00:00:00.000Z' }
  for (const source of [
    'Tushare · 港股日终',
    'AShareAPI · 交易日日线（仅日期）',
    'EODHD · 单股收盘',
    'AlphaDojo · 港股名义收市参考',
  ]) {
    for (const frozen of [false, true]) {
      const badge = snapshotCaption({ ...row, source }, frozen)
      expect(badge.at).toBe('2026-12-30')
      expect(badge.stamp).toBe('2026-12-30')
      expect(badge.source).toContain(source.split(' · ')[0])
      expect(badge.source.includes('旧报价')).toBe(frozen)
    }
  }
  expect(snapshotCaption({ ...row, source: 'AShareAPI · 盘中日线（仅日期）' }).source).toBe(
    'AShareAPI · 盘中参考',
  )
  const delayed = snapshotCaption({
    ...row,
    source: 'EODHD · 延迟',
    timestamp: '2026-12-30T02:07:12Z',
  })
  expect(delayed.source).toBe('EODHD · 延迟')
  expect(delayed.stamp).toBe('12-30 02:07 UTC')
  expect(snapshotCaption(hk).source).toBe('MarketVerse · 模拟')
})
