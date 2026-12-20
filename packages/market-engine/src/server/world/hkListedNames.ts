import type { DojoRow } from './dojo'

// A listing announcement can resolve this exact spelling / H-share class.
// It cannot replace an absent symbol, a stale trade or an OpenFIGI check.
// See WORLD_ASIA.md for the issuer disclosures. The three identifiers are
// the public listing, composite and share-class FIGIs, in that order.
type Listing = {
  isin: string
  directory: string
  code: string
  local: string
  short: string
  long: string | null
  site: string
  first: string
  issuer: string
  ids: readonly [string, string, string]
}
const reviewed = new Map<string, Listing>(
  (
    [
      {
        isin: 'CNE100007PC4',
        code: '2041.HK',
        directory: 'Medcaptain Medical Technology Co. Ltd. Class H',
        local: '麦科田',
        short: 'MEDCAPTAIN',
        long: null,
        site: 'https://www.medcaptain.com',
        first: '2026-09-07',
        issuer: 'MEDCAPTAIN MEDICAL TECHNOL-H',
        ids: ['BBG024R67JJ7', 'BBG020Q5PSH0', 'BBG020Q5PSJ8'],
      },
      {
        isin: 'CNE100007X88',
        code: '6727.HK',
        directory: 'Transwarp Technology (Shanghai) Co., Ltd. Class H',
        local: '星环科技',
        short: 'TRANSWARP',
        long: null,
        site: 'https://www.transwarp.cn',
        first: '2026-09-21',
        issuer: 'TRANSWARP TECHNOLOGY SHAN-H',
        ids: ['BBG0250K8413', 'BBG0218BNRT6', 'BBG0218BNRV3'],
      },
      {
        isin: 'CNE100007VR0',
        code: '9615.HK',
        directory: 'Mech-Mind Robotics Technologies Co., Ltd. Class H',
        local: '梅卡曼德机器人',
        short: 'MECH-MIND ROBOT',
        long: null,
        site: 'https://www.mech-mind.com',
        first: '2026-09-01',
        issuer: 'MECH-MIND ROBOTICS TECHNOL-H',
        ids: ['BBG024NF7V95', 'BBG024NF7V77', 'BBG024NF7VP7'],
      },
      {
        isin: 'CNE1000082V4',
        code: '3707.HK',
        directory: 'SSI NEW MATERIAL ZHENJIAN-H',
        local: '贝斯特材',
        short: 'SSI NEWMATERIAL',
        long: 'SSI New Materials Co., Ltd.',
        site: 'https://www.n-bass.com',
        first: '2026-12-07',
        issuer: 'SSI NEW MATERIAL ZHENJIAN-H',
        ids: ['BBG0272T1V79', 'BBG020Q2H6H4', 'BBG020Q2H6J2'],
      },
    ] satisfies Listing[]
  ).map((item) => [item.code, item]),
)

export function reviewedHShare(p: Record<string, unknown>) {
  const issue = typeof p.ticker === 'string' && reviewed.get(p.ticker)
  if (
    issue &&
    p.isin === null &&
    p.delisted_at === null &&
    p.long_name === issue.long &&
    p.short_name === issue.short &&
    p.zh_short_name === issue.local &&
    p.website === issue.site &&
    p.first_traded_date === issue.first + 'T00:00:00+00:00'
  )
    return issue
}

export function approvedHShare(issue: Listing, row: DojoRow, priorCount: number) {
  return (
    row.symbol === issue.code &&
    row.date >= '2026-12-18' &&
    row.listed === issue.first &&
    row.name === issue.local &&
    row.company === (issue.long ?? undefined) &&
    !row.isin &&
    priorCount >= 1 &&
    row.priorShares?.[0]?.count === row.totalShares
  )
}
