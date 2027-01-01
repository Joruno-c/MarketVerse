import { companyDesign, seedOf, studyDimensions, type Tower } from '@marketverse/city-engine'
import { referenceCode } from '@marketverse/market-engine'
import type { Market, Quote } from '@marketverse/shared'
import { rankDirectory, rankDate, rankLanding } from './world/landmarkRank'
import { buildingKey, buildingQuestion } from './buildingQuestion'

type Venue = Exclude<Market, 'CRYPTO'>
type Choice = { market: Venue; id: string; label: string }
export type LandmarkGuide = {
  text: string
  choices: Choice[]
  // The still and the closeup share the same immutable ranking identity.
  // A read-only share class uses stock geometry but keeps its original ID.
  preview?: { tower: Tower; detail: string; title: string; listing: Key }
}
const names = { US: '美股', HK: '港股', CN: 'A 股' }
const venues = {
  US: /美股|美国市场|纳斯达克|纽交所/,
  HK: /港股|香港市场|港交所/,
  CN: /(?:^|[^A-Z0-9])A股|沪市|深市|沪深|上交所|深交所|北交所/,
}
const aliases: ReadonlyArray<readonly [string, ...string[]]> = [
  ['腾讯', '0700.HK'],
  ['茅台', '600519.SH'],
  ['辉达', 'NVDA'],
  ['特斯拉', 'TSLA'],
  ['京东', 'JD', '9618.HK'],
  ['小米', '1810.HK'],
  ['百度', '9888.HK'],
  ['阿里', 'BABA', '9988.HK'],
  ['汇丰', 'HSBC', '0005.HK'],
  ['工行', '601398.SH', '1398.HK'],
  ['建行', '601939.SH', '0939.HK'],
  ['中车', '601766.SH', '1766.HK'],
  ['比亚迪', '002594.SZ', '1211.HK'],
  ['中石油', '601857.SH', '0857.HK'],
  ['中石化', '600028.SH', '0386.HK'],
  ['APPLE', 'AAPL'],
  ['NVIDIA', 'NVDA'],
  ['TSMC', 'TSM'],
  ['AMAZON', 'AMZN'],
  ['TESLA', 'TSLA'],
  ['MICROSOFT', 'MSFT'],
  ['GOOGLE', 'GOOG', 'GOOGL'],
  ['ALPHABET', 'GOOG', 'GOOGL'],
  ['TENCENT', '0700.HK'],
  ['BYD', '002594.SZ', '1211.HK'],
  ['XIAOMI', '1810.HK'],
  ['ALIBABA', 'BABA', '9988.HK'],
  ['BAIDU', '9888.HK'],
]
const fold = (s: string) => s.normalize('NFKC').toUpperCase()
type Row = ReturnType<typeof rankDirectory>[number]
type Current = Pick<Row, 'id' | 'symbol' | 'market' | 'currency' | 'exchange' | 'kind'> | Quote
const index = new Map<string, string[]>()
function addName(term: string, symbol: string) {
  const list = index.get(term)
  if (list) {
    if (!list.includes(symbol)) list.push(symbol)
  } else index.set(term, [symbol])
}
const allCodes = new Set<string>()
function namesIn(compact: string, parts: Set<string>, extras: readonly Quote[]) {
  if (!index.size) {
    for (const row of rankDirectory()) {
      allCodes.add(row.symbol)
      const name = fold(row.name)
        .replace(/\s/g, '')
        .replace(/-(?:SW|W|S|B|A|C)$/, '')
      if (name.length >= 2) addName(name, row.symbol)
    }
    for (const [name, ...ids] of aliases) for (const id of ids) addName(name, id)
  }
  // Match the longest name at each position before applying venue filters.
  // A subsidiary (京东物流) cannot silently become its parent (京东).
  const matches = new Map<number, string>()
  const symbols = new Set<string>()
  for (const [term, ids] of index) {
    if (!/[\u3400-\u9fff]/.test(term)) {
      if (parts.has(term) && !allCodes.has(term)) for (const id of ids) symbols.add(id)
      continue
    }
    for (let i = compact.indexOf(term); i >= 0; i = compact.indexOf(term, i + 1)) {
      if ((matches.get(i)?.length ?? 0) < term.length) matches.set(i, term)
    }
  }
  const local = new Map<string, string[]>()
  for (const q of extras) {
    const term = fold(q.name).replace(/\s/g, '')
    if (term.length < 2 || !/[\u3400-\u9fff]/.test(term) || !compact.includes(term)) continue
    for (let i = compact.indexOf(term); i >= 0; i = compact.indexOf(term, i + 1)) {
      if ((matches.get(i)?.length ?? 0) < term.length) matches.set(i, term)
    }
    local.set(term, [...(local.get(term) ?? []), q.symbol])
  }
  for (let i = 0; i < compact.length;) {
    const term = matches.get(i)
    if (term) {
      for (const id of index.get(term) ?? []) symbols.add(id)
      for (const id of local.get(term) ?? []) symbols.add(id)
    }
    i += term?.length ?? 1
  }
  return symbols
}
type Key = Pick<Row | Quote, 'market' | 'id' | 'exchange' | 'currency' | 'kind' | 'symbol' | 'name'>
function resolve<T extends Key>(
  text: string,
  directory: readonly T[],
  extras: readonly Quote[] = [],
) {
  const compact = text.replace(/\s/g, '')
  const selected = Object.keys(venues).filter((k) => venues[k as Venue].test(compact))
  if (/加密(?:资产|货币|市场)?|币圈|数字货币/.test(compact)) selected.push('CRYPTO')
  const parts = new Set(
    text.replace(/(^|[^A-Z0-9])A\s*股/g, '$1 ').match(/[A-Z0-9]+(?:[.-][A-Z0-9]+)*/g) ?? [],
  )
  for (const part of [...parts]) {
    const short = /^(\d{1,3})\.HK$/.exec(part)
    if (short) parts.add(short[1].padStart(4, '0') + '.HK')
  }
  // Shortened codes need an HK symbol suffix or a directly attached venue.
  // “港股市值 500” is the directory, not a request for counter 0500.
  for (const match of compact.matchAll(/(?:港股|港交所)(\d{1,3})(?![A-Z0-9.])/g))
    parts.add(match[1].padStart(4, '0') + '.HK')
  const allowed = (row: T) => !selected.length || selected.includes(row.market)
  const rows = directory.filter(allowed)
  // Never infer a venue from the tab being viewed. The user must be able to
  // distinguish two listings of the same issuer, even without a live quote.
  const exact = rows.filter((row) => {
    if (parts.has(row.symbol)) return true
    const code = row.symbol.split('.')[0]
    return (
      row.market !== 'US' &&
      (parts.has(code) ||
        (row.market === 'HK' && (parts.has('0' + code) || parts.has('0' + row.symbol))))
    )
  })
  const mentioned = namesIn(compact, parts, extras)
  const named = rows.filter((row) => mentioned.has(row.symbol))
  const hits = [...new Set([...exact, ...named])]
  return { hits, rows, selected, parts, mentioned, compact }
}
// The ranking is an identity index only. Never use its price, cap or
// exchange membership as confirmation of a current quote.
export function namedListings(input: string, active: readonly Quote[]) {
  const text = fold(input)
  const directory = rankDirectory()
  const known = new Set(directory.map((x) => x.id))
  const extra = active.filter((q) => !known.has(q.id))
  const { hits, parts, selected, mentioned } = resolve<Key>(text, [...directory, ...extra], active)
  return { hits, parts, selected, named: mentioned.size > 0 }
}
// Build once for the immutable ranking. Recheck the live rows on every
// lookup instead of caching any names, quotes or user input from the feed.
const tags = new Map<string, number[]>()
const rankedCodes = new Map<string, number>()
function matchingRanks(term: string, symbols: ReadonlySet<string>, aliases: readonly string[]) {
  const rank = rankDirectory()
  if (!tags.size) {
    for (const [i, item] of rank.entries()) {
      const name = fold(item.name)
      const tokens = new Set([name, name.replace(/-(?:SW|W|S|B|A|C)$/, '')])
      if (item.market === 'CN') tokens.add(item.symbol.split('.')[0])
      if (item.market === 'US') tokens.add(item.symbol.replace('.', '-'))
      rankedCodes.set(item.symbol, i)
      for (const token of tokens) {
        const list = tags.get(token)
        if (list) list.push(i)
        else tags.set(token, [i])
      }
    }
  }
  const indexes = new Set(tags.get(term))
  for (const code of [...symbols, ...aliases]) {
    const i = rankedCodes.get(code)
    if (i !== undefined) indexes.add(i)
  }
  // Stable directory order matters for share classes and A/H results.
  return [...indexes].sort((a, b) => a - b).map((i) => rank[i])
}
// A group needs one exact identity for *each* token. A substring is
// useful for navigation, but it cannot authorize dropping an unknown name.
export function groupMatches(token: string, venue: Venue | undefined, active: readonly Quote[]) {
  const term = fold(token)
  const codes = aliases.find(([alias]) => alias === term)?.slice(1) ?? []
  const symbols = new Set([term])
  const hk = /^(?:HK[.:]?)?(\d{1,5})(?:\.HK)?$/.exec(term)
  if (hk && (term.includes('HK') || venue === 'HK' || term.length >= 4))
    symbols.add(hk[1].replace(/^0(?=\d{4}$)/, '').padStart(4, '0') + '.HK')
  const cn = /^(SH|SZ|BJ)(\d{6})$/.exec(term)
  if (cn) symbols.add(cn[2] + '.' + cn[1])
  const choices = new Map<string, Key>()
  for (const list of [matchingRanks(term, symbols, codes), active])
    for (const item of list) {
      if (venue && item.market !== venue) continue
      const { market, id, exchange, currency, kind, symbol, name } = item
      if (
        symbols.has(symbol) ||
        (market === 'US' && symbol.replace('.', '-') === term) ||
        (market === 'CN' && symbol.split('.')[0] === term) ||
        codes.includes(symbol) ||
        fold(name) === term ||
        fold(name).replace(/-(?:SW|W|S|B|A|C)$/, '') === term
      )
        choices.set(id, { market, id, exchange, currency, kind, symbol, name })
    }
  return [...choices.values()]
}

