import { parquetRead } from 'hyparquet'
import type { dojoArchive } from './dojo'
import { record } from './usTransport'

type Archive = Awaited<ReturnType<typeof dojoArchive>>
type Raw = Record<string, unknown>

/** Optional HK history uses only the in-memory column ranges already fetched
 * for the snapshot. It cannot widen the quote set, or start another request.
 * Decode one column at a time, materializing only candidate HK observations. */
export async function earlierHkRows(
  archive: Archive,
  quotes: readonly unknown[],
  signal?: AbortSignal,
) {
  const end = Number(archive.metadata.num_rows)
  const lastGroup = end - Number(archive.metadata.row_groups.at(-1)?.num_rows)
  const start = Math.max(lastGroup, end - 200000)
  const until = archive.rowStart
  if (!Number.isSafeInteger(start) || start < 0 || start >= until || until >= end) return []
  const candidates = new Set<string>()
  for (const r of quotes) {
    if (
      record(r) &&
      r.exchange === 'hk' &&
      typeof r.symbol === 'string' &&
      /^(?:\d{4}|[1-9]\d{4})\.HK$/.test(r.symbol) &&
      (r.volume === 0n ||
        r.volume === 0 ||
        (typeof r.last_price === 'number' &&
          typeof r.high === 'number' &&
          typeof r.low === 'number' &&
          (r.last_price > r.high || r.last_price < r.low)))
    )
      candidates.add(r.symbol)
  }
  if (!candidates.size) return []
  const positions: number[] = []
  const result: Raw[] = []
  try {
    for (const name of archive.columns) {
      signal?.throwIfAborted()
      let next = start,
        index = 0
      await parquetRead({
        ...archive,
        columns: [name],
        rowStart: start,
        rowEnd: until,
        onPage: ({ pathInSchema, rowStart, rowEnd, columnData }) => {
          // Flat Parquet columns may start and finish on different pages.
          // Check continuity before using absolute row positions.
          if (
            pathInSchema.length !== 1 ||
            pathInSchema[0] !== name ||
            !Number.isSafeInteger(rowStart) ||
            !Number.isSafeInteger(rowEnd) ||
            rowStart < lastGroup ||
            rowEnd > end ||
            rowEnd <= next ||
            Math.max(start, rowStart) !== next ||
            next >= until ||
            columnData.length !== rowEnd - rowStart
          )
            throw Error('invalid page')
          const stop = Math.min(rowEnd, until)
          if (name === 'symbol') {
            for (let n = next; n < stop; n++) {
              const symbol = columnData[n - rowStart]
              if (typeof symbol !== 'string' || !candidates.has(symbol)) continue
              if (positions.length >= 16384) throw Error('oversized history')
              positions.push(n)
              result.push({ symbol })
            }
          } else {
            while (index < positions.length && positions[index] < stop) {
              result[index][name] = columnData[positions[index] - rowStart]
              index++
            }
          }
          next = stop
        },
      })
      if (next !== until || !positions.length || (name !== 'symbol' && index !== positions.length))
        return []
    }
  } catch {
    signal?.throwIfAborted()
    return [] // An optional older page failure cannot invalidate the snapshot.
  }
  return result
}
