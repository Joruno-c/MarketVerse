import { afterEach, expect, it, vi } from 'vitest'
import { parquetRead } from 'hyparquet'
import { earlierHkRows } from './hkPriorWindow'

vi.mock('hyparquet', () => ({ parquetRead: vi.fn() }))
const read = vi.mocked(parquetRead)
const archive = {
  rowStart: 15,
  metadata: { num_rows: 20n, row_groups: [{ num_rows: 10n }, { num_rows: 10n }] },
  columns: ['symbol', 'volume', 'amount'],
} as unknown as Parameters<typeof earlierHkRows>[0]
const recent = [
  { symbol: '0123.HK', exchange: 'hk', volume: 0 },
  { symbol: '0124.HK', exchange: 'hk', volume: 12, last_price: 3, high: 2, low: 1 },
  { symbol: '0125.HK', exchange: 'hk', volume: 2, last_price: 2, high: 2, low: 1 },
]
const codes = ['0125.HK', '0123.HK', '0124.HK', 'ABC', '0123.HK', '0123.HK']
function fixture(mode = '') {
  read.mockImplementation(async (o) => {
    const field = o.columns![0]
    const step = field === 'symbol' ? 2 : field === 'amount' ? 3 : 5
    const values =
      field === 'symbol' ? codes : codes.map((_, i) => (field === 'volume' ? i : 10 + i))
    for (let x = 0; x < 5; x += step) {
      if (field === 'amount' && mode === 'missing' && x) break
      const data = values.slice(x, x + step)
      const first = 10 + x + (field === 'amount' && mode === 'shifted' ? 1 : 0)
      o.onPage!({
        pathInSchema: [mode === 'wrong' ? 'name' : field],
        rowStart: first,
        rowEnd: first + data.length,
        columnData: data,
      })
    }
  })
}
afterEach(() => read.mockReset())
it('按物理行号核对各列，避开已读区域及非候选证券', async () => {
  fixture()
  expect(await earlierHkRows(archive, recent)).toEqual([
    { symbol: '0123.HK', volume: 1, amount: 11 },
    { symbol: '0124.HK', volume: 2, amount: 12 },
    { symbol: '0123.HK', volume: 4, amount: 14 },
  ])
  expect(read).toHaveBeenCalledTimes(3)
  for (const [options] of read.mock.calls) {
    expect(options.rowStart).toBe(10)
    expect(options.rowEnd).toBe(15)
    expect(options.columns).toHaveLength(1)
  }
})
it('无旧页、无目标或最后行组太短时不解析，不向上一个行组扩展', async () => {
  for (const rowStart of [0, 9, 10])
    expect(await earlierHkRows({ ...archive, rowStart }, recent)).toEqual([])
  expect(await earlierHkRows(archive, [recent[2]])).toEqual([])
  expect(read).not.toHaveBeenCalled()
})
it('即使末行组很长也只查看末尾二十万行，候选记录超过上限后放弃所有附加列', async () => {
  const big = {
    ...archive,
    rowStart: 218000,
    metadata: { num_rows: 300000n, row_groups: [{ num_rows: 300000n }] },
  } as typeof archive
  read.mockImplementation(async (o) => {
    o.onPage!({
      pathInSchema: ['symbol'],
      rowStart: 100000,
      rowEnd: 116385,
      columnData: new Array(16385).fill('0123.HK'),
    })
  })
  expect(await earlierHkRows(big, recent)).toEqual([])
  expect(read).toHaveBeenCalledOnce()
  expect(read.mock.calls[0][0]).toMatchObject({
    columns: ['symbol'],
    rowStart: 100000,
    rowEnd: 218000,
  })
})
it('解码中途取消后不会继续解码其他列', async () => {
  const controller = new AbortController()
  read.mockImplementation(async (o) => {
    o.onPage!({ pathInSchema: ['symbol'], rowStart: 10, rowEnd: 15, columnData: codes.slice(0, 5) })
    controller.abort()
  })
  await expect(earlierHkRows(archive, recent, controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  })
  expect(read).toHaveBeenCalledOnce()
})
it('旧页包含缺口、错位或解码错误时只回退旧资料，保留取消信号', async () => {
  for (const mode of ['wrong', 'missing', 'shifted']) {
    fixture(mode)
    expect(await earlierHkRows(archive, recent)).toEqual([])
  }
  read.mockRejectedValueOnce(new Error('broken page'))
  expect(await earlierHkRows(archive, recent)).toEqual([])
  const signal = AbortSignal.abort()
  await expect(earlierHkRows(archive, recent, signal)).rejects.toMatchObject({ name: 'AbortError' })
})
