import { describe, expect, it, vi } from 'vitest'
import { hkDirectoryText } from './asiaIndustry'
import { hkFileUrls, worldRequestLimit } from './hkFileUrls'
import { worldText } from './usTransport'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const missing = () =>
  new TypeError('No DNS answer', { cause: { code: 'ENOENT', syscall: 'getaddrinfo' } })
const streamFail = () => new TypeError('lost', { cause: { code: 'UND_ERR_SOCKET' } })
const settings = { pace: 0, maxBytes: 32, completeFile: true }

describe('港股公开目录的网络恢复', () => {
  it('只有两份完整路径可延长下载，要求严格的路径、主机和参数', () => {
    for (const urls of Object.values(hkFileUrls)) {
      const { alternate, primary } = urls
      for (const value of [alternate, new URL(alternate), new Request(alternate)])
        expect(worldRequestLimit(value)).toBe(100000)
      for (const value of [
        primary,
        alternate + '&code=hk00700',
        alternate.replace('HKG', 'NMS'),
        alternate.replace('api.github', 'sub.api.github'),
        alternate.replace('https:', 'http:'),
        alternate.replace('main', 'master'),
        alternate + '#fake',
        alternate.replace('HKG.csv', '../HKG.csv'),
      ])
        expect(worldRequestLimit(value)).toBe(25000)
    }
  })
  it.each([false, true])('无法解析主机后只从同一仓库读取一次，基金 %s', async (fund) => {
    const file = hkFileUrls[fund ? 'etf' : 'stock']
    const request = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(missing())
      .mockResolvedValueOnce(new Response('目录完成'))
    expect(await hkDirectoryText({ now: 0, request }, fund)).toBe('目录完成')
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls.map(([url]) => url)).toEqual([file.primary, file.alternate])
    for (const [, init] of request.mock.calls) {
      expect(init?.redirect).toBe('error')
      expect(init?.body).toBeUndefined()
      expect(init?.signal?.aborted).toBe(false)
    }
    expect(request.mock.calls[0][1]?.headers).toBeUndefined()
    expect(request.mock.calls[1][1]?.headers).toEqual({ Accept: 'application/vnd.github.raw+json' })
  })
  it('中断后从头读，丢弃半个文件，尊重调用方取消', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('废弃'))
      },
      pull(controller) {
        controller.error(streamFail())
      },
    })
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(stream))
      .mockResolvedValueOnce(new Response('新'))
    expect(await hkDirectoryText({ now: 0, request }, false)).toBe('新')
    const ctrl = new AbortController()
    const abort = vi.fn<typeof fetch>().mockImplementation(async () => {
      ctrl.abort()
      throw missing()
    })
    await expect(
      hkDirectoryText({ now: 0, request: abort, signal: ctrl.signal }, false),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(abort).toHaveBeenCalledOnce()
  })
  it('超时只准一次备用请求。备用失败不会递归重连', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'))
      .mockRejectedValue(streamFail())
    await expect(hkDirectoryText({ now: 0, request }, false)).rejects.toMatchObject({
      code: 'offline',
    })
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('拒绝、非网络错误、证书错误及格式异常不换地址', async () => {
    for (const error of [
      new Error('bug'),
      new Error('missing', { cause: { code: 'ENOENT', syscall: 'open' } }),
      new TypeError('TLS', { cause: { code: 'CERT_HAS_EXPIRED' } }),
    ]) {
      const request = vi.fn<typeof fetch>().mockRejectedValue(error)
      await expect(hkDirectoryText({ now: 0, request }, false)).rejects.toMatchObject({
        code: 'offline',
      })
      expect(request).toHaveBeenCalledOnce()
    }
    for (const result of [
      ...[401, 403, 404, 500, 502, 503].map((status) => new Response('no', { status })),
      new Response('cut', { status: 206 }),
      new Response('cut', { headers: { 'Content-Range': 'bytes 0-2/5' } }),
      new Response('cut', { headers: { 'Content-Length': '50' } }),
      new Response('cut', { headers: { 'Content-Length': 'invalid' } }),
      new Response(new Uint8Array([0xff])),
    ]) {
      const request = vi.fn<typeof fetch>().mockResolvedValue(result)
      await expect(hkDirectoryText({ now: 0, request }, false)).rejects.toThrow()
      expect(request).toHaveBeenCalledOnce()
    }
  })
  it('透明解压后使用解码大小上限，不能把压缩前后长度直接比较', async () => {
    for (const size of [30, 35]) {
      const request = vi.fn<typeof fetch>().mockResolvedValue(
        new Response('a'.repeat(size), {
          headers: { 'content-encoding': 'gzip', 'content-length': '20' },
        }),
      )
      const value = worldText(
        { request, now: 0 },
        new URL('https://public.example.org/test'),
        settings,
      )
      if (size === 30) expect(await value).toBe('a'.repeat(30))
      else await expect(value).rejects.toThrow()
    }
  })
  it('限流期间不尝试备用地址，保留等待时间', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('限流', { status: 429, headers: { 'retry-after': '60' } }))
    await expect(hkDirectoryText({ request, now: 0 }, false)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 60000,
    })
    await expect(hkDirectoryText({ request, now: 0 }, false)).rejects.toMatchObject({
      code: 'throttled',
    })
    expect(request).toHaveBeenCalledOnce()
  })
})
