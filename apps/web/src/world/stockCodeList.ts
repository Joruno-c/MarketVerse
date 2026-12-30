import { stockQueryCode } from '@marketverse/market-engine'
import type { WorldItem } from '@marketverse/shared'
import type { Listing } from '../guideQuote'
import { groupEligible } from './stockGroup'

type Entry = { code: string; item: WorldItem }
type LocalPreview = { items: WorldItem[]; error?: never } | { error: string; items?: never }
export const maxCodeText = 180

// Never accept a directory substitution just because a ticker was reused
// on a different exchange or counter after the guide was opened.
export function checkGuideGroup(
  draft: readonly Pick<
    WorldItem | Listing,
    'id' | 'market' | 'exchange' | 'currency' | 'kind' | 'symbol'
  >[],
  preview: LocalPreview | undefined,
): LocalPreview {
  if (preview?.error) return preview
  if (
    !preview?.items ||
    draft.length !== preview.items.length ||
    preview.items.some((row, i) => {
      const item = draft[i]
      return (
        row.id !== item.id ||
        row.market !== item.market ||
        row.symbol !== item.symbol ||
        row.kind !== item.kind ||
        row.exchange !== item.exchange ||
        row.currency !== item.currency
      )
    })
  )
    return { error: '挂牌与 Dottie 的清单不符。请清空输入，按当前市场逐只核对。' }
  return preview
}

// Aliases are generated only from queryable listings in this market's
// immutable directory. Never infer an exchange, class or second counter.
export function localGroupPreview(directory: readonly WorldItem[]) {
  let aliases: Map<string, Entry | null> | undefined
  function index() {
    const map = new Map<string, Entry | null>()
    function add(alias: string, entry: Entry) {
      if (!map.has(alias)) map.set(alias, entry)
      else if (map.get(alias)?.item.id !== entry.item.id) map.set(alias, null)
    }
    for (const item of directory) {
      if (!groupEligible(item)) continue
      const code = stockQueryCode(item)
      if (!code) continue
      const entry = { code, item }
      if (item.market === 'HK') {
        const digits = code.slice(2).replace(/^0+/, '')
        for (let n = digits.length; n <= 5; n++) {
          const local = digits.padStart(n, '0')
          add(local, entry)
          add(local + '.HK', entry)
          add('HK' + local, entry)
        }
      } else if (item.market === 'CN') {
        add(item.symbol, entry)
        add(code.toUpperCase(), entry)
        add(item.symbol.slice(0, 6), entry)
      } else {
        add(code.slice(2), entry)
        add(code.slice(2).replace('.', '-'), entry)
      }
    }
    return map
  }
  return (text: string, selected: readonly WorldItem[]): LocalPreview | undefined => {
    if (text.length > maxCodeText) return { error: '内容太长，请只粘贴 2 至 5 个代码。' }
    const trimmed = text.trim()
    if (!/[\s,，、;；]/u.test(trimmed)) return
    const tokens = trimmed.split(/[\s,，、;；]+/u).filter(Boolean)
    if (tokens.length < 2) return { error: '请再输入一个代码，或去掉分隔符逐只搜索。' }
    if (tokens.length + selected.length > 5)
      return {
        error: '最多选 5 只，已选 ' + selected.length + ' 只，本次输入 ' + tokens.length + ' 个。',
      }
    aliases ??= index()
    const seen = new Set(
      selected.map((item) => (groupEligible(item) ? stockQueryCode(item) : undefined)),
    )
    const items: WorldItem[] = []
    for (const [i, token] of tokens.entries()) {
      const slot = '第 ' + (i + 1) + ' 个代码'
      const normalized = token.replace(/[！-～]/gu, (c) =>
        String.fromCharCode(c.charCodeAt(0) - 0xfee0),
      )
      const entry = /^[a-zA-Z0-9.-]+$/.test(normalized)
        ? aliases.get(normalized.toUpperCase())
        : undefined
      if (entry === null) return { error: slot + '对应多条挂牌记录，请逐只核对交易所。' }
      if (!entry) return { error: slot + '在当前市场无法查价，请核对代码和市场。' }
      if (seen.has(entry.code))
        return { error: slot + '（' + entry.item.symbol + '）重复，请先移除。' }
      seen.add(entry.code)
      items.push(entry.item)
    }
    return { items }
  }
}
