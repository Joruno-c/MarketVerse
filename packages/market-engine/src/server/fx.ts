import type { FxSnapshot } from '@marketverse/shared'
import { z } from 'zod'
import { ProviderError } from '../provider'

const daily = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml'
const mirror = 'https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR&quotes=USD,HKD,CNY'
const dayMs = 86_400_000
const berlin = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
})

// Gregorian Easter (Oudin). Use UTC only as an integer representation of civil dates.
function easter(year: number) {
  const century = Math.floor(year / 100)
  const golden = year % 19
  const correction = Math.floor((century - Math.floor((century - 17) / 25)) / 3)
  const epact = (century - Math.floor(century / 4) - correction + 19 * golden + 15) % 30
  const adjusted = epact === 29 || (epact === 28 && golden > 10) ? epact - 1 : epact
  const fullMoon = Date.UTC(year, 2, 21 + adjusted)
  return fullMoon + (7 - new Date(fullMoon).getUTCDay()) * dayMs
}

function publishingDay(day: number) {
  const date = new Date(day)
  if ([0, 6].includes(date.getUTCDay())) return false
  if (['01-01', '05-01', '12-25', '12-26'].includes(date.toISOString().slice(5, 10))) return false
  const sunday = easter(date.getUTCFullYear())
  return day !== sunday - 2 * dayMs && day !== sunday + dayMs
}

// The ECB supplies a date, not a quote timestamp. Allow one hour after the usual 16:00 release.
function isCurrent(asOf: string, now: number) {
  const parts = Object.fromEntries(
    berlin.formatToParts(now).map(({ type, value }) => [type, Number(value)]),
  )
  let day = Date.UTC(parts.year, parts.month - 1, parts.day)
  if (publishingDay(day)) {
    if (asOf === new Date(day).toISOString().slice(0, 10)) return true
    if (parts.hour >= 17) return false
  }
  do {
    day -= dayMs
  } while (!publishingDay(day))
  return asOf === new Date(day).toISOString().slice(0, 10)
}

function units(value: string | undefined) {
  const match = /^(0|[1-9]\d{0,2})(?:\.(\d{1,8}))?$/.exec(value ?? '')
  if (!match) throw new ProviderError('offline')
  const scaled = BigInt(match[1] + (match[2] ?? '').padEnd(8, '0'))
  if (scaled <= 0n) throw new ProviderError('offline')
  return scaled
}

function snapshot(
  source: string,
  asOf: string,
  euro: Map<string, string>,
  now: number,
): FxSnapshot {
  if (!isCurrent(asOf, now)) throw new ProviderError('offline')
  const usd = units(euro.get('USD'))
  const cross = (currency: 'HKD' | 'CNY') => {
    const local = units(euro.get(currency))
    // Round half up to twelve decimal places before crossing the numeric FxRates boundary.
    const scaled = Number((usd * 1_000_000_000_000n + local / 2n) / local)
    if (!Number.isSafeInteger(scaled) || scaled <= 0) throw new ProviderError('offline')
    return scaled / 1e12
  }
  return { source, asOf, rates: { USD: 1, HKD: cross('HKD'), CNY: cross('CNY') } }
}

// Match only the ECB daily Cube grammar. No XML entity resolution or generic XML evaluation.
function parseDaily(xml: string, now: number) {
  if (
    !/^(?:<\?xml [^<>]*\?>\s*)?<gesmes:Envelope\b[^<>]*>/.test(xml.trimStart()) ||
    xml.includes('<!')
  ) {
    throw new ProviderError('offline')
  }
  const group =
    /<Cube>\s*<Cube\s+time=(['"])(\d{4}-\d\d-\d\d)\1\s*>([\s\S]+?)<\/Cube>\s*<\/Cube>\s*<\/gesmes:Envelope>\s*$/.exec(
      xml,
    )
  if (!group) throw new ProviderError('offline')
  const rates = new Map<string, string>()
  const row = /<Cube\s+currency=(['"])([A-Z]{3})\1\s+rate=(['"])([\d.]+)\3\s*\/>/g
  const rest = group[3].replace(row, (_, _quote, currency: string, _mark, value: string) => {
    if (rates.has(currency)) throw new ProviderError('offline')
    rates.set(currency, value)
    return ''
  })
  if (rest.trim()) throw new ProviderError('offline')
  return snapshot('ECB 每日参考汇率 · 交叉折算', group[2], rates, now)
}

const mirrorRows = z
  .array(
    z.object({
      date: z.iso.date(),
      base: z.literal('EUR'),
      quote: z.enum(['USD', 'CNY', 'HKD']),
      rate: z.number().positive(),
    }),
  )
  .length(3)

function parseMirror(body: string, now: number) {
  const rows = mirrorRows.parse(JSON.parse(body))
  const asOf = rows[0].date
  if (!rows.every((row) => row.date === asOf)) throw new ProviderError('offline')
  const rates = new Map(rows.map((row) => [row.quote, String(row.rate)]))
  return snapshot('ECB（经 Frankfurter）每日参考汇率 · 交叉折算', asOf, rates, now)
}

function retryDelay(header: string | null, now: number) {
  if (!header) return undefined
  const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - now
  return Number.isSafeInteger(delay) && delay > 0 ? delay : undefined
}

async function readBody(response: Response, now: number) {
  if (response.status !== 200 || !response.body) {
    await response.body?.cancel()
    const delay = retryDelay(response.headers.get('retry-after'), now)
    if (response.status === 429 || (response.status === 503 && delay)) {
      throw new ProviderError('throttled', delay ?? 60_000)
    }
    throw new ProviderError('offline')
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let text = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return text + decoder.decode()
      size += value.byteLength
      if (size > 16_384) throw new ProviderError('offline')
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel()
  }
}

export async function fetchFx(
  request: typeof fetch = fetch,
  now = Date.now(),
): Promise<FxSnapshot> {
  for (const [url, parse] of [
    [daily, parseDaily],
    [mirror, parseMirror],
  ] as const) {
    try {
      const response = await request(url, { redirect: 'error' })
      return parse(await readBody(response, now), now)
    } catch (error) {
      if (error instanceof ProviderError && error.code === 'throttled') throw error
    }
  }
  throw new ProviderError('offline')
}
