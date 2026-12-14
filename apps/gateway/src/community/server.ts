import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createCommunity, type CommunityOptions } from './index'

export function serverDirectory() {
  return join(homedir(), '.marketverse', 'community-server')
}

// The independent process exposes only this community API. Never mount
// portfolio, market, credentials, static directory or admin endpoints.
export function startCommunity(options: CommunityOptions & { port?: number } = {}) {
  const api = createCommunity({ ...options, directory: options.directory ?? serverDirectory() })
  const server = createServer(
    {
      headersTimeout: 10000,
      requestTimeout: 15000,
      keepAliveTimeout: 5000,
      maxHeaderSize: 8192,
    },
    api.handle,
  )
  server.maxConnections = 64
  server.on('close', api.close)
  return server.listen(options.port ?? 8790, '127.0.0.1')
}
