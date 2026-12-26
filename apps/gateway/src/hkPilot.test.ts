import { expect, it } from 'vitest'
import { fixturePilot, pilotMain } from './hkPilot'
it('无参数与未获准试点只给出用法或待验，拒绝在命令行传入配置', async () => {
  const lines: string[] = []
  const out = (line: string) => lines.push(line)
  expect(await pilotMain([], out)).toBe(2)
  expect(await pilotMain(['--live'], out)).toBe(2)
  expect(await pilotMain(['--fixture', 'secret-data'], out)).toBe(2)
  expect(lines.join('')).not.toContain('secret-data')
  expect(lines.join('')).toContain('未核实')
})
it('港元柜台 5 × 2，上午下午独立重订，按港股交易日分开，释放连接，汇总不含逐笔', async () => {
  const days = await fixturePilot()
  expect(days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15'])
  const cells = days.flatMap((d) => d.cells)
  expect(cells).toHaveLength(10)
  for (const day of days) {
    expect(day.closed).toBe(true)
    expect(day.segments).toBe(2)
    for (const cell of day.cells) {
      expect(cell).toMatchObject({
        subscriptions: 2,
        confirmed: 2,
        denied: 0,
        minutes: 328,
        mismatches: 0,
        p95ReceiptMs: 100,
        p95AppliedMs: null,
        quota: null,
        issues: [],
        continuous: true,
      })
      expect(cell.trades).toBe(330)
    }
  }
  const report = JSON.stringify(days)
  for (const key of ['fingerprint', 'tradeId', 'API_KEY', 'price', 'sample-raw', 'HKEX:stock'])
    expect(report).not.toContain(key)
})
it('演练跨段断线、退避、缺成交和不一致，不能把不完整交易日记为通过', async () => {
  const [first, second] = await fixturePilot(true)
  expect(first.closed && second.closed).toBe(true)
  expect(first.cells[0].issues).toContain('连接中断')
  expect(second.cells[0].issues).toContain('限流')
  expect(second.cells[1].issues).toContain('无有效成交')
  expect(second.cells[1].minutes).toBe(0)
  expect(second.cells[2].issues).toContain('分钟不一致')
  expect(second.cells[2].mismatches).toBeGreaterThan(0)
  for (const cell of first.cells.concat(second.cells)) expect(cell.continuous).toBe(false)
})
it('离线命令以显式合成标签输出两天摘要及独立故障演练', async () => {
  const lines: string[] = []
  expect(await pilotMain(['--fixture'], (line) => lines.push(line))).toBe(0)
  expect(lines).toHaveLength(1)
  const summary = JSON.parse(lines[0])
  expect(summary.mode).toContain('合成')
  expect(summary.days).toHaveLength(2)
  expect(summary.drill).toHaveLength(2)
})
