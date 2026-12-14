import { setTimeout as wait } from 'node:timers/promises'
import { ProviderError } from '../../provider'
import type { WorldOptions } from './types'

type Channel = { tail: Promise<void>; next: number; blocked: number }
const lanes = new Map<string, Channel>()
type FetchOptions = {
  pace: number
  maxBytes: number
  headers?: Record<string, string>
  encoding?: string
  onDispatch?: () => void
  alpacaRateLimit?: boolean
  retryFloorMs?: number
  pauseOnForbidden?: boolean
  redirectTo?: (location: string) => URL
  retryPublicFile?: boolean
}

const interrupted = new Set([
  'ECONNRESET',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
])
function connectionBroke(e: unknown) {
  const cause = e instanceof Error ? e.cause : undefined
  return record(cause) && typeof cause.code === 'string' && interrupted.has(cause.code)
}
class TemporaryFailure extends ProviderError {
  constructor() {
    super('offline')
  }
}

/** One queue per origin for all local requests, including other tabs. Tokens,
 * authenticated URLs, and provider response text never enter errors or logs. */
export async function worldBytes(
  o: WorldOptions,
  url: URL,
  config: FetchOptions,
): Promise<ArrayBuffer> {
  if (url.protocol !== 'https:') throw new ProviderError('unsupported')
  const lane = lanes.get(url.origin) ?? { tail: Promise.resolve(), next: 0, blocked: 0 }
  lanes.set(url.origin, lane)
  const load = async () => {
    o.signal?.throwIfAborted()
    if (Date.now() < lane.blocked) throw new ProviderError('throttled', lane.blocked - Date.now())
    if (Date.now() < lane.next) await wait(lane.next - Date.now(), undefined, { signal: o.signal })
    o.signal?.throwIfAborted()
    lane.next = Date.now() + config.pace
    const timeout = AbortSignal.timeout(25_000)
    const signal = o.signal ? AbortSignal.any([o.signal, timeout]) : timeout
    config.onDispatch?.()
    let r = await o.request(url.toString(), {
      headers: config.headers,
      redirect: config.redirectTo ? 'manual' : 'error',
      signal,
    })
    if (config.redirectTo && r.status === 302) {
      await r.body?.cancel().catch(() => {})
      const target = config.redirectTo(r.headers.get('location') ?? '')
      // Signed object requests must never inherit provider keys or follow another redirect.
      r = await o.request(target.toString(), { redirect: 'error', signal })
    }
    if (
      config.alpacaRateLimit &&
      (r.status === 429 || r.headers.get('x-ratelimit-remaining') === '0')
    ) {
      const reset = Number(r.headers.get('x-ratelimit-reset')) * 1000
      lane.blocked = Math.max(
        lane.blocked,
        Number.isSafeInteger(reset) && reset > Date.now() ? reset : Date.now() + 60_000,
      )
    }
    if (!r.ok || !r.body || Number(r.headers.get('content-length')) > config.maxBytes) {
      await r.body?.cancel().catch(() => {})
      if (
        r.status === 429 ||
        (r.status === 403 && config.pauseOnForbidden) ||
        (r.status === 503 && r.headers.has('retry-after'))
      ) {
        const value = r.headers.get('retry-after')
        const delay =
          value && /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value ?? '') - Date.now()
        const retry = Math.max(
          config.retryFloorMs ?? 0,
          Number.isSafeInteger(delay) && delay > 0 ? delay : 60_000,
        )
        const blockedAt = Date.now()
        lane.blocked = Math.max(lane.blocked, blockedAt + retry)
        throw new ProviderError('throttled', lane.blocked - blockedAt)
      }
      if (
        config.retryPublicFile &&
        [500, 502, 503, 504].includes(r.status) &&
        !r.headers.has('retry-after')
      )
        throw new TemporaryFailure()
      if (r.status === 401 || r.status === 403) throw new ProviderError('unconfigured')
      if (r.status === 404) throw new ProviderError('unsupported')
      throw new ProviderError('offline')
    }
    const reader = r.body.getReader()
    let size = 0
    const chunks: Uint8Array[] = []
    try {
      for (;;) {
        signal.throwIfAborted()
        const part = await reader.read()
        if (part.done) break
        size += part.value.byteLength
        if (size > config.maxBytes) throw new ProviderError('offline')
        chunks.push(part.value)
      }
      const bytes = new Uint8Array(size)
      let at = 0
      for (const chunk of chunks) {
        bytes.set(chunk, at)
        at += chunk.byteLength
      }
      return bytes.buffer
    } finally {
      await reader.cancel().catch(() => {})
    }
  }
  const result = lane.tail.then(load)
  lane.tail = result.then(
    () => {},
    () => {},
  )
  try {
    return await result
  } catch (e) {
    o.signal?.throwIfAborted()
    // A second attempt must rejoin the same paced queue. Only the public
    // exchange and industry files opt in. Never repeat a metered request,
    // redirect, refused request, invalid payload or exceeded byte limit.
    if (
      config.retryPublicFile &&
      !config.headers &&
      !config.onDispatch &&
      !config.redirectTo &&
      !config.alpacaRateLimit &&
      !url.username &&
      !url.password &&
      (e instanceof TemporaryFailure || connectionBroke(e))
    ) {
      return worldBytes(o, url, { ...config, retryPublicFile: false })
    }
    if (e instanceof ProviderError) throw e
    throw new ProviderError('offline')
  }
}
export async function worldText(o: WorldOptions, url: URL, config: FetchOptions): Promise<string> {
  const bytes = await worldBytes(o, url, config)
  try {
    return new TextDecoder(config.encoding ?? 'utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new ProviderError('offline')
  }
}
export async function worldJson(o: WorldOptions, url: URL, config: FetchOptions): Promise<unknown> {
  const raw = await worldText(o, url, config)
  try {
    return JSON.parse(raw)
  } catch {
    throw new ProviderError('offline')
  }
}
export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
export function numberOf(value: unknown) {
  if (
    typeof value === 'string' &&
    value.length <= 60 &&
    /^-?\d+(?:\.\d+)?(?:e[+-]?\d{1,3})?$/i.test(value)
  )
    value = Number(value)
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}
export function positive(value: unknown) {
  const v = numberOf(value)
  return v !== undefined && v > 0 ? v : undefined
}
export function unsigned(value: unknown) {
  const v = numberOf(value)
  return v !== undefined && v >= 0 ? v : undefined
}
export function safeLabel(v: unknown, max = 200) {
  if (typeof v !== 'string' || v.length > max || /[\p{Cc}\p{Cf}]/u.test(v)) return
  const clean = v.trim()
  return clean || undefined
}
export function parseDay(value: unknown, now: number) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return
  const time = Date.parse(value)
  if (time > 0 && time <= now && new Date(time).toISOString().startsWith(value)) return time / 1000
}
export function ascHistory(byTime: Map<number, number>) {
  const points = [...byTime.entries()]
    .sort(([a], [b]) => a - b)
    .map(([time, value]) => ({ time, value }))
  if (points.length < 2) throw new ProviderError('unsupported')
  return points
}
