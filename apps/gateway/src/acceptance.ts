import { FeedDiagnostics } from './feedDiagnostics'
import { setTimeout as wait } from 'node:timers/promises'
import { ProviderError, quotes, hkTradeSegment } from '@marketverse/market-engine'
import { createHkProvider, hkOpenDAllowed } from './hkProvider'
import {
  type FeedObserver,
  hkPilotListings,
  hkLiveSource,
  equityUniverse,
  fetchEquities,
  fetchEquitySeries,
  fetchFx,
  KrakenTicker,
  UsLive,
} from '@marketverse/market-engine/server'
import type { RealRow } from '@marketverse/shared'

type Keys = {
  us: string
  hk: string
  eod: string
  hkVendor?: 'tushare' | 'eodhd'
  hkLiveEnabled?: boolean
  hkOpenD?: boolean
  hkLiveKey?: string
}
export const individualChecks = [
  'finnhub',
  'tushare',
  'eodhd-us',
  'eodhd-cn',
  'eodhd-hk',
  'hk-live',
] as const
export type IndividualCheck = (typeof individualChecks)[number]
type Stream = { observer?: FeedObserver; read(): Promise<RealRow[]>; close(): void }
type Result = { name: string; at: string; ok: boolean; evidence: string }
const limited: typeof fetch = (url, options) =>
  fetch(url, { ...options, signal: AbortSignal.timeout(12000), redirect: 'error' })
const providers = {
  request: limited,
  kraken: (): Stream => new KrakenTicker(),
  finnhub: (token: string): Stream => new UsLive(token),
  pause: (ms: number) => wait(ms),
}
const errors = {
  offline: '网络不可用或返回数据未通过校验',
  unconfigured: '授权无效或缺少对应市场权限',
  unsupported: '不支持该样本',
  throttled: '触发限流或额度不足',
}
const credential = (value: string) => value.trim() && value.trim().toLowerCase() !== 'demo'
function age(row: RealRow) {
  const seconds = Math.round((Date.now() - Date.parse(row.timestamp)) / 1000)
  return seconds < 0 ? '源时间领先本机 ' + -seconds + ' 秒，检查时钟' : '距报价 ' + seconds + ' 秒'
}
class Incomplete extends Error {
  constructor(
    readonly reason:
      | 'snapshot'
      | 'minute'
      | 'reconnect'
      | 'mismatch'
      | 'hkSwitch'
      | 'hkProtocol'
      | 'hkClosed'
      | 'hkTimeout'
      | 'hkQuiet',
  ) {
    super()
  }
}
const incomplete = {
  hkSwitch: '试点开关关闭或与港股延迟源开关、旧密钥冲突',
  hkClosed: '当前不在港股连续交易时段，未连接本机 OpenD，未验证',
  hkProtocol: '尚未核实港股推送协议，未联网',
  hkTimeout: '港股订阅确认超时，未完成五个港元柜台核验',
  hkQuiet: '已确认订阅，观察期内无合格新成交',
  snapshot: '固定样本不全或无日累计量，未验证日线',
  reconnect: '未从指定来源取得目标样本',
  mismatch: '独立核对与完整分钟量不一致，本轮不通过',
  minute: '已收到快照，但重订后没有完整成交分钟。请在交易活跃时复验',
}

