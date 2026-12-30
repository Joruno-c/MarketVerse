import { topCompanies } from './topCompanies'
import { stockMarks, sheet } from './stockMarks'
import { themeIcon } from './themeIcon'
import { markVectors } from './marks-vectors'
import { matchesListing } from './markIdentity'
import type { Tower } from './layout'

// Store only public issuer art. A single local image is decoded before the first
// atlas is painted. Decoding failure falls back to a synchronous industry glyph.
let sprite: HTMLImageElement | ImageBitmap | undefined
let cells = 0
let pending: Promise<void> | undefined
function useSprite(source: HTMLImageElement | ImageBitmap) {
  const width = 'naturalWidth' in source ? source.naturalWidth : source.width
  const height = 'naturalHeight' in source ? source.naturalHeight : source.height
  if (width !== 36 * 48 || height <= 0 || height % 48 !== 0) return false
  sprite = source
  cells = (36 * height) / 48
  return true
}

// A WebView can suspend a bitmap decoder without rejecting its promise.
// A late result must never replace a sprite already used by cached plaques.
function earlySprite(value: Promise<ImageBitmap | undefined>) {
  return new Promise<boolean>((resolve) => {
    let expired = false
    const guard = setTimeout(() => {
      expired = true
      resolve(false)
    }, 1500)
    value.then(
      (image) => {
        clearTimeout(guard)
        if (!expired && image && useSprite(image)) return resolve(true)
        image?.close()
        resolve(false)
      },
      () => {
        clearTimeout(guard)
        resolve(false)
      },
    )
  })
}
export function prepareStockMarks(early?: Promise<ImageBitmap | undefined>) {
  return (pending ??= (async () => {
    if (typeof Image === 'undefined' || !sheet) return
    try {
      if (early && (await earlySprite(early))) return
      const image = new Image()
      image.src = sheet
      await image.decode()
      useSprite(image)
    } catch {
      // User agents with restricted image policies still support the vector path.
    }
  })())
}

const plans = new Map(
  topCompanies.map(([symbol, exchange, theme, n, , , , , kind]) => {
    const market =
      exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
    const code = market === 'US' ? 'USD' : market === 'HK' ? 'HKD' : 'CNY'
    const id = [exchange, kind, symbol.replaceAll('$', '_'), code].join(':')
    return [id, { symbol, market, kind, theme, n }] as const
  }),
)

export function stockBadge(symbol: string, kind?: string, id?: string, market?: string) {
  if (!id || !market || !(kind === 'stock' || kind === 'security')) return
  const plan = plans.get(id)
  if (plan) {
    if (
      plan.symbol !== symbol ||
      plan.market !== market ||
      (kind !== 'stock' && plan.kind !== kind)
    )
      return
  } else if (!['0823.HK', 'NEM'].includes(symbol) || !matchesListing(symbol, kind, id, market))
    return
  const slot = stockMarks[id]
  if (sprite && slot && slot[0] < cells) {
    const [i, source, domain] = slot
    return {
      image: sprite,
      x: (i % 36) * 48,
      y: Math.floor(i / 36) * 48,
      source: (source === 'V' || source === 'B' ? '品牌标识' : '网站图标') + ' · ' + domain,
    }
  }
  if (plan) return { icon: themeIcon(plan.theme, plan.n), source: plan.theme + '主题图形' }
}

export function markSource(q: Pick<Tower, 'id' | 'symbol' | 'market' | 'kind'>) {
  if (Object.hasOwn(markVectors, q.symbol) && matchesListing(q.symbol, q.kind, q.id, q.market))
    return '品牌图形 · 离线矢量'
  return stockBadge(q.symbol, q.kind, q.id, q.market)?.source ?? '文字楼牌'
}
