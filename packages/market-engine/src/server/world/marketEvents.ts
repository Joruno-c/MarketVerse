import { setImmediate as nextTurn } from 'node:timers/promises'
import { calendarListing, type DividendCalendar, type WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoDates, dojoQuotes } from './dojo'
import { dividendCalendar } from './dojoEvents'
import type { WorldOptions } from './types'

const unsupported = () => new ProviderError('unsupported')
const offline = () => new ProviderError('offline')
const MAX_LISTINGS = 20000
const GROUP = 8
const SLICE = 64

function publicQuote(item: WorldItem) {
  const row = item.quote
  if (!row) return true
  if (row.id !== item.id || row.mode !== 'delayed') return false
  return (
    row.source === 'AlphaDojo · 交易日参考价' ||
    (item.market === 'CN' && row.source === '上交所 · 沪深快照') ||
    (item.market === 'US' && row.source === 'EODHD · 公开样本')
  )
}

async function lookup(item: WorldItem, options: WorldOptions) {
  try {
    return await dividendCalendar(item, options)
  } catch (error) {
    options.signal?.throwIfAborted()
    // A company without a verified listing (for example no first-trade date)
    // cannot invalidate other issuers. A failed table read affects all of them.
    if (error instanceof ProviderError && error.code === 'unsupported') return
    throw error
  }
}

/** One public market directory, never a list of user holdings. The gateway
 * owns the public-mode and revision checks. This is a positive index only:
 * an absent listing does not imply zero dividends. */
export async function marketCalendars(
  items: readonly WorldItem[],
  options: WorldOptions,
): Promise<DividendCalendar[]> {
  const { now, signal } = options
  signal?.throwIfAborted()
  const market = items[0]?.market
  if (
    !items.length ||
    items.length > MAX_LISTINGS ||
    (market !== 'CN' && market !== 'HK' && market !== 'US') ||
    !Number.isFinite(now) ||
    Math.abs(now) > 8e15 ||
    options.eastmoney ||
    options.parquetSample ||
    options.marketHistory
  )
    throw unsupported()
  const sessions = dojoDates(market, now)
  const ids = new Set<string>(),
    symbols = new Set<string>()
  const candidates: WorldItem[] = []
  // Reject ambiguous input before dispatching even the first table read.
  for (let n = 0; n < items.length; n++) {
    if (n && n % 512 === 0) await nextTurn(undefined, { signal })
    const item = items[n]
    if (item.market !== market || ids.has(item.id)) throw unsupported()
    ids.add(item.id)
    if (!item.referenceShares || !calendarListing(item, 'public')) continue
    if (symbols.has(item.symbol)) throw unsupported()
    symbols.add(item.symbol)
    if (!publicQuote(item) || !sessions.includes(item.referenceShares.date)) continue
    // Supplemental HK identities are held against the exact quote object.
    candidates.push(item)
  }
  if (!candidates.length) throw unsupported()
  const master = await dojoQuotes.peek(options)
  if (!master) throw unsupported()
  const result: DividendCalendar[] = []
  let checkedAt: string | undefined
  // Keep the same fetch identity for every lookup. The shared event reader
  // coalesces concurrent reads and retains one compact index for 12 hours.
  for (let start = 0; start < candidates.length; start += GROUP) {
    if (start && start % SLICE === 0) {
      await nextTurn(undefined, { signal })
      if ((await dojoQuotes.peek(options)) !== master) throw unsupported()
    }
    signal?.throwIfAborted()
    const group = candidates.slice(start, start + GROUP)
    const rows = await Promise.all(group.map((item) => lookup(item, options)))
    for (const [i, row] of rows.entries()) {
      if (!row) continue
      if (
        row.id !== group[i].id ||
        row.referenceDate !== group[i].referenceShares?.date ||
        row.reminders.length > 20 ||
        (row.scheduled?.length ?? 0) > 20
      )
        throw offline()
      if (checkedAt === undefined) {
        const checked = Date.parse(row.checkedAt)
        if (!Number.isFinite(checked) || checked > now + 60000 || now - checked >= 12 * 3600000)
          throw offline()
        checkedAt = row.checkedAt
      } else if (checkedAt !== row.checkedAt) throw offline()
      if (row.reminders.length || row.scheduled?.length) result.push(row)
    }
  }
  signal?.throwIfAborted()
  // The master could have expired while the shared table was downloading.
  // Never return an unmarked partial index or imply that a market paid zero.
  if (!result.length || (await dojoQuotes.peek(options)) !== master) throw unsupported()
  return result
}
