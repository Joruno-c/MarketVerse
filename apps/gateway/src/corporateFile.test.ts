import { mkdtemp, realpath, writeFile, rm, symlink, utimes, stat, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it, expect, vi } from 'vitest'
import type { Instrument } from '@marketverse/shared'
import { automaticTurnover, quotes } from '@marketverse/market-engine'
import { CorporateFile, parseCorporateFile } from './corporateFile'
import { Corporate } from './corporate'

// macOS can expose its temporary directory through /var -> /private/var.
// Canonicalize only the fixture parent. Links inside it must still be rejected.
const fixtureRoot = async (prefix: string) => mkdtemp(join(await realpath(tmpdir()), prefix))

const header =
  'assetId,type,day,unit,currency,total,float,volume,basis,announced,exDate,recordDate,payDate,perUnit,source'
const now = Date.parse('2026-12-12T01:00:00Z')
const q: Instrument = {
  ...quotes.find((x) => x.symbol === 'AAPL')!,
  kind: 'stock',
  category: '科技',
}
const fields = [
  q.id,
  'capital',
  '2026-12-11',
  '股',
  'USD',
  '500000',
  '400000',
  '1000',
  'float',
  '',
  '',
  '',
  '',
  '',
  '示例发行人',
]
const dividend = [
  q.id,
  'dividend',
  '',
  '股',
  'USD',
  '',
  '',
  '',
  '',
  '2026-11-01',
  '2026-11-04',
  '2026-11-04',
  '2026-12-01',
  '0.1200',
  '示例派息记录',
]
const csv = (...rows: string[][]) =>
  Buffer.from([header, ...rows.map((row) => row.join(','))].join('\r\n') + '\r\n')
