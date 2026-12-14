// Locally generated plaques for listings without a verified mark. The code
// remains the source of identity. Two nearby listings may share a short name.
const palettes = [
  ['#164367', '#93e2ff'],
  ['#205149', '#aaf2d5'],
  ['#3c3469', '#dbc2ff'],
  ['#763d2b', '#ffd088'],
  ['#243a7d', '#a4ccff'],
  ['#57405c', '#ffc6dc'],
  ['#1e4c62', '#8aeef2'],
  ['#653751', '#ffbdbe'],
  ['#295447', '#d2ee9d'],
  ['#3a445d', '#ffe1a1'],
  ['#4c3c79', '#e9c7ff'],
  ['#694326', '#fbe3b6'],
] as const

/** A badge is a visual hint, never an identifier or a source of data. */
export function plaque(symbol: string, name: string, seed: number) {
  const asian = symbol.match(/^([0-9]{4,6})\.(?:HK|SH|SZ|BJ)$/)?.[1]
  const han = name.match(/[\u3400-\u9fff]/gu)
  const [background, accent] = palettes[seed % palettes.length]
  if (asian) {
    const words = name
      .toUpperCase()
      .match(/[A-Z]+/g)
      ?.filter(
        (word) =>
          !['THE', 'HOLDINGS', 'LIMITED', 'CO', 'GROUP', 'LTD', 'PLC', 'COMPANY'].includes(word),
      )
    const chars = han && han.length >= 4 && han[0] === '中' && han[1] === '国' ? han.slice(2) : han
    const label =
      chars?.slice(0, 2).join('') ||
      (words && words.length > 1 ? words[0][0] + words[1][0] : words?.[0]?.slice(0, 2))
    if (label) return { label, code: asian, background, accent }
    return { label: asian, background, accent }
  }
  const label =
    symbol.match(/^[$A-Z0-9][A-Z0-9.-]{0,4}$/)?.[0] ??
    han?.[0] ??
    symbol.match(/[A-Z0-9]{1,3}/)?.[0] ??
    Array.from(symbol)[0] ??
    '?'
  return { label, background, accent }
}
