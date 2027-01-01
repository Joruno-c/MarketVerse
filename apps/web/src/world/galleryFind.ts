// Both text fields are normalised once by the market catalogue. Do not
// walk the model data again as the user edits their query.
type Identified = { symbol: string; rank: number; key: string; detail: string }

// Resolve against the union of the two same-market top lists. A share
// code can belong to the other list, even when the issuer already appears.
// Partial names, sectors and place names never request a change of ranking.
export function gallerySymbol(symbols: readonly string[], query: string) {
  const input = query.normalize('NFKC').trim().toUpperCase()
  if (!input) return
  if (symbols.includes(input)) return input
  const share = /^([A-Z]{1,5})-([AB])$/.exec(input)
  if (share) return symbols.find((s) => s === share[1] + '.' + share[2])
  const hk = /^(?:HK[.:]?)?(\d{1,5})(?:\.HK)?$/.exec(input)
  if (hk) return symbols.find((s) => s.endsWith('.HK') && Number(s.slice(0, -3)) === Number(hk[1]))
  const cn = /^(SH|SZ|BJ)[.:]?(\d{6})$/.exec(input)
  if (cn) return symbols.find((s) => s === cn[2] + '.' + cn[1])
  if (/^\d{6}$/.test(input))
    return symbols.find((s) => s.startsWith(input + '.') && /\.(SH|SZ|BJ)$/.test(s))
}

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
  const exact = gallerySymbol(symbols, input)
  if (exact) return all.filter((i) => items[i].symbol === exact)
  if (/^(?:hk[.:]?\d{1,5}(?:\.hk)?|\d{1,5}\.hk|(?:sh|sz|bj)[.:]?\d{6})$/.test(input)) return []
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
