import { z } from 'zod'
import { filingListing, type WorldItem, type FilingCapitalReport } from '@marketverse/shared'

const report = z
  .object({
    id: z.string(),
    periodMonth: z.string().regex(/^20\d{2}-(?:0[1-9]|1[0-2])$/),
    filed: z.iso.date(),
    form: z.enum(['10-K', '10-Q']),
    issuer: z
      .string()
      .trim()
      .min(1)
      .max(220)
      .regex(/^[^<>\p{Cc}\p{Cf}]+$/u),
    cik: z.string().regex(/^[1-9]\d{0,9}$/),
    accession: z.string().regex(/^\d{10}-\d{2}-\d{6}$/),
    issued: z.int().positive(),
    outstanding: z.int().positive(),
    quarter: z.string().regex(/^20\d{2}q[1-4]$/),
  })
  .strict()
const ny = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
export function validateFiling(
  raw: unknown,
  id: string,
  now = Date.now(),
): FilingCapitalReport | null {
  if (raw === null) return null
  const result = report.safeParse(raw)
  const issue = '财报股本校验失败，已隐藏本次结果。'
  if (!result.success) throw new Error(issue)
  const data = result.data
  const { filed, periodMonth, quarter, issued, outstanding } = data
  if (
    data.id !== id ||
    issued < outstanding ||
    filed > ny.format(now) ||
    periodMonth > filed.slice(0, 7) ||
    quarter !== filed.slice(0, 4) + 'q' + Math.ceil(Number(filed.slice(5, 7)) / 3) ||
    data.accession.slice(11, 13) !== filed.slice(2, 4)
  )
    throw new Error(issue)
  return data
}
// The gateway never supplies a destination URL. Use only validated identifiers.
export function secIndex(row: FilingCapitalReport) {
  return (
    'https://www.sec.gov/Archives/edgar/data/' +
    row.cik +
    '/' +
    row.accession.replaceAll('-', '') +
    '/' +
    row.accession +
    '-index.htm'
  )
}

export type Reports = ReadonlyMap<string, FilingCapitalReport>
const response = z
  .object({ cursor: z.int().positive(), rows: z.array(z.unknown()).max(20000) })
  .strict()
export function filingIndex(
  raw: unknown,
  cursor: number,
  lookup: ReadonlyMap<string, WorldItem>,
  now = Date.now(),
): Reports {
  const payload = response.safeParse(raw)
  const fail = '财报和目录版本不一致，或有重复记录。请刷新市场目录后重试。'
  if (!payload.success || payload.data.cursor !== cursor) throw new Error(fail)
  const index = new Map<string, FilingCapitalReport>()
  const symbols = new Set<string>(),
    duplicates = new Set<string>()
  for (const item of lookup.values()) {
    if (symbols.has(item.symbol)) duplicates.add(item.symbol)
    symbols.add(item.symbol)
  }
  const ciks = new Set<string>(),
    filings = new Set<string>()
  let quarter: string | undefined
  for (const record of payload.data.rows) {
    const id =
      record && typeof record === 'object' && 'id' in record && typeof record.id === 'string'
        ? record.id
        : ''
    const security = lookup.get(id)
    if (
      !security ||
      duplicates.has(security.symbol) ||
      !filingListing(security, 'public') ||
      index.has(id)
    )
      throw new Error(fail)
    const row = validateFiling(record, id, now)
    if (
      !row ||
      ciks.has(row.cik) ||
      filings.has(row.accession) ||
      (quarter && row.quarter !== quarter)
    )
      throw new Error(fail)
    ciks.add(row.cik)
    filings.add(row.accession)
    quarter = row.quarter
    index.set(id, row)
  }
  return index
}