// Build the reverse index only when someone asks for a model by name.
// A building can represent several listings. No alias from this index may
// be used to resolve a quote, ledger position or AI analysis request.
const buildingNames = new Map<string, Row[]>()
function owners(text: string, term: string) {
  const compact = text.replace(/\s/g, '')
  if (/加密|币圈|数字货币/.test(compact)) return []
  const requested = (Object.keys(venues) as Venue[]).filter((m) => venues[m].test(compact))
  const exchanges = (
    [
      ['SSE', /沪市|上交所/],
      ['SZSE', /深市|深交所/],
      ['BSE', /北交所/],
      ['NYSE', /纽交所/],
      ['NASDAQ', /纳斯达克/],
      ['HKEX', /港交所/],
    ] as const
  ).filter(([, pattern]) => pattern.test(compact))
  if (requested.length > 1 || exchanges.length > 1) return
  if (!buildingNames.size) {
    for (const row of rankDirectory()) {
      if (!rankLanding(row.id, row.market)) continue
      const model = companyDesign({
        ...row,
        industry: row.theme,
        sector: row.theme,
        siteStudy: true,
      })
      if (!model?.site) continue
      const name = model.site.split('·').at(-1)!
      for (const key of new Set([model.title, model.site, name].map(buildingKey))) {
        if (!key) continue
        const matches = buildingNames.get(key)
        if (matches) matches.push(row)
        else buildingNames.set(key, [row])
      }
    }
  }
  const available = buildingNames.get(term) ?? []
  const found = new Set(available)
  // Only accept a distinctive ending such as 六角大楼. A city, generic
  // two-character suffix, partial stock code or wrong city cannot win.
  if (!found.size && term.length >= 4 && /[\u4e00-\u9fff]/u.test(term)) {
    for (const [key, rows] of buildingNames)
      if (key.endsWith(term)) for (const row of rows) found.add(row)
  }
  return [...found].filter(
    (row) =>
      (!requested.length || requested.includes(row.market)) &&
      (!exchanges.length || exchanges[0][0] === row.exchange) &&
      (!compact.includes('沪深') || row.exchange === 'SSE' || row.exchange === 'SZSE'),
  )
}

