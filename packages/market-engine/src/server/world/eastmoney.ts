import { record, worldJson } from './usTransport'
import { ProviderError } from '../../provider'
import type { WorldOptions } from './types'

type Raw = Record<string, unknown>
const fields = 'f2,f3,f4,f5,f6,f12,f13,f14,f20,f21,f26,f100,f124,f297'
// One gate across markets. A client selects this display source explicitly.
// Server limits the rows per request even when callers ask for more.
async function payload(
  method: 'clist' | 'ulist.np',
  query: Record<string, string>,
  options: WorldOptions,
) {
  if (!options.eastmoney) throw new ProviderError('unconfigured')
  options.signal?.throwIfAborted()
  const params = new URLSearchParams({ ...query, fltt: '2', np: '1', invt: '2', fields })
  const url = 'https://push2delay.eastmoney.com/api/qt/' + method + '/get?' + params
  const json = await worldJson(options, new URL(url), {
    pace: 900,
    maxBytes: 2 * 1024 * 1024,
    pauseOnForbidden: true,
    retryFloorMs: 120000,
  })
  if (!record(json) || json.rc !== 0 || !record(json.data)) throw new ProviderError('offline')
  const data = json.data
  if (
    !Array.isArray(data.diff) ||
    !data.diff.length ||
    data.diff.length > 100 ||
    !data.diff.every(record)
  )
    throw new ProviderError('offline')
  return { rows: data.diff, total: typeof data.total === 'number' ? data.total : undefined }
}

export async function* eastPages(fs: string, options: WorldOptions) {
  let total = 0
  const seen = new Set<string>()
  for (let page = 1; ; page++) {
    const result = await payload(
      'clist',
      { pn: String(page), pz: '100', po: '0', fid: 'f12', fs },
      options,
    )
    if (page === 1) {
      total = result.total ?? 0
      if (!Number.isSafeInteger(total) || total <= 0 || total > 100000)
        throw new ProviderError('offline')
    }
    const pages = Math.ceil(total / 100)
    const rows = result.rows
    if (result.total !== total) throw new ProviderError('offline')
    for (const row of rows) {
      if (
        typeof row.f12 !== 'string' ||
        (!Number.isSafeInteger(row.f13) && typeof row.f13 !== 'string')
      )
        throw new ProviderError('offline')
      const key = String(row.f13) + '.' + row.f12
      if (seen.has(key)) throw new ProviderError('offline')
      seen.add(key)
    }
    yield { rows, page, total, pages }
    if (page >= pages) {
      if (seen.size !== total) throw new ProviderError('offline')
      return
    }
  }
}
export async function eastQuotes(secids: string[], options: WorldOptions) {
  if (
    !secids.length ||
    secids.length > 100 ||
    secids.some((k) => !/^\d{1,4}\.[a-zA-Z0-9_.-]{1,32}$/.test(k))
  )
    throw new ProviderError('unsupported')
  const requested = new Set(secids)
  const { rows } = await payload('ulist.np', { secids: secids.join(',') }, options)
  const unique = new Map<string, Raw>(),
    seen = new Set<string>()
  for (const row of rows) {
    if (typeof row.f12 !== 'string') continue
    const id = String(row.f13) + '.' + row.f12
    if (!requested.has(id)) continue
    if (seen.has(id)) {
      unique.delete(id)
      continue
    }
    seen.add(id)
    unique.set(id, row)
  }
  return [...unique.values()]
}

/** Supplement eligible directory symbols that were absent from a completed
 * listing scan. A failed page, access denial or rate limit must end the scan. */
export async function* eastMissing(ids: string[], o: WorldOptions) {
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const codes = [...new Set(ids)]
  const batches = Math.ceil(codes.length / 100)
  for (let i = 0; i < codes.length; i += 100) {
    o.signal?.throwIfAborted()
    const rows = await eastQuotes(codes.slice(i, i + 100), o)
    yield { rows, batch: 1 + i / 100, batches }
  }
}
