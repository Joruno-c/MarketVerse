import { constants } from 'node:fs'
import { lstat, open, realpath, statfs } from 'node:fs/promises'
import { parse, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { matchesInstrument } from '@marketverse/shared'
import { marketSession } from '@marketverse/market-engine'
import type {
  CapitalSnapshot,
  CorporateData,
  Currency,
  DividendNotice,
  DisclosureSource,
  Instrument,
} from '@marketverse/shared'

const maxBytes = 4 * 1024 * 1024
const maxRows = 40000
const header =
  'assetId,type,day,unit,currency,total,float,volume,basis,announced,exDate,recordDate,payDate,perUnit,source'
const date = z.iso.date()
type Region = 'US' | 'HK' | 'CN'
interface LocalRow {
  capital?: CapitalSnapshot
  distributions?: { source: DisclosureSource; rows: DividendNotice[] }
}
interface Match {
  state: NonNullable<CorporateData['localFile']>
  data?: LocalRow
  key: string
}

function requireValid(good: unknown): asserts good {
  if (!good) throw new Error('本机资料未通过校验')
}

// Paths come only from operator configuration. Reject UNC, URI, alternate data
// streams, Windows devices, parent traversal and links, including directory links.
async function bytesFromFile(input: string) {
  const drive = process.platform === 'win32' && /^[a-z]:[\\/]/i.test(input)
  const plain = drive ? input.slice(2) : input
  requireValid(
    input.length <= 1024 &&
      /\.csv$/i.test(input) &&
      !/^[\\/]{2}/.test(plain) &&
      !/[:?*<>|"\p{Cc}\p{Cf}]/u.test(plain) &&
      !plain
        .split(/[\\/]/)
        .some((s) => s === '..' || /^(?:aux|prn|con|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(s)),
  )
  const file = resolve(input)
  requireValid(!/^[\\/]{2}/.test(file))
  const root = parse(file).root
  let dir = root
  const parts = file.slice(root.length).split(sep)
  for (const part of parts.slice(0, -1)) {
    dir = resolve(dir, part)
    const stat = await lstat(dir)
    requireValid(stat.isDirectory() && !stat.isSymbolicLink())
  }
  const info = await lstat(file)
  requireValid(info.isFile() && info.size > 0 && info.size <= maxBytes && !info.isSymbolicLink())
  const canonical = await realpath(file)
  requireValid(!/^[\\/]{2}/.test(canonical))
  if (process.platform !== 'win32') {
    const fs = await statfs(file)
    // Network filesystems reporting one of the NFS / SMB / CIFS magic values.
    requireValid(![0x6969, 0x517b, 0xff534d42, 0xfe534d42].includes(fs.type >>> 0))
  }
  const f = await open(
    file,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0),
  )
  try {
    async function unchanged() {
      const s = await f.stat()
      requireValid(
        s.isFile() &&
          s.size === info.size &&
          s.ino === info.ino &&
          s.dev === info.dev &&
          s.mtimeMs === info.mtimeMs &&
          s.ctimeMs === info.ctimeMs,
      )
    }
    await unchanged()
    const bytes = Buffer.alloc(info.size)
    let offset = 0
    while (offset < bytes.length) {
      const got = await f.read(bytes, offset, bytes.length - offset, offset)
      requireValid(got.bytesRead > 0)
      offset += got.bytesRead
    }
    await unchanged()
    return bytes
  } finally {
    await f.close()
  }
}

function identity(id: string) {
  const [exchange, kind, symbol, currency, ...more] = id.split(':')
  requireValid(
    !more.length &&
      symbol &&
      (kind === 'stock' || kind === 'etf') &&
      (currency === 'CNY' || currency === 'HKD' || currency === 'USD'),
  )
  const market: Region =
    exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
  requireValid(
    matchesInstrument({ id, exchange, kind, symbol, market, currency }) &&
      (market !== 'HK' || currency === 'HKD') &&
      (market !== 'US' || /^[A-Z][A-Z0-9]{0,8}(?:[.-][A-Z])?$/.test(symbol)),
  )
  return { market, kind, currency }
}
const closeCache = new Map<string, number>()
function sessionClose(m: Region, s: string) {
  const key = m + s
  const known = closeCache.get(key)
  if (known) return known
  const start = Date.parse(date.parse(s))
  const hour = 3600000
  const openAt = (h: number) => marketSession(m, start + h * hour) === 'Open'
  requireValid(openAt(m === 'US' ? 15 : 2))
  const end =
    start +
    (m === 'CN'
      ? 7
      : m === 'HK'
        ? openAt(6)
          ? 8
          : 4
        : (openAt(13.5) ? 13.5 : 14.5) + (openAt(19) ? 6.5 : 3.5)) *
      hour +
    (m === 'HK' ? 600000 : 0)
  if (closeCache.size > 4096) closeCache.clear()
  closeCache.set(key, end)
  return end
}
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
function count(raw: string, zero = false) {
  requireValid(
    /^(?:0|[1-9]\d{0,15})$/.test(raw) && Number.isSafeInteger(Number(raw)) && (zero || raw !== '0'),
  )
  return Number(raw)
}

function localSource(label: string): DisclosureSource {
  requireValid(
    /^[A-Za-z0-9\p{Script=Han}][A-Za-z0-9\p{Script=Han} ·()（）_-]{0,29}$/u.test(label) &&
      label.trim() === label,
  )
  return { local: true, provider: '本机 · ' + label, href: '' }
}

export function parseCorporateFile(bytes: Uint8Array, now: number) {
  requireValid(bytes.length > 0 && bytes.length <= maxBytes)
  const content = new TextDecoder('utf-8', { fatal: true })
    .decode(bytes)
    .replace(/\r\n/g, '\n')
    .replace(/\n{1,2}$/, '')
  const lines = content.split('\n', maxRows + 2)
  requireValid(lines[0] === header && lines.length > 1 && lines.length <= maxRows + 1)
  const records = new Map<string, LocalRow>()
  const sessions = new Set<string>()
  const usDate = eastern.format(now),
    asiaDate = new Date(now + 8 * 3600000).toISOString().slice(0, 10)
  for (const line of lines.slice(1)) {
    requireValid(line.length <= 512 && /^[^"\p{Cc}\p{Cf}]*$/u.test(line))
    const fields = line.split(',')
    requireValid(fields.length === 15)
    const [
      id,
      type,
      day,
      unit,
      currency,
      total,
      float,
      volume,
      basis,
      announced,
      exDate,
      recordDate,
      payDate,
      perUnit,
      label,
    ] = fields
    const info = identity(id)
    const entry: LocalRow = records.get(id) ?? {}
    const source = localSource(label)
    const key = id + '/' + type + '/' + (type === 'capital' ? day : exDate)
    requireValid(!sessions.has(key))
    sessions.add(key)
    const etf = info.kind === 'etf'
    const expectedUnit = etf ? '份' : '股'
    if (type === 'capital') {
      requireValid(
        unit === expectedUnit &&
          currency === info.currency &&
          !announced &&
          !exDate &&
          !recordDate &&
          !payDate &&
          !perUnit,
      )
      const at = sessionClose(info.market, day)
      requireValid(at <= now)
      const c: CapitalSnapshot = {
        source,
        asOf: 'daily',
        date: day,
        unit: expectedUnit,
        total: count(total),
      }
      if (float) {
        c.float = count(float)
        requireValid(!etf && c.float <= c.total)
      }
      if (volume) {
        requireValid(basis === 'total' || (basis === 'float' && c.float))
        c.activity = {
          timestamp: new Date(at).toISOString(),
          volume: count(volume, true),
          denominator: basis,
          scale: 1,
        }
      } else requireValid(!basis)
      if (!entry.capital || entry.capital.date < day) entry.capital = c
    } else {
      requireValid(type === 'dividend' && !day && !total && !float && !volume && !basis)
      requireValid(unit === expectedUnit || (unit === 'ADR' && info.market === 'US' && !etf))
      requireValid(
        ['USD', 'HKD', 'CNY'].includes(currency) &&
          /^(?:0|[1-9]\d{0,9})(?:\.\d{1,13})?$/.test(perUnit) &&
          /[1-9]/.test(perUnit),
      )
      const listed = info.market === 'US' ? usDate : asiaDate
      requireValid(date.parse(announced) <= listed && announced <= exDate)
      sessionClose(info.market, exDate)
      if (recordDate) requireValid(date.parse(recordDate) >= announced)
      if (payDate)
        requireValid(date.parse(payDate) >= exDate && (!recordDate || payDate >= recordDate))
      entry.distributions ??= { source, rows: [] }
      requireValid(entry.distributions.source.provider === source.provider)
      entry.distributions.rows.push({
        currency: currency as Currency,
        announced,
        exDate,
        recordDate: recordDate || undefined,
        payDate: payDate || undefined,
        perUnit,
        adr: unit === 'ADR' || undefined,
      })
    }
    records.set(id, entry)
  }
  for (const entry of records.values()) {
    if (entry.distributions)
      entry.distributions.rows = entry.distributions.rows
        .sort((a, b) => b.exDate.localeCompare(a.exDate))
        .slice(0, 20)
  }
  return records
}

// Digest the whole bounded input on each new query, including replacements
// with the same filename, size and modification date. Never transmit the digest.
export class CorporateFile {
  private active?: Promise<Buffer>
  private parsed?: { hash: string; rows: Map<string, LocalRow> }
  constructor(private readonly path: string) {}
  async select(q: Instrument, now: number): Promise<Match> {
    try {
      const reading = (this.active ??= bytesFromFile(this.path))
      let bytes: Buffer
      try {
        bytes = await reading
      } finally {
        if (this.active === reading) this.active = undefined
      }
      const hash = createHash('sha256').update(bytes).digest('hex')
      if (this.parsed?.hash !== hash) this.parsed = { hash, rows: parseCorporateFile(bytes, now) }
      const data = this.parsed.rows.get(q.id)
      if (data) {
        const { market } = identity(q.id)
        requireValid(
          q.id === [q.exchange, q.kind, q.symbol, q.currency].join(':') && q.market === market,
        )
      }
      return { state: data ? 'matched' : 'unmatched', data, key: data ? hash : 'none' }
    } catch {
      this.parsed = undefined
      return { state: 'invalid', key: 'invalid' }
    }
  }
}
