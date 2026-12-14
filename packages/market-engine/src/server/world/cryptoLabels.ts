import type { WorldItem } from '@marketverse/shared'
import { reservedCryptoIdentity } from './cryptoSectors'
import { referenceEntries, type ReferenceEntry } from './cryptoReferenceData'
import { platformDates, platformEntries, type PlatformEntry } from './cryptoPlatformData'
import { topicEntries } from './cryptoTopicData'
import { readTopics } from './cryptoTopics'
import { projectReviews, reviewDay, type ProjectReview } from './cryptoProjectReview'

// Normalization can only *veto* a match. All four original fields must be identical.
const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
const byId = new Map(referenceEntries.map((row) => [row[0], row]))
const platformsById = new Map(platformEntries.map((row) => [row[0], row]))
const reviewsById = new Map(projectReviews.map((row) => [row[0], row]))
const identities = [...referenceEntries, ...platformEntries, ...topicEntries, ...projectReviews]
const names = new Set(identities.map((row) => normalize(row[2])))
for (const review of projectReviews) names.add(normalize(review[3]))
const tickers = new Set(identities.map((row) => normalize(row[1])))

function matches(item: WorldItem, row: ReferenceEntry | PlatformEntry | ProjectReview) {
  return item.ref === row[0] && item.symbol === row[1] && item.name === row[2]
}
// A project can be categorized and still have a platform label. Suppress
// platforms when the provider indicates a native/converted identity.
function supportsPlatforms(tags: unknown[]) {
  return tags.every(
    (tag) =>
      typeof tag === 'string' &&
      /^[a-z0-9-]{1,60}$/.test(tag) &&
      !/(?:^|-)(?:layer-1|native|wrapped|testnet|bridged|iou|legacy)(?:-|$)/.test(tag),
  )
}

export class CryptoReferenceIndex {
  private readonly seen = new Set<string>()
  private readonly duplicates = new Set<string>()
  private readonly possible = new Map<
    string,
    {
      sector?: ReferenceEntry
      project?: ProjectReview
      platforms?: PlatformEntry
      topics?: ReturnType<typeof readTopics>
    }
  >()
  private record(key: string) {
    if (this.seen.has(key)) this.duplicates.add(key)
    else this.seen.add(key)
  }
  observe(item: WorldItem, slug: string, tags: unknown, timestamp?: string) {
    const name = normalize(item.name)
    const alias = normalize(slug)
    const symbol = normalize(item.symbol)
    if (names.has(name)) this.record('n' + name)
    if (name !== alias && names.has(alias)) this.record('n' + alias)
    if (tickers.has(symbol)) this.record('s' + symbol)
    if (!item.ref) return
    const row = byId.get(item.ref)
    const entry = platformsById.get(item.ref)
    this.record('r' + item.ref)
    if (!Array.isArray(tags)) return
    const topics = readTopics(item, slug, tags, timestamp)
    const review = reviewsById.get(item.ref)
    const project =
      review &&
      matches(item, review) &&
      review[3] === slug &&
      !tags.length &&
      !reservedCryptoIdentity(item.ref, slug) &&
      timestamp &&
      timestamp.slice(0, 10) >= reviewDay &&
      Number.isFinite(Date.parse(timestamp)) &&
      new Date(timestamp).toISOString() === timestamp
        ? review
        : undefined
    const sector =
      row &&
      matches(item, row) &&
      row[3] === slug &&
      !tags.length &&
      // SI classifications require the exact dated primary class. An older
      // snapshot or changed source entry cannot inherit today's mapping.
      (row[5] !== 'SI' ||
        topics?.groups.some(
          (g) =>
            g.source === 'SI' &&
            g.sourceId === row[6] &&
            g.labels.length === 1 &&
            g.labels[0] === row[7],
        )) &&
      !reservedCryptoIdentity(item.ref, slug)
        ? row
        : undefined
    const platforms =
      entry && matches(item, entry) && entry[3] === slug && supportsPlatforms(tags)
        ? entry
        : undefined
    if (sector || project || platforms || topics)
      this.possible.set(item.id, { sector, project, platforms, topics })
  }
  // Only called once the entire public directory has been scanned. Replace
  // objects rather than mutate snapshots already published during loading.
  apply(items: Map<string, WorldItem>) {
    let count = 0
    for (const [id, { sector: row, project, platforms, topics }] of this.possible) {
      const item = items.get(id)
      if (
        !item?.ref ||
        item.kind !== 'crypto' ||
        item.market !== 'CRYPTO' ||
        item.exchange !== 'COINLORE' ||
        item.currency !== 'USD' ||
        id !== 'COINLORE:crypto:C' + item.ref + ':USD' ||
        item.id !== id ||
        this.duplicates.has('r' + item.ref)
      )
        continue
      const unique =
        !this.duplicates.has('n' + normalize(item.name)) &&
        !this.duplicates.has('s' + normalize(item.symbol))
      let value = item
      if (
        topics &&
        !item.cryptoTopics &&
        item.ref === topics.ref &&
        item.name === topics.name &&
        item.symbol === topics.symbol
      ) {
        // Two distinct listings can share a ticker. Their own sector_ids
        // belong to each provider ID; all cross-source matches are vetoed.
        const cryptoTopics = unique
          ? topics.groups
          : topics.groups.filter((group) => group.source === 'CoinLore')
        if (cryptoTopics.length) value = { ...value, cryptoTopics }
      }
      if (
        unique &&
        row &&
        matches(item, row) &&
        item.sector === '其他加密资产' &&
        !item.industry &&
        !item.cryptoLabel
      ) {
        const [, , , , sector, source, sourceId, tag] = row
        value = {
          ...value,
          sector,
          industry: '资料标签 · ' + tag,
          cryptoLabel: { source, sourceId, tag },
        }
        count++
      }
      // A slug can differ from a display name. Both must be unique across
      // the full directory, even when an unrelated row has its own sector.
      if (
        unique &&
        project &&
        !row &&
        matches(item, project) &&
        !this.duplicates.has('n' + normalize(project[3])) &&
        item.sector === '其他加密资产' &&
        !item.industry &&
        !item.cryptoLabel
      ) {
        value = { ...value, sector: project[4], industry: '项目归类 · ' + project[5] }
      }
      if (unique && platforms && matches(item, platforms) && !item.cryptoPlatforms) {
        const [, , , , source, sourceId, labels] = platforms
        value = {
          ...value,
          cryptoPlatforms: { source, sourceId, date: platformDates[source], labels: [...labels] },
        }
      }
      if (value !== item) items.set(id, value)
    }
    return count
  }
}
