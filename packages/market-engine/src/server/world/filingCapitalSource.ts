import * as zlib from 'node:zlib'
import { parquetMetadataAsync, parquetRead } from 'hyparquet'
import { ProviderError } from '../../provider'
import type { WorldOptions } from './types'
import { record, worldBytes, worldJson } from './usTransport'

const base = 'https://huggingface.co'
const repo = 'CyberMax-tools/figurewell-sec-xbrl-financials'
const dataset = '6ab508c67af45f80cecddd21'
const MB = 1024 * 1024
const offline = () => new ProviderError('offline')
type Name = 'filings' | 'facts'
type Release = { sha: string; quarters: string[]; filings: number; facts: number; built: number }
type Budget = { requests: number; wire: number; expanded: number }
type Meta = Awaited<ReturnType<typeof parquetMetadataAsync>>
type Span = { start: number; end: number; first: number; last: number }
type Row = Record<string, unknown>
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })

// The partition is the SEC filing quarter, not an issuer's fiscal quarter.
// Refuse a stale or unfinished partition when the calendar rolls over.
export function filingQuarter(now: number, offset = 0) {
  const day = eastern.format(now)
  const date = new Date(
    Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 - 3 * (offset + 1), 1),
  )
  return date.getUTCFullYear() + 'q' + (Math.floor(date.getUTCMonth() / 3) + 1)
}

async function release(o: WorldOptions): Promise<Release> {
  const policy = { pace: 750, maxBytes: 128 * 1024, pauseOnForbidden: true, retryFloorMs: 120000 }
  const description = await worldJson(o, new URL(base + '/api/datasets/' + repo), policy)
  if (
    !record(description) ||
    description.id !== repo ||
    description._id !== dataset ||
    description.private !== false ||
    description.disabled !== false ||
    description.gated !== false ||
    !record(description.cardData) ||
    description.cardData.license !== 'cc0-1.0' ||
    typeof description.sha !== 'string' ||
    !/^[a-f0-9]{40}$/.test(description.sha)
  )
    throw offline()
  const sha = description.sha
  const manifest = await worldJson(
    o,
    new URL(base + '/datasets/' + repo + '/raw/' + sha + '/meta.json'),
    policy,
  )
  if (
    !record(manifest) ||
    manifest.source !== 'SEC Financial Statement Data Sets (DERA)' ||
    !Array.isArray(manifest.quarters) ||
    manifest.quarters.length !== 4 ||
    typeof manifest.built_at !== 'string' ||
    typeof manifest.filings !== 'number' ||
    !Number.isSafeInteger(manifest.filings) ||
    manifest.filings < 1 ||
    manifest.filings > 50000 ||
    typeof manifest.facts !== 'number' ||
    !Number.isSafeInteger(manifest.facts) ||
    manifest.facts < 1 ||
    manifest.facts > 9000000
  )
    throw offline()
  const quarters = manifest.quarters
  const expected = [0, 1, 2, 3].map((n) => filingQuarter(o.now, n))
  if (!expected.every((q, i) => q === quarters[i])) throw new ProviderError('offline', 300000)
  const year = Number(expected[0].slice(0, 4)),
    month = Number(expected[0][5]) * 3
  const from = Date.UTC(year, month - 12, 1),
    to = Date.UTC(year, month, 0)
  const built = Date.parse(manifest.built_at)
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(manifest.built_at) ||
    !Number.isFinite(built) ||
    new Date(built).toISOString().replace('.000Z', 'Z') !== manifest.built_at ||
    filingQuarter(built) !== expected[0] ||
    built > o.now ||
    manifest.filed_from !== new Date(from).toISOString().slice(0, 10) ||
    manifest.filed_to !== new Date(to).toISOString().slice(0, 10)
  )
    throw offline()
  return { sha, quarters: expected, filings: manifest.filings, facts: manifest.facts, built }
}

