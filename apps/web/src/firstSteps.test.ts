import { describe, expect, it, vi } from 'vitest'
import { quotes, hkLiveSource } from '@marketverse/market-engine'
import { initialStep, rememberStep, steps, guideKey } from './firstSteps'
import type { Context } from './dottieGuide'

const context: Context = {
  market: 'US',
  q: quotes[0],
  real: false,
  empire: false,
  frozen: false,
  stars: 0,
}

describe('Dottie 的本机路线', () => {
  it('首次引导也区分日线与单个参考报价', () => {
    const first = (source: string) =>
      steps({
        ...context,
        real: true,
        q: { ...quotes[0], worldQuote: true, source, mode: 'delayed' },
      })[1]
    const day = first('AShareAPI · 交易日日线（仅日期）')
    expect(day.target).toBe('chart')
    expect(day.text).toContain('收盘线')
    expect(day.heading).not.toContain('一根 K 线')
    expect(first('EODHD · 单股收盘').target).toBe('table')
    expect(first('Finnhub · 逐笔成交').target).toBe('intraday')
  })
  it('动态跟随当前证券和行情能力，缺价和组合不跳进不匹配的图表', () => {
    expect(steps(context).map((x) => x.target)).toEqual(['table', 'chart', 'building'])
    const tencent = quotes.find((q) => q.symbol === '0700.HK')!
    const hk = steps({
      ...context,
      market: 'HK',
      real: true,
      q: { ...tencent, mode: 'live', source: hkLiveSource },
    })
    expect(hk[1].target).toBe('intraday')
    expect(hk[1].heading).toContain('0700.HK')
    expect(
      steps({ ...context, real: true, q: { ...quotes[0], source: 'Finnhub' } })[1].target,
    ).toBe('intraday')
    expect(steps({ ...context, frozen: true, real: true })[1].target).toBe('status')
    expect(steps({ ...context, empire: true })[1].target).toBe('desk')
    expect(steps({ ...context, q: undefined })[2].target).toBe('landmarks')
  })

  it('只有有限的步数或关闭标记，禁用存储也可继续', () => {
    try {
      const store = new Map<string, string>()
      vi.stubGlobal('localStorage', {
        getItem: (k: string) => store.get(k),
        setItem: (k: string, v: string) => store.set(k, v),
      })
      expect(initialStep()).toBe(0)
      rememberStep(1)
      expect(initialStep()).toBe(1)
      expect([...store]).toEqual([[guideKey, '1']])
      rememberStep('closed')
      expect(initialStep()).toBe('closed')
      store.set(guideKey, '-99')
      expect(initialStep()).toBe(0)
      vi.stubGlobal('localStorage', null)
      expect(() => rememberStep('closed')).not.toThrow()
      expect(initialStep()).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
