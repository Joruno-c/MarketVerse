import { describe, it, expect } from 'vitest'
import { StockBudget } from './stockBudget'
import { ProviderError } from './provider'
const now = Date.parse('2026-12-14T02:03:00Z')
const day = 86_400_000
function wait(fn: () => void) {
  try {
    fn()
  } catch (e) {
    if (e instanceof ProviderError && e.code === 'throttled') return e.retryAfterMs
    throw e
  }
  throw Error('请求未被限流')
}
function memory() {
  let state = ''
  return {
    getItem: () => state,
    setItem: (_key: string, s: string) => {
      state = s
    },
  }
}
function fill(b: StockBudget, count: number) {
  for (let k = 0; k < count; k++) b.reserve(now + 62_000 * k, 5)({ ok: true, data: Array(150) })
}
describe('公开日线请求数和条数分开限制', () => {
  it('每组最多发一次请求，批量日线最多预留 150 条，先来的请求未返回也不会透支', () => {
    const s = memory(),
      b = new StockBudget(s)
    fill(b, 12)
    const dispatch = now + 12 * 62_000
    const finish = b.reserve(dispatch, 5)
    expect(wait(() => b.reserve(dispatch, 5))).toBe(now + day - dispatch)
    expect(wait(() => new StockBudget(s).reserve(dispatch, 2))).toBe(now + day - dispatch)
    finish({ ok: true, data: Array(27).fill({ symbol: 'usAAPL', last: 442.818 }) })
    finish({ ok: false, data: [] })
    expect(s.getItem()).not.toMatch(/AAPL|442\.818|last|symbol/)
    expect(JSON.parse(s.getItem()).rows.at(-1)).toBe(27)
    b.reserve(dispatch, 5)({ ok: true, data: Array(139) })
    expect(wait(() => b.reserve(dispatch, 1))).toBe(60_100)
    expect(wait(() => b.reserve(dispatch + 60_100, 2))).toBe(now + day - dispatch - 60_100)
    new StockBudget(s).reserve(dispatch + 60_100, 1)
  })
  it('同一毫秒内的查询可逆序返回，价量未核实的记录也占用条数', () => {
    const s = memory(),
      b = new StockBudget(s)
    const single = b.reserve(now, 1),
      group = b.reserve(now, 4)
    group({ ok: true, data: Array(108) })
    single({ ok: true, data: [{ stale: true }, null] })
    expect(JSON.parse(s.getItem())).toEqual({ times: [now, now], rows: [2, 108], until: 0 })
    expect(wait(() => b.reserve(now + 60_099, 1))).toBe(1)
    b.reserve(now + 60_100, 2)
    expect(JSON.parse(s.getItem()).rows).toEqual([2, 108, 60])
  })
  it('按最早释放够用条数的时刻提示，源端的冷却时间也不能提前结束', () => {
    const s = memory(),
      b = new StockBudget(s)
    b.reserve(now, 1)({ data: Array(12) })
    fill(b, 13)
    const t = now + 14 * 62_000
    b.reserve(t, 1)({ data: Array(28) })
    expect(wait(() => b.reserve(t, 2))).toBe(day - (t - now))
    b.pause(t, day)
    const resumed = new StockBudget(s)
    expect(wait(() => resumed.reserve(now + day, 2))).toBe(t - now)
    resumed.reserve(t + day, 2)
    expect(JSON.parse(s.getItem()).rows).toEqual([60])
  })
  it('多次释放才足够时不错误承诺第一次过期就能查', () => {
    const b = new StockBudget()
    for (let k = 0; k < 66; k++) b.reserve(now + 62_000 * k, 1)({ data: Array(30) })
    const t = now + 70 * 62_000
    expect(wait(() => b.reserve(t, 5))).toBe(day - 66 * 62_000)
    b.reserve(now + day + 4 * 62_000, 5)
  })
  it('无存储权限、返回体损坏和组大小非法均不放宽请求限制', () => {
    const store = {
      getItem: () => {
        throw Error('denied')
      },
      setItem: () => {
        throw Error('full')
      },
    }
    const b = new StockBudget(store)
    for (const count of [NaN, 0, 1.1, 6]) expect(() => b.reserve(now, count)).toThrow('unsupported')
    b.reserve(now, 2)({ ok: true, data: 'bad' })
    b.reserve(now, 3)({ data: Array(91) })
    expect(wait(() => b.reserve(now, 1))).toBe(60_100)
  })
})
