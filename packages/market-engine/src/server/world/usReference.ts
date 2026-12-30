import { createHash } from 'node:crypto'
import type { WorldItem } from '@marketverse/shared'
import { referenceCode } from '../../stockSession'

// Bind the full published listing title to its exact ID. The board used on
// 2026-12-29 (New York) is documented in US_COUNTERS.md. Review each title
// and issuer again when a digest stops matching. Do not match ticker alone.
const titles = new Map([
  ['NYSE:security:AMX:USD', 'fab8934fdbe315015e85c98078d5be8639da92631368ccee67f2e87ecb284833'],
  ['NYSE:security:BNS:USD', 'b593c78c07ba266b255d0f2234c5073cbc980065b3e6abe66d46755d1bda958c'],
  ['NYSE:security:CHT:USD', '06785c721933dbd163621f1f4a41c217d712ea5689e5a1c309a710206ebbc7f0'],
  ['NYSE:security:EQNR:USD', '18aae2aa485644c87704b563d8b97643ca326f83e8ce9adbdefc3ad5e12df8d9'],
  ['NYSE:security:FNV:USD', '17c4d61070ca083653863d90d68864bedbe7e36402ee586c9a8647e824b0702b'],
  ['NYSE:security:ITUB:USD', 'e5103ce511cc03c982f756081f872173e78e3adcc9d6d23929bdebda668ec053'],
  ['NYSE:security:NEM:USD', '01b61cbe9666ac3934282ea5d79be1f5b1e8a31a9d7ded0853ee07b2d555ff3f'],
  ['NYSE:security:PBR.A:USD', '054c49ebd818adb647356e876cb8d230de0c3ea40be6303d4d06ce56b4a7965f'],
  ['NYSE:security:TSM:USD', 'b685a0f44bd6873727d500eaab40913e92d99525a159bcc0b381d5ea6d929d82'],
  ['NYSE:security:TT:USD', '49790c36b91de219709c549cee9664ff1ca99ae69ee3ca1715ea68ef5b3984b4'],
])

export function reviewedCounter(item: WorldItem, day: string) {
  if (
    item.kind !== 'security' ||
    item.market !== 'US' ||
    item.exchange !== 'NYSE' ||
    item.currency !== 'USD' ||
    item.ref !== item.symbol ||
    item.id !== 'NYSE:security:' + item.symbol + ':USD' ||
    !referenceCode(item.id) ||
    item.usNonCommon ||
    (item.usGap?.date === day && item.usGap.reason === 'conflict')
  )
    return false
  return (
    titles.get(item.id) ===
    createHash('sha256')
      .update(JSON.stringify([item.id, item.name]))
      .digest('hex')
  )
}
