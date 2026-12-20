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

// Exchange Act 12(b) cover pages and issuer filings reviewed for the
// 2026-12-18 book. The SEC roster alone cannot distinguish share classes,
// depositary receipts, warrant units or earlier legal names. See WORLD_US.md
// for the filing behind each exception. No security is matched by code alone.
const disclosed = new Map<string, { signature: string; kind: 'share' | 'ads' }>([
  ['ACU', { signature: '0839a64132f5c70fa076954f078adeaa', kind: 'share' }],
  ['AIN', { signature: '365fec92c2aef3a3f3f0a8293f269daf', kind: 'share' }],
  ['AME', { signature: 'bbedf2f1ea4db081c948c8e9d26cebf4', kind: 'share' }],
  ['ASST', { signature: '778ee22feafec53749b9a4b25ce5c7d7', kind: 'share' }],
  ['ATLQ', { signature: '284d90c2c494e9aba13305e86833f46a', kind: 'share' }],
  ['BCC', { signature: 'c78bcf312c03222891cf80e3bbb055f5', kind: 'share' }],
  ['BCSS', { signature: '46354a6be0c9d9e1e955240c788efe99', kind: 'share' }],
  ['BEPC', { signature: '8603fe676e7ce92864026dd672f070f6', kind: 'share' }],
  ['BG', { signature: '92ce7c89dc82bc3a1c56cc0e09c93a29', kind: 'share' }],
  ['BH', { signature: 'bfb97931215992186e31e25a06cab684', kind: 'share' }],
  ['BHB', { signature: 'a8f4b60ec5974e8867b71d6a322d6662', kind: 'share' }],
  ['BIO', { signature: '091cc6e06964b7fa42e7c12a52ea5573', kind: 'share' }],
  ['BLX', { signature: 'b2a6a3419f086e73ee556ec9758f4e90', kind: 'share' }],
  ['CD', { signature: '62bda106eb8668efd445f0f3395c2341', kind: 'share' }],
  ['CEPL', { signature: 'f90d3db46dc65db7d39593a824d797dd', kind: 'share' }],
  ['CMCT', { signature: 'f8f848296ccf8e3d6a8bd477dc23ce20', kind: 'share' }],
  ['CPF', { signature: 'c76282237ef35c978bf2d110944d1d65', kind: 'share' }],
  ['CVEO', { signature: '6861c98c342253e7cf0145f8a3391b56', kind: 'share' }],
  ['FAF', { signature: 'd60a119b1e6cb4e4fff94a6ab001d24b', kind: 'share' }],
  ['FNLC', { signature: 'd9be0259b5daacb161b6385772622ac6', kind: 'share' }],
  ['FRHC', { signature: '11adcfd899b8e11e5f46c8f53f8231e2', kind: 'share' }],
  ['FWONK', { signature: '5e61d5a2ab29d6f69ceb64debf819659', kind: 'share' }],
  ['GEO', { signature: '04b295648ed59a4b92ddd0dbc83e4c8c', kind: 'share' }],
  ['GOOS', { signature: 'fa06749675ddde78017b21583c0d4a4a', kind: 'share' }],
  ['GSL', { signature: '3c7d290291efab9129fe0bd1f11c8ab3', kind: 'share' }],
  ['IA', { signature: 'f8c92107f3ac6cac82abaf89c992a2e7', kind: 'share' }],
  ['KWR', { signature: 'f2027655e480a4b76b489c83e9cc3986', kind: 'share' }],
  ['LOGI', { signature: 'bb9dcee5455192b12f04e2d9daa6bde5', kind: 'share' }],
  ['MBI', { signature: 'e365fba0e3be2ce1cafb5f21ab157040', kind: 'share' }],
  ['MT', { signature: '3d0a4976994744a6263b9aa9b6831211', kind: 'share' }],
  ['MWA', { signature: '5172384b29d0c14070d3d16b1c44ebd3', kind: 'share' }],
  ['MZYX', { signature: 'f54dbb4c294e4080aeb2ac4ead24097c', kind: 'share' }],
  ['NBIS', { signature: '258bac28b7f7f25b3b3c2c8eaa4cb041', kind: 'share' }],
  ['NJR', { signature: '898ffce4589e9ab2f3c329b5400a8a21', kind: 'share' }],
  ['OVV', { signature: '9f9396e10266e2fb8ec68bd55a84dd59', kind: 'share' }],
  ['QUAD', { signature: '152da77a9fdbe94760e9d350efbfbcea', kind: 'share' }],
  ['RCI', { signature: '0fcf0a587498e6901939b3a1519869a1', kind: 'share' }],
  ['RGR', { signature: 'dbe17c30c580eb0ce620139da5283200', kind: 'share' }],
  ['RIG', { signature: '5af2e7570c47e37b29745220fdeb51fe', kind: 'share' }],
  ['SAR', { signature: 'acdca031fdb70fb50fcf399b8652ccb9', kind: 'share' }],
  ['SKYH', { signature: 'c21e5b5993267ee8925173dba3040560', kind: 'share' }],
  ['SRE', { signature: 'c07c41e58974b717ebd214727066383f', kind: 'share' }],
  ['STRW', { signature: 'b9cc3f6ca1a179b78d1b900e4393a450', kind: 'share' }],
  ['STWD', { signature: '50536babfec958a19fd3462a6b69dd00', kind: 'share' }],
  ['TONT', { signature: 'e95c0b6d729da8a3ebd5c2a57c05d017', kind: 'share' }],
  ['VG', { signature: '3fb5ab05929f8b5e36431f780353846c', kind: 'share' }],
  ['AAPG', { signature: 'bcb133cb0086948c997d719e0a62a577', kind: 'ads' }],
  ['AERO', { signature: 'c9d3694943e88536bb974f1df953f6af', kind: 'ads' }],
  ['ASR', { signature: 'a756b713eefeb8e13bda06c24e15fa71', kind: 'ads' }],
  ['BTI', { signature: '709e0582b9d4c9aed7a5e447e21cfe79', kind: 'ads' }],
  ['BVN', { signature: 'cc64b61db6dc8a9cc6f4f12e6705ce6c', kind: 'ads' }],
  ['EDN', { signature: 'd796545b939e4c7d7c844b4091d2d5f5', kind: 'ads' }],
  ['EMBJ', { signature: 'f8782a618ac5966368b141993caabc84', kind: 'ads' }],
  ['ING', { signature: '6b6fff22a87d13c2d6e495d230727ad0', kind: 'ads' }],
  ['PAC', { signature: '48b2d42865dc8249d9774777af47047c', kind: 'ads' }],
  ['PUK', { signature: '30c79a9f3d9457d634b03ea6ca6c3d2a', kind: 'ads' }],
  ['RIO', { signature: '468cd94b7e9f966308c21bc97e6415bf', kind: 'ads' }],
  ['SNN', { signature: '1d523edf620eb6ff10a9eded1925949b', kind: 'ads' }],
  ['SQM', { signature: 'ab348d7823716e52fc29614df00b39e6', kind: 'ads' }],
  ['TGS', { signature: '293023f16579e1c28ce6850b72a087ef', kind: 'ads' }],
  ['UGP', { signature: '880fd47a93ce177326fb8813c9be4077', kind: 'ads' }],
])

export function disclosedClass(symbol: string) {
  return disclosed.get(symbol)?.kind
}

export function reviewedDailyListing(
  i: WorldItem,
  row: GapIdentity | DojoRow,
  owner: USRegisteredIssuer,
  issuer: USIssuerNames | undefined,
  profile: USCompanyProfile | undefined,
  today: string,
) {
  const entry = disclosed.get(i.symbol)
  const signature = entry?.signature ?? reviews.get(i.symbol)
  const until = entry ? '2027-04-01' : '2027-06-01'
  if (!signature || row.date < '2026-12-18' || today < row.date || today >= until) return false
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
