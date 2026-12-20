import type { WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { reviewDigest } from './usBusinessEvidence'
import type { USCompanyProfile } from './usFinance'
import type { GapIdentity } from './usGapRows'
import type { USIssuerNames } from './usIndustry'
import type { USRegisteredIssuer } from './usRegistry'

// The first ten filings identify NYSE American despite a broad SEC venue
// label. The next twelve identify specific depositary shares, including
// class and ADS ratio where given. See WORLD_US.md for issuer disclosures.
// These signatures identify securities only. No price is embedded.
const reviews = new Map([
  ['BKTI', 'ea84a184af5096107b435366b436be6c'],
  ['CMCL', '0d968dadc95716ddce416916e1d35a42'],
  ['CMT', 'ccd355526902e75542b318e4f73c2b95'],
  ['CVU', '327df748661530becd7138d980e518c0'],
  ['EVI', '884e6b1421005694b1e6555a8916a450'],
  ['MPTI', 'd83b60651b59155a29d9ff79ee00646a'],
  ['NHC', '0006c733363202782a41791ce06446dc'],
  ['REI', '741de601f4b80a07fabe60d225e2bba6'],
  ['SEB', 'd76ec188b821584d62141a897120a1fb'],
  ['VENU', '5e2aba5c1de6e5a31c0f85ae501c1c4f'],
  ['CRESY', '2926f8d711af6397c8b07f342583e287'],
  ['EDU', '62ec365be3cdf9617d7c59f374ba667d'],
  ['ERIC', 'b73b75309221709c7c49910aaac192db'],
  ['HKD', '4c0194027ab3ea88d4c3750e5199c127'],
  ['IX', '0ec14b51c8161d9f20bd48d8ae6eee3c'],
  ['NWG', '498958e72514c404eb05d7abb724a0bd'],
  ['PHI', '2646d2f0f8cc37bc1f53ec715ff0e36d'],
  ['RERE', '45c55e17586f3918c4184d262198fb91'],
  ['SONY', '9b5da431fbb8c9515bff9a50492e7cae'],
  ['TUYA', '963461e29495d991ddd27d39b4b8b6b9'],
  ['TX', '3097db61b2a466a9d68d96e4dd2b6d83'],
  ['VOD', 'c24242b386467783e75d235054610f93'],
  // 2026-12-18 NYSE ex-date for a special distribution of TORM shares.
  ['HAFN', 'e4231a8362b66debc894eda0fafb659a'],
])

export function reviewedDailyListing(
  i: WorldItem,
  row: GapIdentity | DojoRow,
  owner: USRegisteredIssuer,
  issuer: USIssuerNames | undefined,
  profile: USCompanyProfile | undefined,
  today: string,
) {
  const signature = reviews.get(i.symbol)
  if (!signature || row.date < '2026-12-18' || today < row.date || today >= '2027-06-01')
    return false
  return (
    signature ===
    reviewDigest([
      i.id,
      i.name,
      i.category,
      i.board,
      i.isin,
      row.kind,
      row.currency,
      row.exchange,
      row.venue,
      row.name,
      row.shortName,
      row.company,
      row.listed,
      row.isin,
      owner.cik,
      owner.name,
      owner.exchange,
      owner.multiple,
      issuer?.listing,
      issuer?.company,
      profile?.name,
      profile?.isin,
    ])
  )
}
