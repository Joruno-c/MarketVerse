import { companyDesign } from '@marketverse/city-engine'
import type { Market, Quote } from '@marketverse/shared'
import { rankDirectory, rankDate, rankLanding } from './world/landmarkRank'

type Venue = Exclude<Market, 'CRYPTO'>
type Choice = { market: Venue; id: string; label: string }
export type LandmarkGuide = { text: string; choices: Choice[] }
const names = { US: '美股', HK: '港股', CN: 'A 股' }
const venues = {
  US: /美股|美国市场|纳斯达克|纽交所/,
  HK: /港股|香港市场|港交所/,
  CN: /(?:^|[^A-Z0-9])A股|沪市|深市|沪深|上交所|深交所|北交所/,
}
const aliases = new Map([
  ['腾讯', '0700.HK'],
  ['茅台', '600519.SH'],
  ['英伟达', 'NVDA'],
  ['辉达', 'NVDA'],
  ['特斯拉', 'TSLA'],
])
const fold = (s: string) => s.normalize('NFKC').toUpperCase()
type Row = ReturnType<typeof rankDirectory>[number]
function candidates(text: string, current?: Quote) {
  const compact = text.replace(/\s/g, '')
  const selected = Object.keys(venues).filter((k) => venues[k as Venue].test(compact))
  const parts = new Set(
    text.replace(/(^|[^A-Z0-9])A\s*股/g, '$1 ').match(/[A-Z0-9]+(?:[.-][A-Z0-9]+)*/g) ?? [],
  )
  const allowed = (row: Row) => !selected.length || selected.includes(row.market)
  const rows = rankDirectory().filter(allowed)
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
  const named = rows.filter((row) => {
    const match = fold(row.name)
      .replace(/\s/g, '')
      .replace(/-(?:SW|W|S|B|A|C)$/, '')
    return (
      match.length >= 2 &&
      (/[\u3400-\u9fff]/.test(match) ? compact.includes(match) : parts.has(match))
    )
  })
  const shortcuts = new Set(
    [...aliases].filter(([word]) => compact.includes(word)).map(([, id]) => id),
  )
  const aliasesFound = rows.filter((r) => shortcuts.has(r.symbol))
  const hits = [...new Set([...exact, ...named, ...aliasesFound])]
  if (
    !hits.length &&
    current &&
    !parts.size &&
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
export function landmarkGuide(input: string, q?: Quote): LandmarkGuide | undefined {
  const text = fold(input)
  if (!text.trim() || /不要|别带|不想|除(?:去|了)|并非|不是|排除|不看|不要看/.test(text)) return
  const hits = candidates(text, q)
  if (!hits.length) return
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
      : { text: '我找到了多个挂牌。请选择要看的那一栋，排名来自各自市场的收盘快照。', choices }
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
  return {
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
      (item.kind === 'security' ? '仅供查看建筑。' : ''),
    choices,
  }
}
