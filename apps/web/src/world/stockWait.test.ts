import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { stockProblem } from './StockNotice'
import { daily, readStockGroup, referenceSnapshot, stockSnapshot, stockWaitNotice } from './data'

const listing: WorldItem = {
  id: 'SSE:stock:600000.SH:CNY',
  kind: 'stock',
  market: 'CN',
  currency: 'CNY',
  exchange: 'SSE',
  symbol: '600000.SH',
  name: '示例银行',
  category: '股票',
  sector: '金融',
  industry: '银行',
}
const signal = new AbortController().signal
function reject(status: number, retryAfterMs: unknown) {
  const gateway = vi.fn(async () => Response.json({ error: '网关提示', retryAfterMs }, { status }))
  vi.stubGlobal('fetch', gateway)
  return gateway
}
afterEach(() => vi.unstubAllGlobals())
describe('匿名行情限流提示', () => {
  it('向上取整且不把毫秒误当成秒，兼容长时间的按条数限流', () => {
    for (const [ms, label] of [
      [1, '1 秒'],
      [60_100, '61 秒'],
      [119999, '120 秒'],
      [120000, '2 分钟'],
      [3599999, '1 小时'],
      [3660001, '1 小时 2 分钟'],
      [86400000, '24 小时'],
    ] as const) {
      expect(stockWaitNotice(ms)).toBe('公开行情限流，请在 ' + label + '后手动重试')
    }
    for (const bad of [null, undefined, '1', -1, 0, 0.2, Infinity, NaN, [], {}])
      expect(stockWaitNotice(bad)).toBeUndefined()
    expect(stockWaitNotice(Number.MAX_SAFE_INTEGER)).toContain('稍后手动重试')
  })
  it('单股、只读美股和多股都保留手动重试入口，不派生额外请求', async () => {
    const gateway = reject(429, 3660001)
    const message = /1 小时 2 分钟后手动重试/
    await expect(stockSnapshot(listing, 'public', signal)).rejects.toThrow(message)
    await expect(referenceSnapshot('NYSE:stock:EXAMPLE:USD', signal)).rejects.toThrow(message)
    await expect(readStockGroup('HK', ['1', '2'], signal)).rejects.toThrow(message)
    expect(gateway).toHaveBeenCalledTimes(3)
  })
  it('只认经过验证的重试间隔，保留精确截止时间，不解析错误文案或过长的等待', async () => {
    const time = 1800000000000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(time)
    try {
      reject(429, 120501)
      const err = await stockSnapshot(listing, 'public', signal).catch((e: unknown) => e)
      expect(stockProblem(err, '失败', '查询 · ')).toEqual({
        prefix: '查询 · ',
        until: time + 120501,
      })
      expect(stockProblem(new Error(stockWaitNotice(120501)), '失败')).toBe(stockWaitNotice(120501))
      reject(429, Number.MAX_SAFE_INTEGER)
      const huge = await stockSnapshot(listing, 'public', signal).catch((e: unknown) => e)
      expect(stockProblem(huge, '失败')).toBe(stockWaitNotice(Number.MAX_SAFE_INTEGER))
    } finally {
      clock.mockRestore()
    }
  })
  it('演示、历史、其他错误和非法间隔不套用匿名行情限流文案', async () => {
    reject(429, 120000)
    await expect(stockSnapshot(listing, 'sample', signal)).rejects.toThrow('网关提示')
    await expect(daily(listing, 'public', signal)).rejects.toThrow('网关提示')
    reject(413, 3600000)
    await expect(readStockGroup('US', ['1', '2'], signal)).rejects.toThrow('网关提示')
    reject(429, '90000')
    await expect(referenceSnapshot('id', signal)).rejects.toThrow('网关提示')
  })
})
