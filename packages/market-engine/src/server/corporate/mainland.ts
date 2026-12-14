import type { CapitalSnapshot, Instrument } from '@marketverse/shared'
import { count, day, object, read, type CorporateOptions } from './base'

// The exchange requests a text link to its homepage, not to an internal report endpoint.
const source = { provider: '深圳证券交易所', href: 'https://www.szse.cn/' }

function roundedLots(raw: unknown, precision: 100 | 1000000) {
  if (typeof raw !== 'string' || !/^(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{2}$/.test(raw)) return
  return count(raw.replace(/[.,]/g, '') + String(precision).slice(1))
}
function singleReport(raw: unknown, catalog: string, now: number) {
  if (!Array.isArray(raw)) return
  const pages = raw.filter(
    (p) =>
      object(p) &&
      object(p.metadata) &&
      p.metadata.catalogid === catalog &&
      p.metadata.tabkey === 'tab1',
  )
  if (pages.length !== 1) return
  const p: unknown = pages[0]
  if (!object(p) || p.error || !object(p.metadata) || !Array.isArray(p.data) || p.data.length !== 1)
    return
  const meta = p.metadata
  const cols = meta.cols
  const date = typeof meta.subname === 'string' && day(meta.subname.trim())
  const row: unknown = p.data[0]
  if (
    !date ||
    Date.parse(date + 'T00:00:00+08:00') > now ||
    !object(row) ||
    !object(cols) ||
    meta.recordcount !== 1
  )
    return
  return { name: meta.name, date, cols, row }
}
export function szseCount(raw: unknown, symbol: string, now: number): CapitalSnapshot | undefined {
  const report = singleReport(raw, '1110', now)
  if (!report) return
  const { name, cols, row, date } = report
  if (
    name !== 'A股列表' ||
    row.agdm !== symbol ||
    cols.agdm !== 'A股代码' ||
    cols.agzgb !== 'A股总股本<br>（亿股）' ||
    cols.agltgb !== 'A股流通股本<br>（亿股）'
  )
    return
  const total = roundedLots(row.agzgb, 1000000)
  const float = roundedLots(row.agltgb, 1000000)
  if (!total || !float || float > total) return
  return {
    date,
    total,
    float,
    asOf: 'report',
    unit: '股',
    precision: 1000000,
    source,
  }
}
export function szseFundCount(
  raw: unknown,
  symbol: string,
  now: number,
): CapitalSnapshot | undefined {
  const report = singleReport(raw, '1945', now)
  if (!report) return
  const { name, cols, row, date: listDate } = report
  if (
    name !== 'ETF列表' ||
    cols.sys_key !== '证券代码' ||
    typeof row.sys_key !== 'string' ||
    typeof cols.dqgm !== 'string'
  )
    return
  // Require the displayed code and the code in the report's link to agree.
  // Only read literal digits. No URLs or HTML from the report leave this parser.
  const code =
    /^<a href='https?:\/\/www\.szse\.cn\/market\/trend\/index\.html\?code=(\d{6})'><u>\1<\/u><\/a>$/.exec(
      row.sys_key,
    )
  if (!code || code[1] !== symbol) return
  // The unit count has its own date in the column heading. The list may be newer.
  const header =
    /^当前规模<br>（万份）(?:<span class='tip'><span class='tipTxt'><i><\/i>[^<>]{1,180}<\/span><\/span>)?<br>（(\d{4}-\d\d-\d\d)）$/.exec(
      cols.dqgm,
    )
  const date = day(header?.[1])
  const total = roundedLots(row.dqgm, 100)
  if (!date || date > listDate || !total) return
  return { date, total, asOf: 'report', unit: '份', precision: 100, source }
}
export async function szseCapital(q: Instrument, o: CorporateOptions) {
  if (
    q.market !== 'CN' ||
    q.exchange !== 'SZSE' ||
    !/^\d{6}\.SZ$/.test(q.symbol) ||
    (q.kind !== 'stock' && q.kind !== 'etf')
  )
    return
  const symbol = q.symbol.slice(0, 6)
  const list =
    q.kind === 'stock' ? '1110&TABKEY=tab1&txtDMorJC=' : '1945&TABKEY=tab1&txtQueryKeyAndJC='
  const url =
    'https://www.szse.cn/api/report/ShowReport/data?SHOWTYPE=JSON&CATALOGID=' + list + symbol
  const raw: unknown = JSON.parse(await read(o, url))
  return q.kind === 'stock' ? szseCount(raw, symbol, o.now) : szseFundCount(raw, symbol, o.now)
}