const parsed = (...rows: string[][]) => parseCorporateFile(csv(...rows), now)
const edit = (row: string[], i: number, v: string) => row.map((s, n) => (i === n ? v : s))
describe('选填本机公司数据', () => {
  it('纯文件模式即使未配置、校验失败、未匹配或仅有分红均禁止联网', async () => {
    const request = vi.fn<typeof fetch>(async () => Response.json({}))
    const absent = await new Corporate({ eastmoney: true }, request).read(q, true)
    expect(absent.localFile).toBe('disabled')
    const root = await fixtureRoot('mv-corporate-offline-')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(now)
    try {
      const file = join(root, 'local.csv')
      const service = new Corporate(
        { corporateFile: file, eastmoney: true, tencent: true },
        request,
      )
      expect((await service.read(q, true)).localFile).toBe('invalid')
      await writeFile(file, csv(edit(dividend, 0, 'NASDAQ:stock:TEST:USD')))
      expect((await service.read(q, true)).localFile).toBe('unmatched')
      await writeFile(file, csv(dividend))
      const one = await service.read(q, true)
      expect(one.localFile).toBe('matched')
      expect(one.dividends).toHaveLength(1)
      expect(one.capital).toBeUndefined()
      expect(request).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
      await rm(root, { recursive: true, force: true })
    }
  })
  it('验证示例、UTF-8、最新日终、单位、币种以及分红原始精度', async () => {
    const template = await readFile('examples/corporate.example.csv')
    expect(parseCorporateFile(template, now).size).toBe(1)
    const older = edit(edit(fields, 2, '2026-12-10'), 5, '499000')
    const bytes = Buffer.concat([Buffer.from([239, 187, 191]), csv(fields, older, dividend)])
    const item = parseCorporateFile(bytes, now).get(q.id)!
    expect(item.capital).toMatchObject({
      total: 500000,
      date: '2026-12-11',
      unit: '股',
      activity: {
        volume: 1000,
        scale: 1,
        denominator: 'float',
        timestamp: '2026-12-11T21:00:00.000Z',
      },
    })
    expect(item.distributions?.rows[0]).toMatchObject({ currency: 'USD', perUnit: '0.1200' })
    const hk = [
      'HKEX:etf:2800.HK:HKD',
      'capital',
      '2026-02-16',
      '份',
      'HKD',
      '500000',
      '',
      '0',
      'total',
      '',
      '',
      '',
      '',
      '',
      '测试半日市',
    ]
    expect(parsed(hk).get(hk[0])?.capital?.activity?.timestamp).toBe('2026-02-16T04:10:00.000Z')
    const stock = [
      'SSE:stock:600519.SH:CNY',
      'capital',
      '2026-12-11',
      '股',
      'CNY',
      '500000',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '示例公司',
    ]
    expect(parsed(stock).get(stock[0])?.capital?.activity).toBeUndefined()
  })
  it('任何一行无效则整份拒绝，不按简称、错误币种或单位猜测', () => {
    for (const row of [
      fields.slice(1),
      edit(fields, 0, 'AAPL'),
      edit(fields, 0, 'SSE:stock:600001.SZ:CNY'),
      edit(fields, 0, 'SSE:stock:600001.SH:USD'),
      edit(fields, 2, '2026-12-12'),
      edit(fields, 2, '2026-12-14'),
      edit(fields, 3, '份'),
      edit(fields, 4, 'HKD'),
      edit(fields, 5, '500000.5'),
      edit(fields, 5, '9007199254740992'),
      edit(fields, 6, '600000'),
      edit(fields, 6, ''),
      edit(fields, 7, ''),
      edit(fields, 8, '流通量'),
      edit(fields, 10, '2026-01-01'),
      edit(fields, 14, '=HYPERLINK(2)'),
      edit(fields, 14, '<img onerror=alert(1)>'),
      edit(fields, 14, '财报\u202e伪装'),
      edit(dividend, 3, '份'),
      edit(dividend, 4, 'JPY'),
      edit(dividend, 9, '2026-12-14'),
      edit(dividend, 10, '2026-02-29'),
      edit(dividend, 11, '2025-12-12'),
      edit(dividend, 12, '2026-11-03'),
      edit(dividend, 13, '0.0'),
      edit(dividend, 13, '1e3'),
    ])
      expect(() => parsed(edit(fields, 2, '2026-12-10'), row)).toThrow()
    expect(() => parsed(fields, fields)).toThrow()
    expect(() => parsed(dividend, edit(dividend, 13, '0.45'))).toThrow()
    expect(() => parseCorporateFile(csv(fields), Date.parse('2026-12-11T19:00Z'))).toThrow()
    expect(() => parseCorporateFile(Buffer.alloc(4194305), now)).toThrow()
    expect(() => parseCorporateFile(Buffer.from([255, 254, 253]), now)).toThrow()
  })
  it('从文件重读覆盖缓存，原路径、未选择资产和本机资料不发送到网络', async () => {
    const path = await fixtureRoot('mv-corporate-')
    const file = join(path, 'company.csv')
    const request = vi.fn<typeof fetch>(async () => Response.json({}))
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(now)
      await writeFile(file, csv(fields, dividend, edit(dividend, 0, 'NASDAQ:stock:TEST:USD')))
      const service = new Corporate({ corporateFile: file }, request)
      const a = await service.read(q)
      expect(a.localFile).toBe('matched')
      expect(a.capital?.total).toBe(500000)
      expect(a.dividends).toHaveLength(1)
      expect(JSON.stringify(a)).not.toContain('TEST')
      expect(JSON.stringify(a)).not.toContain(path)
      const quote = {
        ...quotes[0],
        ...q,
        price: 100,
        mode: 'delayed' as const,
        source: '公开行情',
        timestamp: '2026-12-11T20:40:00.000Z',
      }
      expect(automaticTurnover(quote, a, now)).toMatchObject({
        volume: 1000,
        shares: 400000,
        rate: 0.0025,
        basis: 'float',
      })
      expect(
        automaticTurnover({ ...quote, timestamp: '2026-12-10T20:00:00.000Z' }, a, now),
      ).toBeUndefined()
      const stamp = await stat(file)
      await writeFile(
        file,
        csv(edit(fields, 5, '600000'), dividend, edit(dividend, 0, 'NASDAQ:stock:TEST:USD')),
      )
      await utimes(file, stamp.atime, stamp.mtime)
      const b = await service.read(q)
      expect(b.capital?.total).toBe(600000)
      expect(request).not.toHaveBeenCalled()
      await writeFile(file, csv(dividend))
      const d = await service.read(q)
      expect(d.capital).toBeUndefined()
      expect(d.dividends).toHaveLength(1)
      expect(request).toHaveBeenCalled()
      const seen = JSON.stringify(request.mock.calls)
      expect(seen).not.toContain('示例派息记录')
      expect(seen).not.toContain('company.csv')
      expect(seen).not.toContain('TEST')
      expect(seen).not.toContain('0.1200')
      vi.setSystemTime(now + 2000)
      await writeFile(file, csv(fields, edit(dividend, 13, '-1')))
      const invalid = await service.read(q)
      expect(invalid.localFile).toBe('invalid')
      expect(invalid.capital).toBeUndefined()
      expect(invalid.dividends).toHaveLength(0)
    } finally {
      vi.useRealTimers()
      await rm(path, { recursive: true, force: true })
    }
  })
  it('禁用网络/设备/链接/异常长度路径，未配置时维持公开源行为', async () => {
    for (const path of [
      'https://example.invalid/x.csv',
      '//server/share/x.csv',
      '\\\\server\\share\\x.csv',
      'file:///example.csv',
      'folder/../x.csv',
      'con.csv',
      './x.exe',
      './x.csv:secret',
      'a'.repeat(1200) + '.csv',
    ])
      expect((await new CorporateFile(path).select(q, now)).state).toBe('invalid')
    const root = await fixtureRoot('mv-local-')
    const place = await fixtureRoot('mv-mirror-')
    try {
      await writeFile(join(root, 'ok.csv'), csv(fields))
      await symlink(root, join(place, 'link'), process.platform === 'win32' ? 'junction' : 'dir')
      const through = await new CorporateFile(join(place, 'link', 'ok.csv')).select(q, now)
      expect(through.state).toBe('invalid')
      const qhk: Instrument = {
        ...q,
        id: 'HKEX:stock:0700.HK:HKD',
        symbol: '0700.HK',
        exchange: 'HKEX',
        market: 'HK',
        currency: 'HKD',
      }
      const disabled = await new Corporate({}, async () => Response.json({})).read(qhk)
      expect(disabled.localFile).toBeUndefined()
      expect((await new CorporateFile(join(root, 'ok.csv')).select(qhk, now)).state).toBe(
        'unmatched',
      )
    } finally {
      await rm(place, { recursive: true, force: true })
      await rm(root, { recursive: true, force: true })
    }
  })
})