function candidates(text: string, current?: Current) {
  const { hits, rows, parts, mentioned, selected, compact } = resolve(text, rankDirectory())
  if (
    !hits.length &&
    current &&
    !parts.size &&
    !mentioned.size &&
    !selected.length &&
    /(?:这家公司|当前|这只|这座|这栋|选中|正在看)/.test(compact)
  ) {
    const row = rows.find(
      (x) =>
        x.id === current.id &&
        x.market === current.market &&
        x.symbol === current.symbol &&
        x.currency === current.currency &&
        x.exchange === current.exchange &&
        x.kind === current.kind,
    )
    if (row) hits.push(row)
  }
  return hits
}

// A local index for architecture questions only. No quote request, inferred
// investment advice, automatic context switch or persistence of input.
export function landmarkGuide(input: string, q?: Current): LandmarkGuide | undefined {
  const text = fold(input)
  if (
    !text.trim() ||
    /不要|别(?:带|打|开|看|帮|找|去|查|跳|切|给|选|显示|让|再)|不想|不用|不需要|除(?:去|了)|并非|不是|排除|不看|不去|不开|不切换/.test(
      text,
    )
  )
    return
  const term = buildingQuestion(input)
  const hits = term ? owners(text, term) : candidates(text, q)
  if (!hits)
    return {
      text: '你提到了多个市场或交易所。可以只写楼名查看所有对应的挂牌，或指定一个市场缩小范围。',
      choices: [],
    }
  if (!hits.length)
    return term
      ? {
          text: '没有在指定范围内找到这栋楼。试试图册里的完整楼名或地址，例如「干诺道中 50 号是哪家公司？」',
          choices: [],
        }
      : undefined
  return describe(hits, !!term)
}

