import type { WorldBook, WorldItem } from '@marketverse/shared'
import { nasdaqLines, nasdaqListing } from './nasdaqRows'
import { ProviderError } from '../../provider'
import type { WorldOptions } from './types'
import { worldText } from './usTransport'
import { reviewedTrust } from './usBusinessEvidence'

export function parseUSDirectory(text: string, now: number): WorldBook {
  const { lines, timestamp, statusDate } = nasdaqLines(text, now)
  const map = new Map<string, WorldItem>()

  let skipped = 0
  for (const line of lines) {
    if (!line.trim() || line.split('|', 8)[7]?.trim() === 'Y') continue
    const item = nasdaqListing(line, statusDate, reviewedTrust)
    if (!item || map.has(item.id)) {
      if (item) delete map.get(item.id)!.nasdaqStatus
      skipped++
      continue
    }
    map.set(item.id, item)
  }
  if (!map.size) throw new ProviderError('offline')
  const notes = [
    'Nasdaq Trader 挂牌目录，限本地个人非商用，不含场外市场和测试品种。',
    '证券品种及基金主题由交易所标志和名称归类，未核实行业显示未分类。',
  ]
  if (skipped) notes.push(skipped + ' 行为空、无效或重复，已跳过。')
  return {
    market: 'US',
    items: [...map.values()],
    source: 'Nasdaq Trader',
    asOf: new Date(timestamp).toISOString(),
    notes,
    partial: skipped > 0,
  }
}

export async function usDirectory(o: WorldOptions) {
  const text = await worldText(
    o,
    new URL('https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt'),
    { pace: 1050, maxBytes: 5 * 1024 * 1024 },
  )
  return parseUSDirectory(text, o.now)
}
