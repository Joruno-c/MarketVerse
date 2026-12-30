import { ProviderError } from './provider'

const minute = 60_000
const day = 1440 * minute
const maxRows = 2000
const key = 'marketverse.public.quota.1'

type Slot = { at: number; rows: number }
type LocalStore = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

// Anonymous /quote has separate request and returned-row limits. Five symbols
// in one HTTP call can return five independent sets of up to 30 trading days.
// No names, symbols, prices, or other payload fields are kept here.
export class StockBudget {
  private slots: Slot[] = []
  private until = 0
  constructor(private store?: LocalStore) {
    try {
      const data = JSON.parse(store?.getItem(key) || 'null')
      if (
        !Array.isArray(data?.times) ||
        data.times.length > maxRows ||
        !data.times.every((at: unknown) => Number.isSafeInteger(at)) ||
        !Number.isSafeInteger(data.until)
      )
        return
      // Older versions only recorded requests. Preserve their time slots and
      // their known minimum cost. Do not guess a batch size after an upgrade.
      const hasRows = Array.isArray(data.rows) && data.rows.length === data.times.length
      this.slots = data.times.map((at: number, i: number) => {
        const rows = hasRows ? data.rows[i] : undefined
        return { at, rows: Number.isInteger(rows) && rows >= 1 && rows <= 150 ? rows : 1 }
      })
      this.slots.sort((a, b) => a.at - b.at)
      this.until = data.until
    } catch {
      // Disabled storage never disables the in-memory guard.
    }
  }
  private persist() {
    try {
      this.store?.setItem(
        key,
        JSON.stringify({
          times: this.slots.map((s) => s.at),
          rows: this.slots.map((s) => s.rows),
          until: this.until,
        }),
      )
    } catch {
      // A full storage area does not justify evicting the user's ledger.
    }
  }
  reserve(now: number, symbols: number) {
    if (!Number.isInteger(symbols) || symbols < 1 || symbols > 5)
      throw new ProviderError('unsupported')
    this.slots = this.slots.filter((s) => s.at > now - day)
    const cost = 30 * symbols
    let at = Math.max(this.until, (this.slots.at(-2)?.at ?? -minute - 100) + minute + 100)
    let excess = this.slots.reduce((n, s) => n + s.rows, cost - maxRows)
    for (const prior of this.slots) {
      if (excess <= 0) break
      at = Math.max(at, prior.at + day)
      excess -= prior.rows
    }
    if (now < at) throw new ProviderError('throttled', at - now)
    const slot = { at: now, rows: cost }
    this.slots.push(slot)
    if ((this.slots.at(-2)?.at ?? now) > now) this.slots.sort((a, b) => a.at - b.at)
    this.persist()
    // Hold the full reservation while the fetch is pending or aborted. Count
    // every returned row, even those later rejected by price/date checks.
    let finished = false
    return (raw: unknown) => {
      if (finished) return
      finished = true
      if (!raw || typeof raw !== 'object') return
      const data = 'data' in raw ? raw.data : undefined
      const count = Array.isArray(data) ? data.length : 0
      if (count > cost || (!count && (!('ok' in raw) || raw.ok !== false))) return
      slot.rows = Math.max(1, count)
      if (slot.rows < cost) this.persist()
    }
  }
  pause(now: number, wait: number) {
    this.until = Math.max(
      this.until,
      now +
        (Number.isSafeInteger(wait) && wait > 0 && Number.isSafeInteger(now + wait)
          ? wait
          : minute),
    )
    this.persist()
  }
}
