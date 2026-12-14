import type { WorldBatch, WorldItem } from '../packages/shared/src'

const themes = [
  '租赁住宅',
  '商业街区',
  '高速公路',
  '仓储物流',
  '数据中心',
  '产业园区',
  '水务水利',
  '清洁能源',
  '能源供应',
]
const timestamp = '2026-12-11T07:00:00Z'
function trust(i: number): WorldItem {
  const symbol = String(508001 + i) + '.SH'
  const id = 'SSE:security:' + symbol + ':CNY'
  const theme = themes[i % themes.length]
  return {
    id,
    symbol,
    market: 'CN',
    exchange: 'SSE',
    currency: 'CNY',
    kind: 'security',
    category: 'REIT',
    sector: '房地产',
    industry: '名称主题 · ' + theme,
    name: theme + '（模拟） ' + (i + 1) + ' 号 REIT',
    ref: symbol,
    quote: {
      id,
      timestamp,
      source: '模拟数据 · 本地测试',
      mode: 'delayed',
      price: 2 + ((73 * i) % 900) / 100,
      change: (((i * 53 + 3) % 40) - 20) / 10,
    },
  }
}
export function reitBoard(count: number): WorldBatch {
  const items = Array.from({ length: count }, (_, i) => trust(i))
  return {
    market: 'CN',
    source: '模拟目录 · 仅供测试',
    asOf: timestamp,
    items,
    count: items.length,
    classified: items.length,
    priced: items.length,
    cursor: 1,
    loading: false,
    canHistory: false,
    canRefresh: false,
    partial: true,
    reset: true,
    notes: [],
  }
}
