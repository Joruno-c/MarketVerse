import { expect, it, vi } from 'vitest'
import { fetchFx } from './fx'

const sunday = Date.parse('2026-12-13T14:00:00Z')
const friday = '2026-12-11'
const rates = { USD: 1, HKD: 0.12, CNY: 0.133333333333 }

function daily(date = friday, usd = '1.2000', hkd = '10') {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01">
  <Cube>
    <Cube time='${date}'>
      <Cube currency='HKD' rate='${hkd}'/>
      <Cube currency="USD" rate="${usd}" />
      <Cube currency='JPY' rate='179.00'/>
      <Cube currency='CNY' rate='9.0000'/>
    </Cube>
  </Cube>
</gesmes:Envelope>`
}

const mirror = [
  { date: friday, base: 'EUR', quote: 'USD', rate: 1.2 },
  { date: friday, base: 'EUR', quote: 'CNY', rate: 9 },
  { date: friday, base: 'EUR', quote: 'HKD', rate: 10 },
]

it('fetches only the ECB daily file when valid and returns USD per local unit with a civil date', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(daily()))
  const fx = await fetchFx(request, sunday)
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith(
    'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml',
    { redirect: 'error' },
  )
  expect(fx).toEqual({ source: 'ECB 每日参考汇率 · 交叉折算', asOf: friday, rates })
})

it('rounds positive half ties up to twelve decimal places', async () => {
  const fx = await fetchFx(async () => new Response(daily(friday, '1.00000001', '32')), sunday)
  expect(fx.rates.HKD).toEqual(0.031250000313)
})

it.each([
  ['2026-12-14T15:59:59Z', '2026-12-11'], // Monday, winter
  ['2026-12-14T15:30:00Z', '2026-12-14'], // Today's fix is already available.
  ['2026-12-14T16:00:00Z', '2026-12-14'],
  ['2026-07-06T14:59:59Z', '2026-07-03'], // Monday, summer
  ['2026-04-07T12:00:00Z', '2026-04-02'], // Good Friday + Easter Monday
  ['2027-03-29T18:30:00Z', '2027-03-25'],
  ['2028-04-17T18:30:00Z', '2028-04-13'],
  ['2026-05-03T19:00:00Z', '2026-04-30'], // 1 May
  ['2026-12-27T19:00:00Z', '2026-12-24'], // Christmas
  ['2027-01-01T19:00:00Z', '2026-12-31'],
  ['2026-05-14T19:00:00Z', '2026-05-14'], // public holiday but TARGET is open
])('at %s accepts the latest available TARGET date %s', async (now, date) => {
  await expect(
    fetchFx(async () => new Response(daily(date)), Date.parse(now)),
  ).resolves.toMatchObject({ asOf: date })
})

it.each([
  ['2026-12-14T16:00:00Z', '2026-12-11'], // beyond the winter grace window
  ['2026-07-06T15:00:00Z', '2026-07-03'], // beyond the summer grace window
  ['2026-12-13T14:00:00Z', '2026-12-12'], // weekend date
  ['2026-04-06T14:00:00Z', '2026-04-06'], // holiday date
  ['2026-12-13T14:00:00Z', '2026-12-14'], // future
  ['2026-03-02T12:00:00Z', '2026-02-30'], // invalid
])('at %s refuses %s from both providers', async (now, date) => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(daily(date)))
    .mockResolvedValueOnce(Response.json(mirror.map((row) => ({ ...row, date }))))
  await expect(fetchFx(request, Date.parse(now))).rejects.toMatchObject({ code: 'offline' })
  expect(request).toHaveBeenCalledTimes(2)
})

it.each([
  ['invalid decimal', daily(friday, '1.2.3')],
  ['zero', daily(friday, '0')],
  ['negative', daily(friday, '1', '-8')],
  ['missing currency', daily().replace('CNY', 'CAD')],
  ['duplicate', daily().replace('JPY', 'CNY')],
  ['truncated', daily().slice(0, -30)],
  ['stale', daily('2026-12-10')],
  ['entity', daily().replace('<Cube>', '<!DOCTYPE Cube><Cube>')],
  ['oversized', ' '.repeat(16_385) + daily()],
])('falls back once to the explicit ECB mirror on %s data', async (_, invalid) => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(invalid))
    .mockResolvedValueOnce(Response.json(mirror))
  await expect(fetchFx(request, sunday)).resolves.toEqual({
    source: 'ECB（经 Frankfurter）每日参考汇率 · 交叉折算',
    asOf: friday,
    rates,
  })
  expect(request).toHaveBeenLastCalledWith(
    'https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR&quotes=USD,HKD,CNY',
    { redirect: 'error' },
  )
  expect(request).toHaveBeenCalledTimes(2)
})

it.each([
  { date: '2026-12-10' },
  { base: 'HKD' },
  { quote: 'CNY' },
  { rate: 0 },
  { rate: null },
  { rate: '1.2' },
])('rejects a malformed mirror row %o after a connection failure', async (invalid) => {
  const request = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new Error('connection refused'))
    .mockResolvedValueOnce(Response.json([{ ...mirror[0], ...invalid }, ...mirror.slice(1)]))
  await expect(fetchFx(request, sunday)).rejects.toMatchObject({
    code: 'offline',
    message: 'offline',
  })
  expect(request).toHaveBeenCalledTimes(2)
})

it.each([
  [429, '42', 42000],
  [429, 'bad date', 60000],
  [503, 'Sun, 13 Dec 2026 14:05:00 GMT', 300000],
] as const)(
  'honors %i Retry-After %s without extra requests',
  async (status, retry, retryAfterMs) => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status, headers: { 'Retry-After': retry } }))
    await expect(fetchFx(request, sunday)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs,
    })
    expect(request).toHaveBeenCalledTimes(1)
  },
)

it('propagates throttling from the mirror after an HTTP failure', async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response('gateway unavailable', { status: 502 }))
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '12' } }))
  await expect(fetchFx(request, sunday)).rejects.toMatchObject({
    code: 'throttled',
    retryAfterMs: 12000,
  })
  expect(request).toHaveBeenCalledTimes(2)
})
