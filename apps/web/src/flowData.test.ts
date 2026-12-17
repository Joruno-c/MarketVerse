import { describe, expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import type { Market } from '@marketverse/shared'
import {
  demoFlows,
  FlowError,
  flowAmount,
  flowFileLimit,
  flowHeader,
  flowQuoteMap,
  flowTemplate,
  flowValue,
  gross,
  magnitude,
  net,
  parseFlowFile,
  rankFlows,
  type FlowRow,
} from './flowData'

const now = new Date('2024-06-05T01:00:00Z')
const bytes = (s: string) => new TextEncoder().encode(s).buffer
const parse = (s: string, m: Market = 'US') => parseFlowFile(bytes(flowHeader + '\n' + s), m, now)
const valid = '2024-06-04,US,USD,AAPL,科技,10.50,0.01'

describe('行业资金流向 · 本地文件', () => {
  it.each(['US', 'HK', 'CN', 'CRYPTO'] as const)(
    '%s 模板不含成交，示例自动标为模拟且按日隔离',
    (m) => {
      const file = parseFlowFile(bytes(flowTemplate(m, true)), m, now)
      expect(file.example).toBe(true)
      expect(file.dates.size).toBe(2)
      const first = rankFlows(file.dates.get('2024-06-03')!, 'net', false)
      const next = rankFlows(file.dates.get('2024-06-04')!, 'net', false)
      expect(first.sectors).toHaveLength(3)
      expect(net(first.sum)).toBe(11000000n)
      expect(net(next.sum)).toBe(-11000000n)
      expect(() => parseFlowFile(bytes(flowTemplate(m, false)), m, now)).toThrow(/第 2 行日期/)
      expect(() =>
        parseFlowFile(bytes(flowTemplate(m, true)), m === 'US' ? 'HK' : 'US', now),
      ).toThrow(/市场与币种/)
    },
  )

  it('支持 UTF-8 签名、CRLF、加引号、英文表头和未关联标的，金额按分保存', () => {
    const csv =
      '\ufeffdate,market,currency,symbol,sector,activeBuy,activeSell\r\n' +
      '2024-02-29,US,USD,"abc.b","科技 (A)",999999999999999.99,0.1\r\n'
    const file = parseFlowFile(bytes(csv), 'US', now)
    expect(file.example).toBe(false)
    expect(file.dates.get('2024-02-29')).toEqual([
      { symbol: 'ABC.B', sector: '科技 (A)', buy: 99999999999999999n, sell: 10n },
    ])
  })

  it('按交易地核对未来日期，规范港股前导零，拒绝同日重复', () => {
    expect(() => parse(valid.replace('06-04', '06-05'))).toThrow(/日期/)
    const row = '2024-06-05,HK,HKD,00700.HK,通讯,0,10'
    expect(parse(row, 'HK').dates.get('2024-06-05')![0].symbol).toBe('0700.HK')
    expect(() => parse(row + '\n' + row.replace('00700', '0700'), 'HK')).toThrow(
      /第 3 行同日代码重复/,
    )
    expect(() => parse(valid + '\n' + valid.replace('AAPL,科技', 'aapl,金融'))).toThrow(/重复/)
  })

  it.each([
    ['2024-06-04', '2024-02-30'],
    ['2024-06-04', '2024/06/04'],
    ['US', 'HK'],
    ['USD', 'USDT'],
    ['AAPL', '600519.SH'],
    ['科技', '=SUM(A1)'],
    ['科技', '<a>'],
    ['科技', ''],
    ['10.50', ''],
    ['10.50', '-1'],
    ['10.50', '1.111'],
    ['10.50', '1e3'],
    ['10.50', 'NaN'],
    ['10.50', '1,000'],
    ['10.50', '1'.repeat(16)],
    ['10.50', '1'.repeat(512)],
  ])('拒绝异常字段 %s = %s', (before, after) => {
    expect(() => parse(valid.replace(before, after))).toThrow(/第 2 行/)
  })

  it('整份校验，拒绝无效编码、超限、错误或空表头', () => {
    expect(() => parseFlowFile(new Uint8Array([0xff]).buffer, 'US')).toThrow(/UTF-8/)
    expect(() => parseFlowFile(new ArrayBuffer(flowFileLimit + 1), 'US')).toThrow(/2 MiB/)
    expect(() => parse((valid + '\n').repeat(20001))).toThrow(/20,000/)
    expect(() => parseFlowFile(bytes(''), 'US')).toThrow(FlowError)
    expect(() => parseFlowFile(bytes(flowHeader.replace('行业', '市值')), 'US')).toThrow(/表头/)
    expect(() => parse('')).toThrow(/至少一条/)
    expect(() => parse(valid + '\n' + valid.replace('AAPL', 'MSFT').replace('USD', 'CNY'))).toThrow(
      /第 3 行/,
    )
  })
})

describe('行业资金流向 · 口径与方向', () => {
  const data: FlowRow[] = [
    { symbol: 'A', sector: '科技', buy: 200n, sell: 100n },
    { symbol: 'B', sector: '科技', buy: 1n, sell: 11n },
    { symbol: 'C', sector: '医疗', buy: 60n, sell: 0n },
    { symbol: 'D', sector: '工业', buy: 10n, sell: 100n },
    { symbol: 'E', sector: '能源', buy: 0n, sell: 0n },
  ]
  it('先加总成交再计算比率，净额与净占比排序分离，零成交净占比始终在末尾', () => {
    const { sum, sectors } = rankFlows(data, 'net', false)
    expect(sum).toEqual({ buy: 271n, sell: 211n })
    expect(sectors.map((s) => s.sector)).toEqual(['科技', '医疗', '能源', '工业'])
    expect(sectors[0].members.map((r) => r.symbol)).toEqual(['A', 'B'])
    expect(flowValue(sectors[0], 'ratio')).toBe('+28.85%')
    expect(flowValue(sectors[2], 'ratio')).toBe('—')
    expect(flowValue(sectors[3], 'net')).toBe('−0.90')
    expect(magnitude(sectors[3], 'net')).toBe(90)
    expect(rankFlows(data, 'ratio', false).sectors[0].sector).toBe('医疗')
    const out = rankFlows(data, 'ratio', true)
    expect(out.sectors.map((s) => s.sector)).toEqual(['工业', '科技', '医疗', '能源'])
    expect(out.sectors[1].members[0].symbol).toBe('B')
    expect(magnitude(out.sectors[3], 'ratio')).toBe(0)
    expect(data[0].symbol).toBe('A')
  })

  it('极小的差值不变成零，精度超过安全整数时仍按实际净占比排序', () => {
    const base = 99999999999999990n
    const data = [1n, 2n].map((extra) => ({
      sector: String(extra),
      symbol: String(extra),
      buy: base + extra,
      sell: base,
    }))
    const { sum, sectors } = rankFlows(data, 'ratio', false)
    expect(flowAmount(sum.buy, true)).toBe('1999999999999999.83')
    expect(flowValue(sum, 'net')).toBe('+0.03')
    expect(flowValue(sum, 'ratio')).toBe('<+0.01%')
    expect(sectors[0].members[0].symbol).toBe('2')
    expect(flowAmount(1000000n)).toBe('1.00 万')
    expect(flowAmount(-10000000000n)).toBe('−1.00 亿')
    expect(flowAmount(100000000000000n)).toBe('1.00 万亿')
  })

  it('模拟独立于涨跌与交易量，拒绝用真实价格生成虚构流向，关联排除基金和歧义标的', () => {
    const map = flowQuoteMap(quotes, 'US', true)
    const examples = demoFlows(map)
    expect(examples.length).toBeGreaterThan(20)
    expect(examples.every(({ symbol }) => map.get(symbol)?.kind === 'stock')).toBe(true)
    for (const f of examples)
      expect(gross(f)).toBe(BigInt(Math.round(map.get(f.symbol)!.turnover * 100)))
    const flipped = quotes.map((q) => ({ ...q, price: 1, change: -q.change, volume: 0 }))
    expect(demoFlows(flowQuoteMap(flipped, 'US', true))).toEqual(examples)
    const real = { ...map.get('AAPL')!, mode: 'live' as const }
    expect(demoFlows(flowQuoteMap([real], 'US', false))).toEqual([])
    expect(flowQuoteMap([real], 'US', true).size).toBe(0)
    expect(flowQuoteMap([real, real], 'US', false).size).toBe(0)
  })
})
