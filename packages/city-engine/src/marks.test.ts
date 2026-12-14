import { afterEach, expect, it, vi } from 'vitest'
import { drawMark } from './marks'
import { markVectors } from './marks-vectors'

class LocalPath {
  arc = vi.fn()
  roundRect = vi.fn()
  constructor(readonly path?: string) {}
}

function painter() {
  const commands = {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    measureText: () => ({ width: 92, actualBoundingBoxAscent: 74, actualBoundingBoxDescent: 6 }),
  }
  const ctx = commands as unknown as CanvasRenderingContext2D
  return { commands, ctx }
}

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['BTC', 'crypto', 'COINLORE:crypto:C90:USD', 'CRYPTO', true],
  ['BTC', 'crypto', 'COINLORE:crypto:C900:USD', 'CRYPTO', false],
  ['BTC', 'stock', 'NYSE:stock:BTC:USD', 'US', false],
  ['NVDA', 'stock', 'NASDAQ:stock:NVDA:USD', 'US', true],
  ['NVDA', 'stock', 'NYSE:stock:NVDA:USD', 'US', false],
  ['NVDA', 'stock', 'NASDAQ:stock:NVDA:USD', 'CN', false],
  ['NVDA', 'crypto', 'COINLORE:crypto:C199:USD', 'CRYPTO', false],
  ['ETH', 'crypto', 'DEMO:crypto:ETH:USD', 'CRYPTO', true],
  ['ETH', 'crypto', 'DEMO:crypto:SOL:USD', 'CRYPTO', false],
] as const)(
  '核实市场、资产类型和项目编号后才绘制 %s 的本地路径',
  (symbol, kind, id, market, known) => {
    vi.stubGlobal('Path2D', LocalPath)
    const { ctx, commands } = painter()
    drawMark(ctx, symbol, '', 0, 0, 128, kind, id, market)
    expect(commands.fillText).toHaveBeenCalledTimes(known ? 0 : 1)
  },
)

it('draws each local path as data at the requested tile center without network access', () => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('Path2D', LocalPath)
  for (const [symbol, vector] of Object.entries(markVectors)) {
    if (!vector) continue
    const { ctx, commands } = painter()
    drawMark(ctx, symbol.toLowerCase(), '', 20, 30, 64)
    expect(commands.translate).toHaveBeenNthCalledWith(1, 52, 62)
    expect(commands.scale).toHaveBeenNthCalledWith(1, 0.5, 0.5)
    expect(commands.fill).toHaveBeenCalledTimes(vector.layers.length + 1)
    expect(commands.fillText).not.toHaveBeenCalled()
    for (const [i, layer] of vector.layers.entries()) {
      expect(layer.path).toMatch(/^[MLHVCSQTAZ0-9.,\- ]+$/i)
      if (layer.fill) expect(layer.fill).toMatch(/^#[a-f\d]{6}$/i)
      const [shape, rule] = commands.fill.mock.calls[i + 1]
      expect(shape.path).toBe(layer.path)
      expect(rule).toBe(layer.evenOdd ? 'evenodd' : 'nonzero')
    }
    expect(commands.restore).toHaveBeenCalledTimes(1)
  }
  expect(request).not.toHaveBeenCalled()
})

it.each([
  ['  nvda ', '', 'NV'],
  ['0700.HK', '腾讯控股', '腾'],
  ['600519.SH', '贵州茅台', '茅'],
  ['BTC', '比特币', '₿'],
  ['CNY', '人民币', '¥'],
  ['UNKNOWN', '新标的', '新'],
  ['XYZ', '', 'XYZ'],
  ['', '', '?'],
])('retains a local text badge for %s when path support is missing', (symbol, name, text) => {
  vi.stubGlobal('Path2D', undefined)
  const { ctx, commands } = painter()
  drawMark(ctx, symbol, name, 0, 0, 128)
  expect(commands.fillText).toHaveBeenCalledWith(text, 0, 34)
  expect(commands.restore).toHaveBeenCalledTimes(1)
})

it('does not affect adjacent atlas tiles on invalid input or a failed paint', () => {
  const { ctx, commands } = painter()
  for (const size of [0, -1, Infinity, NaN]) drawMark(ctx, 'QQQ', '', 0, 0, size)
  expect(commands.save).not.toHaveBeenCalled()
  commands.fillText.mockImplementation(() => {
    throw new Error('paint failed')
  })
  expect(() => drawMark(ctx, 'QQQ', '', 0, 0, 128)).toThrow('paint failed')
  expect(commands.restore).toHaveBeenCalledTimes(1)
})
