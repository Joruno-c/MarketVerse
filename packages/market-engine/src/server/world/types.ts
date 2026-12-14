import type { WorldItem, WorldBook, WorldHistory, RealRow } from '@marketverse/shared'
export interface WorldOptions {
  request: typeof fetch
  now: number
  eod?: string
  eodBulk?: boolean
  hkEodBulk?: boolean
  parquetSample?: boolean
  marketHistory?: boolean
  hk?: string
  tushareWorld?: boolean
  tushareBJShares?: boolean
  tushareHKWorld?: boolean
  hkex?: boolean
  hkLocal?: { listing: Uint8Array; main?: Uint8Array; gem?: Uint8Array }
  full?: boolean
  alpacaKey?: string
  alpacaSecret?: string
  alpacaScan?: boolean
  eastmoney?: boolean
  tencent?: boolean
  signal?: AbortSignal
  /** Receive complete rows before the whole source finishes paging. */
  publish?: (book: WorldBook) => void
}
export interface WorldProvider {
  book: (options: WorldOptions) => Promise<WorldBook>
  quotes?: (items: WorldItem[], options: WorldOptions) => Promise<RealRow[]>
  history?: (item: WorldItem, options: WorldOptions) => Promise<WorldHistory>
}
