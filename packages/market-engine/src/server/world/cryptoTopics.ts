import type { WorldItem } from '@marketverse/shared'
import { topicDates, topicEntries } from './cryptoTopicData'

const byRef = new Map(topicEntries.map((row) => [row[0], row]))
type Group = NonNullable<WorldItem['cryptoTopics']>[number]

/** The original page stamp has already passed the public feed's time checks.
 * A valid page can contain an unpriced asset. Tags never require a quote. */
export function readTopics(
  item: WorldItem,
  slug: string,
  tags: unknown[],
  timestamp: string | undefined,
) {
  const ref = item.ref
  if (!ref || !timestamp || !/^[1-9]\d{0,14}$/.test(ref)) return
  const entry = byRef.get(ref)
  if (!tags.length && !entry) return
  if (
    tags.length > 16 ||
    !tags.every(
      (tag): tag is string =>
        typeof tag === 'string' && tag.length <= 60 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tag),
    )
  )
    return
  const at = Date.parse(timestamp)
  if (!Number.isFinite(at) || new Date(at).toISOString() !== timestamp) return
  const day = timestamp.slice(0, 10)
  const groups: Group[] = []
  if (tags.length)
    groups.push({ source: 'CoinLore', sourceId: 'C' + ref, date: day, labels: [...new Set(tags)] })
  if (entry && entry[1] === item.symbol && entry[2] === item.name && entry[3] === slug) {
    for (const [source, sourceId, labels] of entry[4]) {
      const date = topicDates[source]
      // A snapshot must exist on the observation date. Never backdate the
      // reference to match a listing or merge tags from different sources.
      if (date > day) continue
      // Drop contradictory topology hints if a project migrates. Preserve
      // the listing's own tags and any unrelated features from the source.
      const safe = labels.filter((label) => {
        if (label === 'L1' || label === 'Layer 1' || label === 'Layer-1')
          return !tags.includes('layer-2')
        if (label === 'L2' || label === 'l2' || label === 'Layer-2')
          return !tags.includes('layer-1')
        return true
      })
      if (safe.length) groups.push({ source, sourceId, date, labels: safe })
    }
  }
  if (groups.length) return { ref, name: item.name, symbol: item.symbol, groups }
}