// An index selection already identifies the exact share class. Never parse
// its display name again (several markets may share that name).
export function indexedLandmark(listing: Key) {
  const item = rankDirectory().find((candidate) => candidate.id === listing.id)
  if (
    !item ||
    item.market !== listing.market ||
    item.symbol !== listing.symbol ||
    item.kind !== listing.kind ||
    item.exchange !== listing.exchange ||
    item.currency !== listing.currency ||
    !rankLanding(item.id, item.market)
  )
    return
  return describe([item], false)
}

function describe(hits: readonly Row[], term: boolean): LandmarkGuide {
  const choices: Choice[] = []
  for (const item of hits) {
    const landing = rankLanding(item.id, item.market)
    if (!landing) continue
    choices.push({
      market: item.market,
      id: item.id,
      label: names[item.market] + ' · ' + item.symbol + ' · ' + item.name,
    })
  }
  if (!choices.length)
    return {
      text: '这次收盘快照中没有可直接定位的前 500 名街区。可以在行情表核查这只证券的报价。',
      choices: [],
    }
  if (hits.length > 1) {
    return hits.length > 5
      ? {
          text: '匹配到多栋建筑。请带上市场和股票代码，例如“港股 0700.HK 的总部原型”。',
          choices: [],
        }
      : {
          text: term
            ? '这个名称对应多个挂牌。请选择要看的那一栋，排名来自各自市场的收盘快照。'
            : '我找到了多个挂牌。请选择要看的那一栋，排名来自各自市场的收盘快照。',
          choices,
        }
  }
  const item = hits[0],
    pos = rankLanding(item.id, item.market)!
  const tower = { ...item, industry: item.theme, sector: item.theme }
  const basic = companyDesign(tower)
  const study = basic?.site ? basic : companyDesign({ ...tower, siteStudy: true })
  const title = study?.title ?? basic?.title
  const why = study?.site
    ? '「' +
      title +
      '」取材于' +
      study.site +
      '。' +
      (basic?.site ? '' : '进入图鉴后可切换到「业务意象」。')
    : '「' + (title ?? item.name) + '」用业务特点设计，未标注真实总部原型。'
  const place =
    names[item.market] +
    (pos.companies ? '公司' : '挂牌') +
    '排名第 ' +
    pos.rank +
    '，位于第 ' +
    (pos.page + 1) +
    ' 街区。'
  const preview: LandmarkGuide['preview'] = study?.site
    ? {
        listing: item,
        detail: study.inspiration,
        title: study.title,
        tower: {
          id: item.id,
          name: item.name,
          market: item.market,
          symbol: item.symbol,
          sector: item.theme,
          industry: item.theme,
          kind: 'stock',
          seed: seedOf(item.id),
          siteStudy: !basic?.site || undefined,
          rank: item.rank,
          x: 0,
          z: 0,
          ...studyDimensions,
          changeMissing: true,
          change: 0,
          activity: 0,
        },
      }
    : undefined
  return {
    preview,
    text:
      item.name +
      '（' +
      item.symbol +
      '）的' +
      why +
      place +
      '排名依据 ' +
      rankDate[item.market] +
      ' 收盘快照。' +
      (item.kind === 'security'
        ? referenceCode(item.id) === 'us' + item.symbol
          ? '在图鉴里点「查挂牌参考价」可核对美元价格和日期。只读挂牌不计入持仓。'
          : '仅供查看建筑。'
        : ''),
    choices,
  }
}
