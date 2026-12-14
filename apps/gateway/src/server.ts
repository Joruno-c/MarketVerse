import { createServer } from 'node:http'
import { demoProvider } from '@marketverse/market-engine'

/** Keep credentials and external I/O out of this demonstration server. */
export function startGateway(port = 8787) {
  const server = createServer(async (req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
      })
      res.end(JSON.stringify(body))
    }
    const host = '127.0.0.1:' + req.socket.localPort
    const { origin } = req.headers
    if (req.headers.host !== host || (origin !== undefined && origin !== 'http://' + host)) {
      return send(403, { error: '拒绝外部访问' })
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return send(405, { error: '仅支持 GET' })
    }
    const feed = demoProvider.metadata.markets.find((name) => req.url === '/v1/demo/' + name)
    if (!feed) return send(404, { error: '未找到模拟市场' })
    try {
      send(200, await demoProvider.snapshot(feed))
    } catch {
      send(503, { error: '模拟行情暂时不可用' })
    }
  })
  return server.listen(port, '127.0.0.1')
}
