// Only the optional phone directory imports this module. No transport,
// quote cache, model, ledger or device API is reachable from the decoders.
import { matchesInstrument, type WorldItem, type Instrument } from '@marketverse/shared'
import { instrumentOf, investable } from './instruments'
import { ProviderError } from './provider'
import { stockQueryCode } from './stockSession'
import { record } from './publicFields'
import { nasdaqLines, nasdaqListing } from './server/world/nasdaqRows'
import { trustTitles } from './server/world/trustTitles'
import { hkFinanceRows } from './server/world/hkFinanceRows'
import { cnDirectoryRow, cnDirectoryRows } from './server/world/mainlandRows'

type Market = 'US' | 'CN' | 'HK'
type Row = readonly [code: string | undefined, entry?: WorldItem]
function* entries(market: Market, text: string, now: number): Generator<Row> {
  if (market === 'US') {
    const { lines, statusDate, standard } = nasdaqLines(text, now)
    if (!standard || lines.length > 40000) throw new ProviderError('offline')
    for (const line of lines) {
      const fields = line.split('|', 4)
      const symbol = fields[1]?.trim()
      const key =
        symbol && /^[A-Z][A-Z0-9]{0,8}(?:[.-][A-Z])?$/.test(symbol)
          ? 'us' + symbol.replace('-', '.')
          : undefined
      // Be conservative without the desktop issuer check. Do not
      // reclassify the security or fall back to a similar class.
      const item =
        key && fields[0] === 'Y' && fields[1] === symbol && /^[QNAPZVFM]$/.test(fields[3] ?? '')
          ? nasdaqListing(line, statusDate, (s) => trustTitles.has(s))
          : undefined
      yield [key, item]
    }
  } else if (market === 'HK') {
    const table = hkFinanceRows(text, false)
    let count = 0
    for (const row of table.lines) {
      if (++count > 20000) throw new ProviderError('offline')
      let key: string | undefined
      const parsed = table.record(row, (code) => {
        key = 'hk' + code
      })
      const item = parsed?.item
      yield [
        key,
        item?.currency === 'HKD' && item.isin !== 'US5889221124' && !/-DRS?$/i.test(item.name)
          ? item
          : undefined,
      ]
    }
  } else if (market === 'CN') {
    const rows = cnDirectoryRows(JSON.parse(text))
    for (const row of rows) {
      const code = record(row) && typeof row.code === 'string' ? row.code.trim() : ''
      const key = /^(60|68|30|00|92)\d{4}$/.test(code)
        ? (code[0] === '6' ? 'sh' : code[0] === '9' ? 'bj' : 'sz') + code
        : undefined
      const item = cnDirectoryRow(row, ['sh', 'sz', 'bj'])
      yield [key, item]
    }
  } else throw new ProviderError('unsupported')
}

// Reserve codes even for rejected rows. Two currencies, a delisted line,
// or two classes mapping to one vendor code make a phone lookup ambiguous.
export async function readPhoneDirectory(
  market: Market,
  text: string,
  now: number,
  signal: AbortSignal,
) {
  signal.throwIfAborted()
  if (!text || text.length > 8 * 1024 * 1024 || !Number.isSafeInteger(now))
    throw new ProviderError('offline')
  const rows = new Map<string, Instrument>(),
    seen = new Set<string>()
  let stamp = performance.now(),
    index = 0
  for (const [key, item] of entries(market, text, now)) {
    if ((index++ & 31) === 0 && performance.now() - stamp >= 6) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      signal.throwIfAborted()
      stamp = performance.now()
    }
    if (!key) continue
    if (seen.has(key)) {
      rows.delete(key)
      continue
    }
    seen.add(key)
    if (
      !item ||
      item.market !== market ||
      item.kind !== 'stock' ||
      item.usNonCommon ||
      !investable(item) ||
      !matchesInstrument(item) ||
      stockQueryCode(item) !== key
    )
      continue
    rows.set(key, instrumentOf(item))
  }
  signal.throwIfAborted()
  return rows
}