// Only resolve the two known Parquet files in the same immutable revision.
// Signed URLs and HTTP response text must not leave this module.
async function locate(o: WorldOptions, name: Name, sha: string, budget: Budget) {
  const timeout = AbortSignal.timeout(18000)
  const head = await o.request(
    base + '/datasets/' + repo + '/resolve/' + sha + '/data/' + name + '.parquet',
    {
      method: 'HEAD',
      redirect: 'manual',
      credentials: 'omit',
      signal: o.signal ? AbortSignal.any([timeout, o.signal]) : timeout,
    },
  )
  await head.body?.cancel().catch(() => {})
  if ([429, 403, 503].includes(head.status)) {
    const hint = head.headers.get('retry-after') ?? ''
    const ms = /^\d+$/.test(hint) ? Number(hint) * 1000 : Date.parse(hint) - Date.now()
    throw new ProviderError('throttled', Number.isSafeInteger(ms) ? Math.max(120000, ms) : 120000)
  }
  const size = Number(head.headers.get('x-linked-size'))
  if (
    head.status !== 302 ||
    head.headers.get('x-repo-commit') !== sha ||
    !Number.isSafeInteger(size) ||
    size < 16 ||
    size > (name === 'facts' ? 96 : 5) * MB
  )
    throw offline()
  const url = new URL(head.headers.get('location') ?? '')
  if (
    url.origin !== 'https://us.aws.cdn.hf.co' ||
    url.username ||
    url.password ||
    url.hash ||
    !url.pathname.startsWith('/xet-bridge-us/' + dataset + '/') ||
    !/^\/xet-bridge-us\/[0-9a-f]{24}\/[0-9a-f]{64}$/.test(url.pathname) ||
    !url.searchParams.get('Policy') ||
    !url.searchParams.get('Signature') ||
    !/^\d{9,12}$/.test(url.searchParams.get('Expires') ?? '')
  )
    throw offline()
  return {
    byteLength: size,
    async slice(start: number, end = size) {
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        end > size ||
        end <= start ||
        end - start > 4 * MB ||
        ++budget.requests > 18 ||
        (budget.wire += end - start) > 22 * MB
      )
        throw offline()
      const request: typeof fetch = async (input, init) => {
        const res = await o.request(input, { ...init, credentials: 'omit' })
        if (
          res.ok &&
          (res.status !== 206 ||
            res.headers.get('content-range') !== 'bytes ' + start + '-' + (end - 1) + '/' + size)
        ) {
          await res.body?.cancel().catch(() => {})
          throw offline()
        }
        return res
      }
      const data = await worldBytes({ ...o, request }, url, {
        pace: 950,
        maxBytes: end - start,
        headers: { Range: 'bytes=' + start + '-' + (end - 1) },
        pauseOnForbidden: true,
        retryFloorMs: 120000,
      })
      if (data.byteLength !== end - start) throw offline()
      return data
    },
  }
}

const identity = [
  'adsh',
  'cik',
  'ticker',
  'company_name',
  'form',
  'fiscal_year',
  'fiscal_period',
  'filed_date',
  'period_end',
  'accepted_utc',
  'source_quarter',
]
const fields = {
  filings: [...identity, 'amended_later'],
  facts: [...identity, 'taxonomy', 'tag', 'uom', 'duration_quarters', 'value'],
}
const typeOf: Record<string, string> = {
  accepted_utc: 'INT64',
  amended_later: 'BOOLEAN',
  duration_quarters: 'INT32',
  value: 'DOUBLE',
}
type File = Awaited<ReturnType<typeof locate>>

async function plan(file: File, name: Name, build: Release, budget: Budget) {
  let metaBytes = 0
  const metadata = await parquetMetadataAsync(
    {
      byteLength: file.byteLength,
      slice: (start, end = file.byteLength) => {
        if ((metaBytes += end - start) > MB || start < 4) throw offline()
        return file.slice(start, end)
      },
    },
    { geoparquet: false, initialFetchSize: 128 * 1024 },
  )
  if (
    metadata.num_rows !== BigInt(build[name]) ||
    metadata.row_groups.length > (name === 'facts' ? 48 : 3)
  )
    throw offline()
  const spans: Span[] = []
  const partitions = new Set<string>()
  let first = 0,
    offset = 4,
    chosen = 0
  for (const group of metadata.row_groups) {
    if (group.num_rows < 1n || group.num_rows > 300000n || group.columns.length > 40)
      throw offline()
    const last = first + Number(group.num_rows)
    let start = Infinity,
      expanded = 0
    const remaining = new Set(fields[name])
    let quarter = ''
    for (const col of group.columns) {
      const m = col.meta_data
      if (
        !m ||
        col.file_path ||
        m.codec !== 'ZSTD' ||
        m.path_in_schema.length !== 1 ||
        m.num_values !== group.num_rows ||
        m.total_uncompressed_size <= 0n ||
        m.total_uncompressed_size > 8n * 1024n * 1024n
      )
        throw offline()
      const key = m.path_in_schema[0]
      if (
        fields[name].includes(key) &&
        (!remaining.delete(key) || m.type !== (typeOf[key] ?? 'BYTE_ARRAY'))
      )
        throw offline()
      const a = Number(m.dictionary_page_offset ?? m.data_page_offset),
        b = a + Number(m.total_compressed_size)
      if (
        !Number.isSafeInteger(a) ||
        !Number.isSafeInteger(b) ||
        a < offset ||
        b <= a ||
        b > file.byteLength ||
        !(Number(m.data_page_offset) >= a && Number(m.data_page_offset) < b)
      )
        throw offline()
      start = Math.min(start, a)
      offset = b
      expanded += Number(m.total_uncompressed_size)
      if (name === 'facts' && key === 'source_quarter') {
        const stats = m.statistics
        if (
          !stats ||
          typeof stats.min_value !== 'string' ||
          stats.min_value !== stats.max_value ||
          !build.quarters.includes(stats.min_value)
        )
          throw offline()
        quarter = stats.min_value
        partitions.add(quarter)
      }
    }
    if (remaining.size) throw offline()
    if (name === 'filings' || quarter === build.quarters[0]) {
      if (
        (chosen += last - first) > 2500000 ||
        offset - start > 4 * MB ||
        expanded > 12 * MB ||
        (budget.expanded += expanded) > 60 * MB
      )
        throw offline()
      spans.push({ first, last, start, end: offset })
    }
    first = last
  }
  if (
    first !== build[name] ||
    !spans.length ||
    spans.length > 12 ||
    (name === 'facts' && partitions.size !== 4)
  )
    throw offline()
  return { metadata, spans }
}

