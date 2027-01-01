// A second official path for the two public Hong Kong reference files.
// Match the whole URL. No tickers, search text or credentials belong here.
export const hkFileUrls = {
  stock: {
    primary:
      'https://raw.githubusercontent.com/JerBouma/FinanceDatabase/main/database/equities/HKG.csv',
    alternate:
      'https://api.github.com/repos/JerBouma/FinanceDatabase/contents/database/equities/HKG.csv?ref=main',
  },
  etf: {
    primary:
      'https://raw.githubusercontent.com/JerBouma/FinanceDatabase/main/database/etfs/HKG.csv',
    alternate:
      'https://api.github.com/repos/JerBouma/FinanceDatabase/contents/database/etfs/HKG.csv?ref=main',
  },
} as const

// The complete file transfer can exceed the usual 25 s on slow links.
// Both the gateway and the downloader enforce this same narrow exception.
export function worldRequestLimit(url: string | URL | Request) {
  const exact = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url
  return exact === hkFileUrls.stock.alternate || exact === hkFileUrls.etf.alternate
    ? 100_000
    : 25_000
}
