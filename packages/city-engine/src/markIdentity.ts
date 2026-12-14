// Local marks belong to specific listings. An identically spelt token is
// not interchangeable with a stock or another project on a different chain.
// Numeric references checked against the CoinLore v2 screener. New symbols
// default to monograms until their project reference is known.
// prettier-ignore
const coinRef: Record<string,number> = {
  BTC:90, ETH:80, USDT:518, USDC:33285, BNB:2710, XRP:58, SOL:48543, TRX:2713,
  DOGE:2, DAI:32417, LINK:2751, ADA:257, XLM:89, BCH:2321, LTC:1, UNI:47305,
  AVAX:44883, SUI:93845, SHIB:45088, PEPE:93841, TAO:121619, PYUSD:111357,
  AAVE:46018, DOT:45219, RENDER:135601, ARB:93847, ATOM:33830, FIL:32607,
  PYTH:111347, FET:33718, CRV:48581, ZRO:148123, STRK:136109, GRT:48561,
  BONK:82537, AR:42441, OP:70497, COMP:47304, AKT:46194, MANA:258, AXS:46575,
  SAND:45161, GALA:45577, W:126765, BAND:42222,
}
export function matchesCoin(symbol: string, id?: string) {
  if (!id?.includes(':')) return true
  if (id.startsWith('COINLORE:'))
    return Object.hasOwn(coinRef, symbol) && id === 'COINLORE:crypto:C' + coinRef[symbol] + ':USD'
  return id === 'DEMO:crypto:' + symbol + ':USD'
}

const funds = new Set(
  'VOO SPY QQQ VTI 2800.HK 2828.HK 3033.HK 3067.HK 510300.SH 510050.SH 510500.SH 159915.SZ'.split(
    ' ',
  ),
)
const nasdaq = new Set(
  'NVDA AAPL MSFT AVGO GOOGL META NFLX AMZN TSLA WMT COST EQIX AEP LIN QQQ'.split(' '),
)
export function matchesListing(symbol: string, kind?: string, id?: string, market?: string) {
  const stock = kind ?? (funds.has(symbol) ? 'etf' : 'stock')
  if (stock !== (funds.has(symbol) ? 'etf' : 'stock')) return false
  const hk = symbol.endsWith('.HK'),
    sh = symbol.endsWith('.SH'),
    sz = symbol.endsWith('.SZ')
  const expectedMarket = hk ? 'HK' : sh || sz ? 'CN' : 'US'
  if (market && market !== expectedMarket) return false
  if (!id?.includes(':')) return true
  const venue = hk
    ? 'HKEX'
    : sh
      ? 'SSE'
      : sz
        ? 'SZSE'
        : nasdaq.has(symbol)
          ? 'NASDAQ'
          : stock === 'etf'
            ? 'ARCA'
            : 'NYSE'
  const currency = hk ? 'HKD' : sh || sz ? 'CNY' : 'USD'
  return id === [venue, stock, symbol, currency].join(':')
}
