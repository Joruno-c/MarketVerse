// Hints from the full Chinese exchange display name. Do not infer a fund's
// assets from a sponsor, a city, a short code, a return or a quoted price.
const themes: [RegExp, string][] = [
  [/租赁住房|租赁房|保租房|保障房|租赁住宅/, '租赁住宅'],
  [/高速公路|高速/, '高速公路'],
  [/消费|购物中心|商业|奥莱/, '商业街区'],
  [/仓储|物流/, '仓储物流'],
  [/产业园|软件园|产园/, '产业园区'],
  [/清洁能源|新能源/, '清洁能源'],
  [/水利|水务|原水/, '水务水利'],
  [/供热|燃煤发电/, '能源供应'],
  [/数据中心/, '数据中心'],
]
export function reitTheme(name: string) {
  if (!name.endsWith('REIT')) return
  const hits = themes.filter(([hint]) => hint.test(name))
  return hits.length === 1 ? '名称主题 · ' + hits[0][1] : undefined
}
