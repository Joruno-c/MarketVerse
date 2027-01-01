import { describe, expect, it } from 'vitest'
import { DistrictPrimer } from './districtPrimer'

function setup() {
  let now = 0,
    id = 0
  const jobs = new Map<number, IdleRequestCallback>()
  const primer = new DistrictPrimer(
    (job) => {
      jobs.set(++id, job)
      return id
    },
    (handle) => {
      jobs.delete(handle)
    },
    () => now,
  )
  const seen: number[] = []
  const paint = (i: number) => {
    seen.push(i)
  }
  const spend = (i: number) => {
    paint(i)
    now += 1
  }
  const run = (time = 40) => {
    const [pair] = jobs
    if (!pair) throw Error('无待绘制的任务')
    const [key, fn] = pair
    jobs.delete(key)
    fn({ timeRemaining: () => time, didTimeout: false })
  }
  return { primer, jobs, seen, paint, spend, run }
}

describe('等候空闲时准备市值街区', () => {
  it('小街区、超过容量的场景和重复提交均不增加任务', () => {
    const { primer, jobs, run, seen, paint } = setup()
    const source = {}
    for (const n of [96, 0, 501]) primer.prime(source, n, () => true, paint)
    expect(jobs.size).toBe(0)
    primer.prime(source, 500, () => true, paint)
    primer.prime(source, 500, () => true, paint)
    expect(jobs.size).toBe(1)
    run()
    expect(seen).toHaveLength(18)
    for (let i = 0; i < 27; i++) run()
    expect(seen).toEqual(Array.from({ length: 500 }, (_, i) => i))
    primer.prime(source, 500, () => true, paint)
    expect(jobs.size).toBe(0)
  })

  it('只用浏览器实际给出的空档，每次最多绘制五毫秒，必要时取消余下工作', () => {
    const { primer, jobs, run, seen, spend } = setup()
    primer.prime({}, 128, () => true, spend)
    run(1)
    expect(seen).toHaveLength(0)
    run()
    expect(seen).toEqual([0, 1, 2, 3, 4])
    run()
    expect(seen[9]).toBe(9)
    for (let n = 0; n < 6; n++) run(0.1)
    expect(jobs.size).toBe(0)
    expect(seen).toHaveLength(10)
  })

  it('拖动、隐藏、销毁和切换街区后旧绘制回调不再工作', () => {
    const { primer, jobs, run, seen, paint } = setup()
    const source = {}
    primer.prime(source, 124, () => true, paint)
    const [old] = jobs.values()
    primer.stop()
    primer.prime(source, 124, () => true, paint)
    expect(jobs.size).toBe(0)
    primer.clear()
    primer.prime(source, 124, () => false, paint)
    old({ timeRemaining: () => 20, didTimeout: false })
    expect(seen).toEqual([])
    expect(jobs.size).toBe(1)
    run()
    expect(seen).toEqual([])
    expect(jobs.size).toBe(0)
    primer.prime({}, 125, () => true, paint)
    old({ timeRemaining: () => 20, didTimeout: false })
    expect(seen).toEqual([])
    expect(jobs.size).toBe(1)
    primer.clear()
    expect(jobs.size).toBe(0)
  })
})
