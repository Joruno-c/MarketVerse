import { expect, it, vi } from 'vitest'
import { deferred } from './testDeferred'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { VerifiedWeights } from './dottieWeights'

function example() {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'mv-weights-'))
  const path = join(folder.path, 'fixture')
  writeFileSync(path, '示例')
  return { path, remove: folder.remove }
}

it('提前校验与立即提问共用一次完整读取，一方取消时不终止另一方', async () => {
  const file = example()
  try {
    const release = deferred<string>()
    const started = deferred<AbortSignal>()
    const read = vi.fn(async (_file: string, signal: AbortSignal) => {
      if (!signal.aborted) started.resolve(signal)
      return release.promise
    })
    const cache = new VerifiedWeights(read, 'ok')
    const first = new AbortController()
    const second = new AbortController()
    const firstResult = cache.verify(file.path, first.signal)
    const io = await started.promise
    expect(await cache.current(file.path)).toBe(false)
    const listener = vi.spyOn(second.signal, 'addEventListener')
    const secondResult = cache.verify(file.path, second.signal)
    await vi.waitFor(() =>
      expect(listener).toHaveBeenCalledWith('abort', expect.any(Function), { once: true }),
    )
    first.abort()
    await expect(firstResult).rejects.toHaveProperty('name', 'AbortError')
    expect(io.aborted).toBe(false)
    release.resolve('ok')
    await secondResult
    expect(await cache.current(file.path)).toBe(true)
    expect(await cache.current(file.path + '.missing')).toBe(false)
    expect(read).toHaveBeenCalledTimes(1)
    const timing = { verifyMs: 0 }
    await cache.verify(file.path, second.signal, timing)
    expect(read).toHaveBeenCalledTimes(1)
    expect(timing.verifyMs).toBe(0)
    writeFileSync(file.path, '新内容')
    expect(await cache.current(file.path)).toBe(false)
    expect(read).toHaveBeenCalledTimes(1)
    await cache.verify(file.path, second.signal)
    expect(await cache.current(file.path)).toBe(true)
    expect(read).toHaveBeenCalledTimes(2)
  } finally {
    file.remove()
  }
})

it('最后一个窗口关闭才中止读取，取消结果即使稍后成功也不能进入缓存', async () => {
  const file = example()
  try {
    const release = deferred<string>(),
      started = deferred<AbortSignal>()
    const read = vi.fn(async (_file: string, signal: AbortSignal) => {
      started.resolve(signal)
      return release.promise
    })
    const cache = new VerifiedWeights(read, 'ok')
    const first = new AbortController()
    const checking = cache.verify(file.path, first.signal)
    const io = await started.promise
    first.abort()
    await expect(checking).rejects.toHaveProperty('name', 'AbortError')
    expect(io.aborted).toBe(true)
    release.resolve('ok')
    await cache.verify(file.path, new AbortController().signal)
    expect(read).toHaveBeenCalledTimes(2)
  } finally {
    file.remove()
  }
})

it('读完前换文件或摘要不符都不能启动推理，下一次必须重新验证', async () => {
  const file = example()
  try {
    const release = deferred<string>(),
      started = deferred<void>()
    const read = vi.fn(async () => {
      started.resolve()
      return release.promise
    })
    const cache = new VerifiedWeights(read, 'ok')
    const signal = new AbortController().signal
    const checking = cache.verify(file.path, signal)
    await started.promise
    writeFileSync(file.path, '另一份更长的文件')
    release.resolve('ok')
    await expect(checking).rejects.toThrow('weights')
    read.mockResolvedValueOnce('invalid')
    await expect(cache.verify(file.path, signal)).rejects.toThrow('weights')
    await cache.verify(file.path, signal)
    expect(read).toHaveBeenCalledTimes(3)
  } finally {
    file.remove()
  }
})
