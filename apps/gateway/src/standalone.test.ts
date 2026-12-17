import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// Stand in for the entire HTTP/process boundary. No real ports, signals,
// environment settings, feed clients or model processes are involved.
const signals = new EventEmitter()
const closeApi = vi.fn()
const server = Object.assign(new EventEmitter(), {
  listen: vi.fn(),
  close: vi.fn(),
  closeAllConnections: vi.fn(),
})
vi.mock('node:http', () => ({ createServer: () => server }))
vi.mock('node:process', () => ({ default: signals }))
vi.mock('./local', () => ({ createLocalApi: () => ({ close: closeApi }), loopback: vi.fn() }))

beforeEach(async () => {
  vi.resetModules()
  await import('./standalone')
})
afterEach(() => {
  server.removeAllListeners()
  signals.removeAllListeners()
  vi.clearAllMocks()
})

it.each(['SIGINT', 'SIGTERM'])('收到 %s 时先停止本机服务再关闭连接，仅清理一次', (signal) => {
  expect(server.listen).toHaveBeenCalledWith(5173, '127.0.0.1')
  signals.emit(signal)
  expect(closeApi).toHaveBeenCalledBefore(server.close)
  expect(server.close).toHaveBeenCalledBefore(server.closeAllConnections)
  server.emit('close')
  expect(closeApi).toHaveBeenCalledTimes(1)
  expect(signals.listenerCount('SIGINT')).toBe(0)
  expect(signals.listenerCount('SIGTERM')).toBe(0)
})

it('服务器正常关闭后移除信号钩子，不重复关闭', () => {
  server.emit('close')
  signals.emit('SIGTERM')
  expect(closeApi).toHaveBeenCalledTimes(1)
  expect(server.close).not.toHaveBeenCalled()
})
