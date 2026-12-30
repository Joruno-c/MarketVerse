import { expect, it, vi, afterEach } from 'vitest'
import { topCompanies } from './topCompanies'
import { stockMarks, sheet } from './stockMarks'
import { stockBadge, prepareStockMarks, markSource } from './stockBadges'

afterEach(() => vi.unstubAllGlobals())

it('解码前按同一挂牌使用本地行业图案，近似代码不会借用图形', () => {
  expect(stockBadge('0700.HK', 'stock', 'HKEX:stock:0700.HK:HKD', 'HK')?.icon?.path).toBeTruthy()
  expect(stockBadge('0700.HK', 'stock', 'HKEX:stock:0700.HK:HKD', 'CN')).toBeUndefined()
  expect(stockBadge('0700.HK', 'stock', 'HKEX:stock:0700.HK:USD', 'HK')).toBeUndefined()
  expect(stockBadge('0700.HK', 'etf', 'HKEX:stock:0700.HK:HKD', 'HK')).toBeUndefined()
  expect(stockBadge('700.HK', 'stock', 'HKEX:stock:0700.HK:HKD', 'HK')).toBeUndefined()
  expect(stockBadge('TSM', 'stock', 'NYSE:stock:TSM:USD', 'US')).toBeUndefined()
  expect(stockBadge('TSM', 'stock', 'NYSE:security:TSM:USD', 'US')?.icon).toBeDefined()
})

it('图集只解码一次，挂牌标识、出处和纹理边界逐项核对', async () => {
  const decode = vi.fn(() => Promise.resolve())
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  const last = Math.max(...Object.values(stockMarks).map((a) => a[0]))
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 36 * 48
      naturalHeight = (Math.floor(last / 36) + 1) * 48
      decode = decode
    },
  )
  expect(sheet.startsWith('data:image/webp;base64,UklGR')).toBe(true)
  await Promise.all([prepareStockMarks(), prepareStockMarks()])
  expect(decode).toHaveBeenCalledTimes(1)
  const ids = new Set(['HKEX:stock:0823.HK:HKD', 'NYSE:stock:NEM:USD'])
  for (const [symbol, exchange, , , , , , rank, kind, cap] of topCompanies) {
    const market =
      exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
    const id = [
      exchange,
      kind,
      symbol.replaceAll('$', '_'),
      { HK: 'HKD', US: 'USD', CN: 'CNY' }[market],
    ].join(':')
    ids.add(id)
    expect(markSource({ market, id, symbol, kind: 'stock' })).not.toBe('文字楼牌')
    if (stockMarks[id]) {
      const mark = stockBadge(symbol, 'stock', id, market)!
      expect(mark.image).toBeDefined()
      const image = mark.image!
      expect(mark.y! + 48).toBeLessThanOrEqual(
        'naturalHeight' in image ? image.naturalHeight : image.height,
      )
      expect(mark.x! + 48).toBeLessThanOrEqual(
        'naturalWidth' in image ? image.naturalWidth : image.width,
      )
      expect(mark.source).toContain(stockMarks[id][2])
    }
    expect(Number.isSafeInteger(cap) && cap > 0 && rank > 0).toBe(true)
  }
  expect(Object.keys(stockMarks).every((id) => ids.has(id))).toBe(true)
  expect(Object.keys(stockMarks).length).toBeGreaterThan(1000)
  expect(network).not.toHaveBeenCalled()
})

it.each(['现成位图', '没有位图', '不支持', '解码超时', '尺寸错误', '空图'] as const)(
  '手机图集遇到%s时只确定一次楼牌来源',
  async (mode) => {
    vi.resetModules()
    const { stockBadge: lookup, prepareStockMarks: prepare } = await import('./stockBadges')
    const decode = vi.fn(async () => {})
    const stamp = vi.fn()
    const width = 36 * 48
    const height =
      (Math.floor(Math.max(...Object.values(stockMarks).map((v) => v[0])) / 36) + 1) * 48
    const bitmap: ImageBitmap = {
      width: mode === '尺寸错误' ? width - 1 : width,
      height: mode === '空图' ? 0 : height,
      close: stamp,
    }
    class Ordinary {
      naturalWidth = width
      naturalHeight = height
      decode = decode
    }
    vi.stubGlobal('Image', Ordinary)
    vi.useFakeTimers()
    try {
      let finish!: (a: ImageBitmap | undefined) => void
      const wait = new Promise<ImageBitmap | undefined>((resolve, reject) => {
        finish = resolve
        if (mode === '不支持') reject(Error('unavailable'))
        else if (mode !== '解码超时') resolve(mode === '没有位图' ? undefined : bitmap)
      })
      const ready = prepare(wait)
      expect(prepare()).toBe(ready)
      if (mode === '解码超时') await vi.advanceTimersByTimeAsync(1510)
      await ready
      const mark = () => lookup('SHW', 'stock', 'NYSE:stock:SHW:USD', 'US')?.image
      const first = mark()
      if (mode === '现成位图') expect(first).toBe(bitmap)
      else expect(first).toBeInstanceOf(Ordinary)
      if (mode === '解码超时') {
        finish(bitmap)
        await Promise.resolve()
        expect(mark()).toBe(first)
      }
      expect(decode).toHaveBeenCalledTimes(mode === '现成位图' ? 0 : 1)
      expect(stamp).toHaveBeenCalledTimes(['尺寸错误', '解码超时', '空图'].includes(mode) ? 1 : 0)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  },
)