type Page = { rowStart: number; rowEnd: number; columnData: ArrayLike<unknown> }
async function groupRows(file: File, name: Name, metadata: Meta, span: Span, quarter: string) {
  const bytes = await file.slice(span.start, span.end)
  const pages = new Map<string, Page[]>()
  let inflated = 0
  await parquetRead({
    file: {
      byteLength: file.byteLength,
      slice: (a, b = file.byteLength) => {
        if (
          !Number.isSafeInteger(a) ||
          !Number.isSafeInteger(b) ||
          a < span.start ||
          b <= a ||
          b > span.end
        )
          throw offline()
        return bytes.slice(a - span.start, b - span.start)
      },
    },
    metadata,
    useOffsetIndex: false,
    columns: fields[name],
    rowStart: span.first,
    rowEnd: span.last,
    compressors: {
      ZSTD: (input, length) => {
        if (
          !Number.isSafeInteger(length) ||
          length <= 0 ||
          length > 8 * MB ||
          (inflated += length) > 12 * MB
        )
          throw offline()
        const data = zlib.zstdDecompressSync(input, { maxOutputLength: length })
        if (data.byteLength !== length) throw offline()
        return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      },
    },
    onPage: (p) => {
      const key = p.pathInSchema.join('.')
      const parts = pages.get(key) ?? []
      if (
        !fields[name].includes(key) ||
        p.rowStart !== (parts.at(-1)?.rowEnd ?? span.first) ||
        p.rowEnd <= p.rowStart ||
        p.rowEnd > span.last ||
        p.columnData.length !== p.rowEnd - p.rowStart
      )
        throw offline()
      parts.push(p)
      pages.set(key, parts)
    },
  })
  // Pages have independent boundaries. Join by checked absolute positions and
  // materialize only the two share tags, never millions of unrelated facts.
  for (const key of fields[name]) if (pages.get(key)?.at(-1)?.rowEnd !== span.last) throw offline()
  const positions: number[] = []
  if (name === 'facts') {
    for (const p of pages.get('source_quarter')!)
      for (let i = 0; i < p.columnData.length; i++) if (p.columnData[i] !== quarter) throw offline()
    for (const p of pages.get('tag')!)
      for (let i = 0; i < p.columnData.length; i++) {
        const tag = p.columnData[i]
        if (tag === 'CommonStockSharesIssued' || tag === 'CommonStockSharesOutstanding')
          positions.push(p.rowStart + i)
      }
    if (positions.length > 30000) throw offline()
  } else {
    for (let i = span.first; i < span.last; i++) positions.push(i)
  }
  const records: Row[] = positions.map(() => ({}))
  for (const key of fields[name]) {
    let j = 0
    for (const page of pages.get(key)!) {
      while (j < positions.length && positions[j] < page.rowEnd) {
        records[j][key] = page.columnData[positions[j] - page.rowStart]
        j++
      }
    }
  }
  return records
}

export async function filingTables(o: WorldOptions) {
  if (typeof zlib.zstdDecompressSync !== 'function') throw new ProviderError('unsupported')
  const build = await release(o)
  const quarter = build.quarters[0]
  const budget: Budget = { requests: 0, wire: 0, expanded: 0 }
  async function rows(name: Name) {
    const file = await locate(o, name, build.sha, budget)
    const { metadata, spans } = await plan(file, name, build, budget)
    const selected: Row[] = []
    for (const span of spans) {
      o.signal?.throwIfAborted()
      const group = await groupRows(file, name, metadata, span, quarter)
      if (selected.length + group.length > 60000) throw offline()
      for (const row of group) selected.push(row)
    }
    return selected
  }
  const filings = await rows('filings')
  if (!filings.some((row) => row.source_quarter === quarter)) throw offline()
  const facts = await rows('facts')
  o.signal?.throwIfAborted()
  if (!facts.length) throw offline()
  return { quarter, built: build.built, filings, facts }
}