// This exercises the production adapters without importing a personal catalogue, caches or ledger.
// Never interpolate upstream errors, response bodies, URLs, identifiers or credential values.
export async function verifyFeeds(
  keys?: Keys,
  io: typeof providers & { hkLive?: (key: string) => Stream } = providers,
  emit: (result: Result) => void = () => {},
  only?: IndividualCheck,
) {
  if (only !== undefined && (!keys || !individualChecks.includes(only)))
    throw new Error('单项验收需要指定个人授权来源')
  const results: Result[] = []
  const held = new Set<string>()
  async function check(name: string, vendor: string, work: () => Promise<string>, key?: string) {
    let ok = false
    let evidence = ''
    try {
      if (key !== undefined && !credential(key)) evidence = '未配置个人授权，未验证'
      else if (held.has(vendor)) evidence = '上游已返回限流，暂停同源请求'
      else {
        evidence = await work()
        ok = true
      }
    } catch (error) {
      const problem = error instanceof ProviderError ? error : new ProviderError('offline')
      evidence = error instanceof Incomplete ? incomplete[error.reason] : errors[problem.code]
      if (problem.code === 'throttled') {
        held.add(vendor)
        evidence += '，至少等待 ' + Math.ceil((problem.retryAfterMs || 60000) / 1000) + ' 秒'
      }
    }
    const result = { name, ok, evidence, at: new Date().toISOString() }
    results.push(result)
    emit(result)
  }
  function stock(
    market: 'HK' | 'US' | 'CN',
    key?: string,
    hkVendor: 'tushare' | 'eodhd' = 'tushare',
  ) {
    const vendor = market === 'HK' && hkVendor === 'tushare' ? 'Tushare' : 'EODHD'
    const name = vendor + ' ' + market + (key === undefined ? ' 公开' : ' 个人')
    return check(
      name,
      vendor,
      async () => {
        const catalogue = equityUniverse(market, key ?? '')
        const symbol = { US: 'AAPL', CN: '600519.SH', HK: '0700.HK' }[market]
        const sample = catalogue.find((q) => q.symbol === symbol)!
        const rows = await fetchEquities(market, key ?? '', io.request, false, hkVendor)
        const row = rows.find((r) => r.id === sample.id)
        if (row?.volume === undefined || rows.length !== catalogue.length)
          throw new Incomplete('snapshot')
        const elapsed = age(row)
        const { points } = await fetchEquitySeries(sample, key ?? '', io.request, false, hkVendor)
        const timing =
          vendor === 'Tushare'
            ? '交易日 ' + row.timestamp.slice(0, 10)
            : '源时间 ' + row.timestamp + '，' + elapsed
        return (
          rows.length +
          ' 项 · ' +
          symbol +
          ' ' +
          sample.currency +
          ' · ' +
          timing +
          ' · 有日累计量 ' +
          rows.filter((r) => r.volume !== undefined).length +
          ' 项 · 未复权日线 ' +
          points.length +
          ' 日，末日 ' +
          new Date(points.at(-1)!.time * 1000).toISOString().slice(0, 10)
        )
      },
      key,
    )
  }
  async function stream(market: 'US' | 'CRYPTO', open: () => Stream) {
    const live = open()
    const vendor = market === 'US' ? 'Finnhub' : 'Kraken'
    const sample = quotes.find(
      (q) => q.market === market && q.symbol === (market === 'US' ? 'AAPL' : 'BTC'),
    )!
    try {
      const initial = await live.read()
      if (!initial.some((r) => r.id === sample.id && r.source === vendor))
        throw new Incomplete('reconnect')
      live.close()
      await io.pause(3200)
      const start = Date.now()
      const diagnostics = new FeedDiagnostics(market, vendor, market === 'CRYPTO', start)
      live.observer = diagnostics.observe
      let minute: RealRow | undefined
      let rows: RealRow[] = []
      // Discard the partial opening minute. Only a fresh, sealed bar proves a working trade feed.
      for (let i = 0; i < 66; i++) {
        if (i) await io.pause(2000)
        rows = await live.read()
        const candidates = rows.filter(
          (r) =>
            r.source === vendor &&
            r.minutes &&
            r.minutes.id === r.id &&
            r.minutes.source === vendor &&
            r.minutes.market === market &&
            r.minutes.current.start % 60000 === 0 &&
            r.minutes.current.start >= start &&
            r.minutes.current.start + 62000 <= Date.now() &&
            r.minutes.unit === (market === 'US' ? 'shares' : 'base') &&
            r.minutes.current.volume > 0,
        )
        for (const candidate of candidates) {
          const status = diagnostics.minutes.compare(candidate, Date.now())
          if (status === 'mismatch') throw new Incomplete('mismatch')
          if (status === 'match') minute ??= candidate
        }
        if (minute) break
      }
      const quote = rows.find((r) => r.id === sample.id && r.source === vendor)
      const asset = quotes.find((q) => q.market === market && q.id === minute?.id)
      if (!quote) throw new Incomplete('reconnect')
      if (!asset || !minute?.minutes) throw new Incomplete('minute')
      const s = diagnostics.summary()
      return (
        '主动断开后重订成功 · ' +
        rows.length +
        ' 项 · ' +
        sample.symbol +
        ' USD · ' +
        age(quote) +
        ' · ' +
        asset.symbol +
        ' 完整分钟 ' +
        new Date(minute.minutes.current.start).toISOString() +
        (market === 'US' ? '（股）· 逐笔独立核对' : '（基础币）· OHLC 独立核对') +
        '差异 0 · 窗口 ' +
        new Date(start).toISOString() +
        ' 至 ' +
        new Date().toISOString() +
        ' · 确认 ' +
        (s.confirmationRate === null ? '不可计算' : s.confirmed + '/' + s.requested) +
        ' · ' +
        (market === 'US' ? '有效新成交' : '成交触发的 ticker 更新') +
        '覆盖 ' +
        s.active +
        '/' +
        s.requested +
        ' · 初始快照 ' +
        s.snapshots +
        ' · 重复 ' +
        s.duplicates +
        ' · 拒绝 ' +
        s.rejected +
        ' · 断线 ' +
        s.disconnects
      )
    } finally {
      live.close()
      live.observer = undefined
    }
  }
  if (keys && only === 'hk-live') {
    await check(
      '港股试点 · 港元柜台',
      'HK',
      async () => {
        if (!keys.hkLiveEnabled || keys.hkVendor === 'eodhd') throw new Incomplete('hkSwitch')
        if (keys.hkOpenD) {
          if (!hkOpenDAllowed(keys)) throw new Incomplete('hkSwitch')
          if (hkTradeSegment(Date.now()) === undefined) throw new Incomplete('hkClosed')
        }
        const feed = keys.hkOpenD ? createHkProvider(keys)?.stream : io.hkLive?.(keys.hkLiveKey!)
        if (!feed) throw new Incomplete('hkProtocol')
        const start = Date.now()
        const diagnostics = new FeedDiagnostics('HK', hkLiveSource, true, start)
        const ids = new Set(hkPilotListings.map((q) => q.id))
        const confirmed = new Set<string>()
        feed.observer = (event) => {
          if (!ids.has(event.id)) return
          if (event.kind === 'confirm') confirmed.add(event.id)
          if (event.kind === 'disconnect' || event.kind === 'denied' || event.kind === 'request')
            confirmed.delete(event.id)
          diagnostics.observe(event)
        }
        try {
          for (let i = 0; i <= 15; i++) {
            if (i) await io.pause(1000)
            const rows = await feed.read()
            if (diagnostics.summary().noPermission) throw new ProviderError('unconfigured')
            const { updates } = diagnostics.payload(rows)
            const prints = updates.filter(
              (event) =>
                confirmed.has(event.id) &&
                Date.parse(event.timestamp) >= start &&
                Date.now() - Date.parse(event.timestamp) <= 15000,
            )
            if (confirmed.size === 5 && prints.length)
              return (
                '已确认 5 / 5 个港元柜台，新成交 ' +
                prints.length +
                ' / 5。短检查不代表完成整日试点。'
              )
          }
          throw new Incomplete(confirmed.size === 5 ? 'hkQuiet' : 'hkTimeout')
        } finally {
          feed.close()
          feed.observer = undefined
        }
      },
      keys.hkOpenD ? undefined : (keys.hkLiveKey ?? ''),
    )
    return results
  }
  const jobs: Promise<void>[] = []
  if (!only) {
    jobs.push(
      check('Kraken 公开', 'Kraken', () => stream('CRYPTO', io.kraken)),
      check('ECB 公开', 'ECB', async () => {
        const fx = await fetchFx(io.request)
        return fx.source + ' · USD/HKD/CNY · 参考日 ' + fx.asOf
      }),
      // Serialize EODHD probes so a rate-limit signal stops the entire vendor.
      stock('US').then(async () => {
        if (keys?.hkVendor === 'eodhd') await stock('HK', keys.eod, 'eodhd')
      }),
    )
  }
  if (keys && (!only || only === 'finnhub'))
    jobs.push(
      check('Finnhub US 个人', 'Finnhub', () => stream('US', () => io.finnhub(keys.us)), keys.us),
    )
  if (keys && (only === 'tushare' || (!only && keys.hkVendor !== 'eodhd')))
    jobs.push(stock('HK', keys.hk))
  await Promise.all(jobs)
  if (keys && (!only || only === 'eodhd-us')) await stock('US', keys.eod)
  if (keys && (!only || only === 'eodhd-cn')) await stock('CN', keys.eod)
  // Single-provider checks stay independent of the app's selected HK source.
  if (keys && only === 'eodhd-hk') await stock('HK', keys.eod, 'eodhd')
  return results
}
