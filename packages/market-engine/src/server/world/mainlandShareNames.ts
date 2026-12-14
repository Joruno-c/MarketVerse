import type { DojoRow } from './dojo'

// Exact issuer checks, not a general expansion of truncated names. A new
// name, code, IPO date or issuer spelling must be reviewed independently.
type Identity = { short: string; full: string; listed: string; company: string }
const profiles = new Map<string, Identity>([
  [
    '600742',
    {
      short: '富维股份',
      full: '富维股份',
      listed: '1996-08-26',
      company: 'Changchun FAWAY Group Automobile Components Co., Ltd.',
    },
  ],
  [
    '600827',
    {
      short: '百联股份',
      full: '百联股份',
      listed: '1994-02-04',
      company: 'Shanghai Bailian (Group) Co., Ltd.',
    },
  ],
  [
    '601136',
    {
      short: '首创证券',
      full: '首创证券',
      listed: '2022-12-22',
      company: 'Capital Securities Corporation Limited',
    },
  ],
  [
    '601328',
    {
      short: '交通银行',
      full: '交通银行',
      listed: '2007-05-15',
      company: 'Bank of Communications Co., Ltd.',
    },
  ],
  [
    '601658',
    {
      short: '邮储银行',
      full: '邮储银行',
      listed: '2019-12-10',
      company: 'Postal Savings Bank of China Co., Ltd.',
    },
  ],
  [
    '601988',
    { short: '中国银行', full: '中国银行', listed: '2006-07-05', company: 'Bank of China Limited' },
  ],
  [
    '001248',
    {
      short: '华润新能',
      full: '华润新能源',
      listed: '2026-07-02',
      company: 'China Resources New Energy Holdings Company Limited',
    },
  ],
  [
    '300295',
    {
      short: '*ST三六',
      full: '*ST三六五',
      listed: '2012-03-15',
      company: 'Everyday Network Co.,Ltd.',
    },
  ],
])

type Day = { name: string; count: number; cnTrade?: boolean } | null | undefined
const evidence = new WeakMap<DojoRow, { signature: string; dates: string[] }>()

export function checkedMainlandName(code: string) {
  return profiles.has(code)
}

/** Remember a possible identity only. Do not publish a cross-name history in
 * the shared master. Require a unique, consistent trade on every session. */
export function bindMainlandName(row: DojoRow, days: Day[], dates: string[]) {
  const code = row.symbol.slice(0, 6),
    expected = profiles.get(code)
  if (
    !expected ||
    dates.length !== 3 ||
    row.kind !== 'stock' ||
    row.currency !== 'CNY' ||
    row.listed !== expected.listed ||
    row.company !== expected.company ||
    row.listed > dates[2] ||
    row.date !== dates[0]
  )
    return
  const sh = code.startsWith('60')
  if (
    row.symbol !== code + (sh ? '.SS' : '.SZ') ||
    row.exchange !== (sh ? 'SH' : 'SZ') ||
    row.venue !== (sh ? 'Shanghai' : 'Shenzhen') ||
    row.name !== (sh ? 'XD' + expected.full.slice(0, 3) : expected.full)
  )
    return
  for (let n = 0; n < 3; n++) {
    const entry = days[n]
    if (
      !entry?.cnTrade ||
      entry.name !== (n ? expected.full : row.name) ||
      entry.count !== row.totalShares
    )
      return
  }
  evidence.set(row, { signature: JSON.stringify(row), dates: dates.slice() })
}

export function checkedShares(
  row: DojoRow,
  code: string,
  short: string,
  full: string,
  listed: string,
  sessions: string[],
) {
  const info = profiles.get(code),
    proof = evidence.get(row)
  if (
    !info ||
    !proof ||
    info.short !== short ||
    info.full !== full ||
    info.listed !== listed ||
    !row.totalShares ||
    row.symbol.slice(0, 6) !== code ||
    proof.signature !== JSON.stringify(row) ||
    sessions.length !== 3 ||
    !proof.dates.every((d, n) => d === sessions[n])
  )
    return
  return sessions.slice(1).map((date) => ({ date, count: row.totalShares! }))
}
