import { afterEach, it, expect, vi } from 'vitest'
import { setTimeout as delay } from 'node:timers/promises'
import { mainlandBatchTime, receivedTime } from './mainland'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
const sleep = vi.mocked(delay)
const row = { date: 20261214, time: 93323 }
const tick = Date.parse('2026-12-14T01:33:23.000Z')
afterEach(() => {
  sleep.mockReset()
  vi.restoreAllMocks()
})

it('沪深批次在整秒边界到达时只等剩余时间，仍需核对系统钟', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(480)
  sleep.mockImplementationOnce(async () => {
    now.mockReturnValue(500)
  })
  const received = await receivedTime(row, { now: tick - 500 }, 0)
  expect(sleep).toHaveBeenCalledWith(20, undefined, { signal: undefined })
  expect(received).toBe(tick)
  expect(mainlandBatchTime(row, received)).toBe('2026-12-14T01:33:23.000Z')
  expect(await receivedTime(row, { now: tick }, 0)).toBe(tick + 500)
  expect(sleep).toHaveBeenCalledTimes(1)
  expect(() => mainlandBatchTime(row, tick - 1)).toThrow()
})
it('计时器提前一毫秒返回时只在一秒预算内重试，仍未到达则丢弃该批次', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(0)
  sleep.mockImplementationOnce(async () => {
    now.mockReturnValue(348)
  })
  sleep.mockImplementationOnce(async () => {
    now.mockReturnValue(350)
  })
  expect(await receivedTime(row, { now: tick - 349 }, 0)).toBe(tick + 1)
  expect(sleep.mock.calls.map((args) => args[0])).toEqual([349, 3])
  now.mockReturnValue(0)
  sleep.mockImplementationOnce(async () => {
    now.mockReturnValue(998)
  })
  await expect(receivedTime(row, { now: tick - 999 }, 0)).rejects.toThrow()
  expect(sleep.mock.calls.map((args) => args[0])).toEqual([349, 3, 999, 1])
})
it('再次等候时收到取消信号，不采用批次', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(0)
  const ctrl = new AbortController()
  sleep.mockImplementationOnce(async () => {
    now.mockReturnValue(298)
  })
  sleep.mockImplementationOnce(async () => {
    now.mockReturnValue(302)
    ctrl.abort()
  })
  await expect(
    receivedTime(row, { now: tick - 300, signal: ctrl.signal }, 0),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(sleep).toHaveBeenCalledTimes(2)
})
it('快照比本机超前一秒以上、钟未前进、非法批次均不能放行', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(100)
  await expect(receivedTime(row, { now: tick - 1001 }, 100)).rejects.toThrow()
  await expect(receivedTime({ ...row, date: 20260230 }, { now: tick }, 100)).rejects.toThrow()
  await expect(receivedTime({ ...row, time: '093323' }, { now: tick }, 100)).rejects.toThrow()
  expect(sleep).not.toHaveBeenCalled()
  await expect(receivedTime(row, { now: tick - 1000 }, 100)).rejects.toThrow()
  expect(sleep).toHaveBeenCalledTimes(1)
})
it('中断获取时终止整秒等待，不再读取行情', async () => {
  const ctrl = new AbortController()
  vi.spyOn(Date, 'now').mockReturnValue(100)
  sleep.mockImplementationOnce(async () => {
    ctrl.abort()
  })
  await expect(
    receivedTime(row, { now: tick - 1, signal: ctrl.signal }, 100),
  ).rejects.toMatchObject({ name: 'AbortError' })
  await expect(
    receivedTime(row, { now: tick - 1, signal: ctrl.signal }, 100),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(sleep).toHaveBeenCalledTimes(1)
})
