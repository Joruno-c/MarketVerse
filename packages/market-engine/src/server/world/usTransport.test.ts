import { it, expect, vi } from 'vitest'
import { worldText } from './usTransport'

const config = { pace: 0, maxBytes: 20, retryPublicFile: true }
const url = (key: string) => new URL('https://' + key + '.example.org/data')
const ok = () => new Response('公开资料')
it('公共整表遇到一次传输中断后重新排队，不把未读完的字节接到下一批', async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError('disconnected', { cause: { code: 'ECONNRESET' } }))
    .mockResolvedValueOnce(ok())
  const address = url('interrupt')
  expect(await worldText({ request, now: 0 }, address, config)).toBe('公开资料')
  expect(request.mock.calls.map((q) => q[0])).toEqual([address.href, address.href])
  const requeue = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response('busy', { status: 502 }))
    .mockResolvedValueOnce(ok())
  expect(await worldText({ request: requeue, now: 0 }, address, config)).toBe('公开资料')
  expect(requeue).toHaveBeenCalledTimes(2)
})
it('连续网关错误最多请求两次，其他请求不受影响', async () => {
  for (const [n, options] of [
    [2, config],
    [1, { ...config, retryPublicFile: false }],
    [1, { ...config, headers: {} }],
    [1, { ...config, onDispatch: () => {} }],
    [1, { ...config, redirectTo: () => url('other') }],
  ] as const) {
    const request = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response(null, { status: 503 }))
    await expect(worldText({ request, now: 0 }, url('gateway'), options)).rejects.toMatchObject({
      code: 'offline',
    })
    expect(request).toHaveBeenCalledTimes(n)
  }
})
it.each([403, 404, 429, 503, 504, 200])(
  '拒绝、限流、带等待指令或超长的响应只处理一次，状态 %i',
  async (status) => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response('x'.repeat(60), {
          status,
          headers: status >= 500 ? { 'Retry-After': '1' } : {},
        }),
      )
    await expect(worldText({ request, now: 0 }, url('status' + status), config)).rejects.toThrow()
    expect(request).toHaveBeenCalledOnce()
  },
)
it('排队重试前若用户离开，则中止公共请求', async () => {
  const ctrl = new AbortController()
  const request = vi.fn<typeof fetch>().mockImplementation(async () => {
    ctrl.abort()
    return new Response(null, { status: 502 })
  })
  await expect(
    worldText({ request, signal: ctrl.signal, now: 0 }, url('cancelled'), config),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(request).toHaveBeenCalledOnce()
})
