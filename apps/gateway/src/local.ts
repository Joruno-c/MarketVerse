import { QuoteFileError } from '@marketverse/market-engine/server'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { ProviderError, type HistoryRange } from '@marketverse/market-engine'
import type { FeedName, Market, WorldSource } from '@marketverse/shared'
import { Feeds } from './feeds'
import { World } from './world'
import { createCommunityGateway } from './community/relay'
import { existsSync, readFileSync } from 'node:fs'
import { parseLocalEnv } from './feedSettings'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createDottie } from './dottie'

export function loopback(req: IncomingMessage) {
  const host = '127.0.0.1:' + req.socket.localPort
  const { origin } = req.headers
  return req.headers.host === host && (!origin || origin === 'http://' + host)
}

export function createLocalApi(feeds = new Feeds(), world = new World()) {
  let community: ReturnType<typeof createCommunityGateway> | undefined
  let dottie: ReturnType<typeof createDottie> | undefined
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const send = (code: number, body: unknown) => {
      res.writeHead(code, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(JSON.stringify(body))
    }
    if (!loopback(req)) return send(403, { error: '仅允许本机访问' })
    if (req.url?.startsWith('/api/dottie/')) {
      dottie ??= createDottie()
      try {
        return await dottie.handle(req, res, send)
      } catch {
        if (!res.headersSent && !res.destroyed) send(503, { code: 'unavailable' })
        return
      }
    }
    if (req.url?.startsWith('/api/community/')) {
      try {
        if (!community) {
          const test = process.env.MARKETVERSE_TEST === '1'
          const file =
            !test && existsSync('.env') ? parseLocalEnv(readFileSync('.env', 'utf8')) : {}
          community = createCommunityGateway({
            upstream: test
              ? ''
              : (process.env.COMMUNITY_SERVER ?? file.COMMUNITY_SERVER ?? '').trim(),
            directory: test ? join(tmpdir(), 'marketverse-e2e-' + process.pid) : undefined,
          })
        }
        return await community.handle(req, res)
      } catch {
        if (!res.headersSent) return send(503, { error: '社区服务暂不可用，请检查本机配置。' })
        res.end()
        return
      }
    }
    if (req.method !== 'GET') return send(405, { error: '仅支持读取' })
    if (req.url === '/api/health') return send(200, { app: 'MarketVerse', version: '2.3.0' })
    if (
      req.headers['x-marketverse'] !== '1' ||
      (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
    )
      return send(403, { error: '请从本机应用读取行情' })
    const snap = req.url?.match(/^\/api\/markets\/(US|HK|CN|CRYPTO|FX)$/)
    const series = req.url?.match(
      /^\/api\/history\/(US|HK|CN|CRYPTO)\/([A-Z0-9.-]{1,20})\/(1D|1W|1M|3M|1Y)$/,
    )
    const pulse = req.url?.match(
      /^\/api\/world\/US\/observe\?mode=finnhub&since=([1-9]\d{0,15})&id=([A-Za-z0-9.%_-]{1,200})$/,
    )
    const check = req.url?.match(
      /^\/api\/world\/(US|HK)\/supplement\?mode=tencent&since=([1-9]\d{0,15})(?:&id=([A-Za-z0-9.%_-]{1,200}))?$/,
    )
    const operation = req.url?.match(
      /^\/api\/world\/(US|HK|CN|CRYPTO)\/(board|quotes|history|stock|stocks|reference|personal|intraday|calendar|filings|events|venues)\?mode=(public|east|sample|file|bonds|szbonds|kraken|paprika)&(since|ids)=([^&]{1,9000})$/,
    )
    const filing = req.url?.match(
      /^\/api\/corporate\/(US|CN|HK)\/([A-Za-z0-9:.%_-]{1,200})(\?(?:east|local)=1)?$/,
    )
    try {
      if (pulse)
        return send(
          200,
          await world.observeUS(Number(pulse[1]), decodeURIComponent(pulse[2]), (item) =>
            feeds.observeStock(item),
          ),
        )
      if (check) {
        const id = check[3] ? decodeURIComponent(check[3]) : undefined
        return send(200, await world.supplement(check[1] as 'US' | 'HK', Number(check[2]), id))
      }
      if (filing)
        return send(
          200,
          await world.corporate(
            filing[1] as Market,
            decodeURIComponent(filing[2]),
            filing[3] === '?east=1',
            filing[3] === '?local=1',
          ),
        )
      if (operation) {
        const m = operation[1] as Market,
          mode = operation[3] as WorldSource
        if (operation[2] === 'events') {
          if (
            m === 'CRYPTO' ||
            mode !== 'public' ||
            operation[4] !== 'since' ||
            !/^[1-9]\d{0,15}$/.test(operation[5])
          )
            throw new ProviderError('unsupported')
          return send(200, await world.events(m, Number(operation[5])))
        }
        if (operation[2] === 'filings') {
          if (
            m !== 'US' ||
            mode !== 'public' ||
            operation[4] !== 'since' ||
            !/^[1-9]\d{0,15}$/.test(operation[5])
          )
            throw new ProviderError('unsupported')
          return send(200, await world.filings(Number(operation[5])))
        }
        if (operation[2] === 'board' && operation[4] === 'since' && /^\d{1,16}$/.test(operation[5]))
          return send(200, world.board(m, mode, Number(operation[5])))
        if (operation[2] !== 'board' && operation[4] === 'ids')
          return send(
            200,
            await world.detail(
              m,
              mode,
              operation[2] as
                | 'history'
                | 'quotes'
                | 'stock'
                | 'stocks'
                | 'reference'
                | 'personal'
                | 'intraday'
                | 'calendar'
                | 'venues',
              decodeURIComponent(operation[5]).split(','),
            ),
          )
      }
      if (snap) return send(200, await feeds.snapshot(snap[1] as FeedName))
      if (series)
        return send(
          200,
          await feeds.history(series[1] as Market, series[2], series[3] as HistoryRange),
        )
      return send(404, { error: '暂不支持此市场或区间' })
    } catch (e) {
      if (e instanceof QuoteFileError) return send(422, { error: e.help, code: e.code })
      const failure = e instanceof ProviderError ? e : new ProviderError('offline')
      const retry = failure.retryAfterMs
      if (operation || filing || check || pulse) {
        if (retry) res.setHeader('Retry-After', String(Math.ceil(retry / 1000)))
        const message = {
          unconfigured: '此来源需要另行授权',
          unsupported:
            operation?.[2] === 'events'
              ? '本批未核实到除息记录，或目录已过期。请刷新市场目录重试。'
              : operation?.[2] === 'calendar'
                ? '无法核实证券身份、上市日或股本资料。请刷新市场目录后重试。'
                : operation?.[2] === 'history'
                  ? '未能核实连续日线。缺少成交、公司行动或资料不一致都可能中断序列。'
                  : '请先加载对应市场或选择支持的品种',
          offline: '此数据源暂不可用，请稍后重试',
          throttled: retry
            ? '数据源限流，请约 ' + Math.ceil(retry / 1000) + ' 秒后重试'
            : '数据源限流，请稍后重试',
        }[failure.code]
        return send(failure.code === 'throttled' ? 429 : 503, {
          error: message,
          code: failure.code,
          retryAfterMs: retry,
        })
      }
      const hk = (snap ?? series)?.[1] === 'HK' ? feeds.hkMetadata() : undefined
      const hkVendor = hk?.hkVendor
      const stream = hk?.stream ?? ((snap ?? series)?.[1] === 'US' && feeds.streamingUS)
      const message = {
        unconfigured: hk?.stream
          ? '港股推送未获授权或开关冲突。请核对本机设置，关闭试点后重启可恢复原来源。'
          : '需要有效的数据授权。请在本机 .env 中填写 ' +
            (stream
              ? 'FINNHUB_API_KEY'
              : hkVendor === 'tushare'
                ? 'TUSHARE_TOKEN'
                : 'EODHD_API_TOKEN') +
            ' 并重启。',
        unsupported: hk?.stream
          ? series
            ? '港股推送未获同源历史权限'
            : hk?.hkProvider === 'futu'
              ? 'OpenD 协议或行情权限不适用'
              : '港股推送协议尚未核实，通道未开通'
          : '数据源暂不支持该资产或区间',
        offline:
          hk?.hkProvider === 'futu'
            ? '请检查本机富途 OpenD 的登录状态和港股权限'
            : '暂时无法连接数据源，请检查网络',
        throttled: '数据源限流，请稍后重试',
      }[failure.code]
      if (retry) res.setHeader('Retry-After', String(Math.ceil(retry / 1000)))
      return send(failure.code === 'throttled' ? 429 : 503, {
        error: message,
        code: failure.code,
        retryAfterMs: retry,
        stream,
        ...hk,
      })
    }
  }
  return {
    handle,
    close: () => {
      dottie?.close()
      community?.close()
      feeds.close()
      world.close()
    },
  }
}
