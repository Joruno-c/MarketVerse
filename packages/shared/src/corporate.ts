import type { Currency, Instrument } from './index'

/** Links are public references, never upstream URLs with credentials. */
export interface DisclosureSource {
  provider: string
  href: string
  asOf?: string
  /** A validated local label. No local path or URL is exposed. */
  local?: true
}

export interface CapitalSnapshot {
  source: DisclosureSource
  /** Exchange-local date of the quote, filing fact, or vendor update. */
  date: string
  asOf: 'quote' | 'filing' | 'updated' | 'report' | 'daily'
  /** Published resolution in shares for rounded numbers. Never use as a turnover denominator. */
  precision?: number
  unit: '股' | '份'
  total: number
  float?: number
  /** Only present with a dated, same-response daily quantity. */
  activity?: {
    timestamp: string
    volume: number
    scale: 1 | 100
    denominator: 'total' | 'float'
    /** Provider's rounded turnover percentage, when available. */
    percentage?: number
  }
}

/** A public per-unit distribution. A credit to an account is a separate transaction. */
export interface DividendNotice {
  exDate: string
  announced?: string
  recordDate?: string
  payDate?: string
  perUnit: string
  adr?: boolean
  currency?: Currency
  alternate?: boolean
}

export interface CorporateData extends Pick<
  Instrument,
  'id' | 'market' | 'symbol' | 'kind' | 'currency' | 'exchange'
> {
  checkedAt: string
  localFile?: 'matched' | 'unmatched' | 'invalid' | 'disabled'
  capital?: CapitalSnapshot
  dividendSource?: DisclosureSource
  /** Unverified vendor calendar, never a dividend offer. No amount or receipt identity. */
  dividendPreview?: { exDate: string; payDate?: string }
  dividends: DividendNotice[]
  notes: string[]
}

/** Informational calendar only. Never a DividendNotice or a receipt reference. */
export interface DividendReminder {
  exDate: string
  recordDate?: string
  payDate?: string
  /** Positive gross cash per share, only when the source explicitly states it. */
  perUnit?: string
  currency?: 'CNY' | 'HKD'
  /** The sole cash component was explicitly designated a special dividend. */
  specialOnly?: true
  /** Source cash per share for HK/US. Tax basis and settlement are unknown. */
  reported?: {
    amount: string
    currency: 'HKD' | 'CNY' | 'USD'
    equivalentOmitted?: true
    /** A second per-share component in the same original currency on the same dates. */
    additionalSpecial?: string
    scripOptional?: true
  }
  /** Mainland bonus and capitalisation shares per ten original shares, for review only. */
  sharesPerTen?: { bonus?: string; transfer?: string }
}

export interface DividendCalendar {
  id: string
  /** Trading date of the separately validated listing and share count. */
  referenceDate: string
  /** Time of the shared event-table lookup, not the announcement date. */
  checkedAt: string
  source: DisclosureSource
  /** On or before the market's local date, latest first. */
  reminders: DividendReminder[]
  /** Separately listed ex-dates in the next 30 calendar days, earliest first.
   * A schedule can change and is never evidence of a receipt. */
  scheduled?: DividendReminder[]
}
