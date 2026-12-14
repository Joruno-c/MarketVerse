// Only this bounded vocabulary can cross the community boundary. Neither raw
// holdings nor a city/owner identifier, label, seed, coordinate or money value
// is part of the format. Never spread an untrusted object into a public post.
export type CityPost = {
  version: 1
  title: number
  theme: number
  day: boolean
  levels: number[]
}
export type PublicCity = { id: string; date: string; post: CityPost }

export const displayCounts = [4, 9, 16, 25, 36, 49, 64, 100] as const
export const postId = /^[0-9a-f]{32}$/
export const removalKey = /^[0-9a-f]{64}$/
function exact(value: unknown, keys: string[]): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k))
  )
}
function bounded(x: unknown, max: number): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max
}
export function parseCityPost(raw: unknown): CityPost | undefined {
  if (!exact(raw, ['version', 'title', 'theme', 'day', 'levels'])) return
  const { version, title, theme, day, levels } = raw
  if (
    version !== 1 ||
    !bounded(title, 15) ||
    !bounded(theme, 3) ||
    typeof day !== 'boolean' ||
    !Array.isArray(levels) ||
    !displayCounts.some((n) => n === levels.length) ||
    Object.keys(levels).length !== levels.length
  )
    return
  const safe: number[] = []
  let last = 1
  for (const n of levels) {
    if (!bounded(n, 5) || n < last) return
    safe.push(n)
    last = n
  }
  return { version, title, theme, day, levels: safe }
}
export function parsePublicCity(raw: unknown): PublicCity | undefined {
  if (!exact(raw, ['id', 'date', 'post'])) return
  const { id, date } = raw
  if (
    typeof id !== 'string' ||
    !postId.test(id) ||
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  )
    return
  if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
    return
  const post = parseCityPost(raw.post)
  if (post) return { id, date, post }
}
