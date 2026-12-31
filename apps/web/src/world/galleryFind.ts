// Both text fields are normalised once by the market catalogue. Do not
// walk the model data again as the user edits their query.
type Identified = { symbol: string; rank: number; key: string; detail: string }

// Return indices into the gallery's input, not company ranks. Rankings can
// have gaps after filtering and sampled streets deliberately skip positions.
export function galleryMatches(
  items: readonly Identified[],
  symbols: readonly string[],
  query: string,
) {
  const input = query.normalize('NFKC').trim().toLowerCase()
  const all = items.map((_, i) => i)
  if (!input) return all
  if (input.startsWith('#')) {
    const match = /^#\s*(\d+)$/.exec(input)
    return match ? all.filter((i) => items[i].rank === Number(match[1])) : []
  }
  // A ticker that is absent from the filtered street must not fall through
  // into another company's description, especially with one-letter US codes.
  const exact = symbols.find((s) => s.toLowerCase() === input)
  if (exact) return all.filter((i) => items[i].symbol === exact)
  // Shares the spelling accepted by the market map, but never jump to a
  // symbol outside this edition, market or filter. No cross-listing lookup.
  const hk = /^(?:hk[.:]?)?(\d{1,5})(?:\.hk)?$/.exec(input)
  if (hk) {
    const present = symbols.filter(
      (symbol) => symbol.endsWith('.HK') && Number(symbol.slice(0, -3)) === Number(hk[1]),
    )
    if (present.length || input.includes('hk'))
      return all.filter((i) => present.includes(items[i].symbol))
  }
  const cn = /^(sh|sz|bj)[.:]?(\d{6})$/.exec(input)
  if (cn) return all.filter((i) => items[i].symbol === cn[2] + '.' + cn[1].toUpperCase())
  const numeric = /^(\d{4,6})(?:\.(hk|sh|sz|bj))?$/.exec(input)
  if (numeric) {
    if (numeric[2]) return []
    // Keep partial A-share matches while the user is typing.
    return all.filter(
      (i) => /^\d{6}\.(SH|SZ|BJ)$/.test(items[i].symbol) && items[i].symbol.startsWith(numeric[1]),
    )
  }
  const parts = input.split(/[\s·]+/u).filter(Boolean)
  if (!parts.length) return []
  return all.filter((i) => {
    const words = items[i].detail
    return parts.every((t) => items[i].key.includes(t) || words.includes(t))
  })
}
