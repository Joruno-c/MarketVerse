import { supportedAnalysis, type DottieAnswer, type DottieRequest } from './dottie'

// Each option addresses one question using a complete observation from the
// current snapshot. The model chooses relevance, never a sign, a date, an
// indicator relationship, a quotation, or an arbitrary source number.
const topics = {
  pair: [
    '相邻日 K 的收盘与成交量',
    '收盘价和成交量各自与前一个样本比较。成交量本身不能说明资金流向。',
  ],
  period: ['相邻周期的收盘变化', '对照相邻两期的收盘价。图表上标注的是各期最后一个样本日。'],
  cursor: ['光标和图表末点', '移动十字线可以核对历史样本。末点涨跌幅的比较基准是上期收盘。'],
  selected: ['光标处的读数', '请核对光标日期与所选周期，按该位置的样本读数。'],
  selectedIndicators: ['光标处的指标', '请核对光标处的指标。空缺的数值不能用末点指标补齐。'],
  selectedPosition: ['光标处的相对位置', '请按光标处的同一组指标比较，避免套用图表末点的读数。'],
  position: [
    '末点的指标位置',
    '相对位置只说明当前的排列。判断是否交叉还要比较前一期的同一组指标。',
  ],
  last: ['图表末点读数', '请核对末点日期。当前报价和最后一个图表样本可能来自不同时刻。'],
  grouping: ['周期怎样合并', '打开日 K 查看周期内部的波动。周线和月线不会保留每天的变化过程。'],
  gap: ['报价与图表的差异', '核对报价时间与日线日期，再分别查看两项涨跌幅的比较基准。'],
  limited: ['样本范围', '请在专业 K 线核对周期、来源和可用样本，缺失值不能按零处理。'],
  range: ['近期样本', '区间首尾的变化不能说明中间每一期都朝同一个方向变化。'],
  quote: ['当前报价', '请核对报价来源、时点和币种。报价涨跌幅与图表区间回报的基准可能不同。'],
  weight: ['当前标的与总资产', '总资产包含现金。单项权重和持仓集中度的分母可能不同。'],
  concentration: ['持仓集中度', '持仓集中度按持仓市值计算，不包含现金，也不能当作收益率。'],
  sector: ['行业分布', '同一行业的多项持仓可能一起波动。请在组合报告中核对分类和占比。'],
  cash: ['组合现金', '现金占比以总资产为分母，请与持仓市值的统计口径区分。'],
  holding: ['组合估值范围', '请在「我的帝国」核对估值时点、缺价项目和汇率。'],
} as const
type Topic = keyof typeof topics
type Choice = { topic: Topic; ref: number; label: string; text: string }
export type ChartSelection = { focus: number; related: number }

function headline(item: Choice) {
  const sentences = item.text.split('。').filter(Boolean)
  switch (item.topic) {
    case 'pair':
    case 'weight':
      return sentences[0]
    case 'period':
      return sentences[1]
    case 'position':
    case 'selectedPosition':
      return item.text.split('比较，')[1]?.split(/[，。]/)[0]
    case 'cursor':
      return sentences.at(-1)
  }
}

export function chartReading(input: DottieRequest) {
  const facts = [...input.market, ...(input.portfolio ?? [])]
  const period = input.market.find((line) => /^(日|周|月) K · /.test(line))
  if (!period) return
  const frame = period.split(' · ')[0]
  const q = input.question.replace(/\s/g, '')
  const choices: Choice[] = []
  const add = (topic: Topic, pattern: RegExp, portfolio = false) => {
    const lines = portfolio ? (input.portfolio ?? []) : input.market
    const i = lines.findIndex((line) => pattern.test(line))
    if (i < 0 || lines[i].length > 300) return
    const ref = i + 1 + (portfolio ? input.market.length : 0)
    if (choices.some((item) => item.ref === ref)) return
    choices.push({ topic, ref, label: topics[topic][0], text: lines[i] })
  }

  add('gap', /两者不同，请分别核对/)
  add('limited', /仅有收盘线|没有盘中样本|日线数据有缺口|^[日周月] K · (?!\d+ )/)
  add('pair', /^末根日 K 较前一根/)
  add('period', /^相邻收盘比较/)
  add('cursor', /^光标与图表末点|^定位点不在/)
  add('selected', /^最近光标定位/)
  add('selectedPosition', /^定位点按显示精度比较/)
  add('selectedIndicators', /^定位点指标/)
  add('position', /^图表末点按显示精度比较/)
  add('last', /^图表末点(较上期收盘|收盘价| · )/)
  add('grouping', /^每根蜡烛合并|^每期只取最后/)
  add('range', /^最近 \d+ (根|个收盘点)按时间先后排列，/)
  add('quote', / · 报价 /)
  add('weight', /^当前标的占总资产|^组合未持有|^持仓与当前行情/, true)
  add('concentration', /^按持仓市值计算/, true)
  add('sector', /^行业或资产类别中|^所属类别|^部分持仓的行业未知/, true)
  add('cash', /^现金占总资产/, true)
  add('holding', /组合暂不可估值|暂不计算占比与集中度/, true)
  if (!choices.length) add('limited', /^(日|周|月) K · /)

  const priorities: Choice[] = []
  const prefer = (...keys: Topic[]) => {
    for (const key of keys) {
      const option = choices.find((c) => c.topic === key)
      if (option && !priorities.includes(option)) priorities.push(option)
    }
  }
  const portfolio = /持仓|组合|集中度|权重|仓位|总资产|现金|占比/.test(q)
  const cursor = /光标|十字线|定位|选中/.test(q)
  const indicator = /均线|指标|MA|BOLL|RSI|交叉|金叉|死叉|上穿|下穿|支撑|阻力/i.test(q)
  const comparing = /前一|上一|上期|环比|涨|跌|变化|量价|成交量|相邻/.test(q)
  const grouping = /合并|聚合|周期|局限|完整|统计|首尾|最后一天|最后一个交易日/.test(q)
  if (portfolio) {
    prefer('holding')
    if (/现金/.test(q)) prefer('cash')
    if (/行业/.test(q)) prefer('sector')
    prefer('weight', 'concentration')
  }
  if (!portfolio || cursor || indicator || comparing || grouping) {
    if (/报价|快照|昨收|实时/.test(q)) prefer('gap', 'quote')
    if (cursor) prefer('cursor')
    if (cursor && indicator) {
      if (/RSI|BOLL/i.test(q)) prefer('selectedIndicators')
      else prefer('selectedPosition')
    }
    if (indicator) {
      if (/RSI|BOLL/i.test(q)) prefer('last')
      prefer('position')
    }
    if (comparing) prefer('period', 'pair')
    if (frame !== '日 K' && cursor && /末点|最后/.test(q)) prefer('period')
    if (grouping) prefer('grouping')
    if (cursor && !indicator && !comparing && !grouping) prefer('selected')
    if (!priorities.length || /缺|不足|成交量|开盘|最高|最低/.test(q)) prefer('limited')
    if (/最近|区间/.test(q) && !/前一根|上一根/.test(q)) prefer('range')
    if (comparing && !priorities.length) prefer('last')
    if (frame !== '日 K' && /成交量/.test(q)) prefer('grouping')
  }

  const source = input.market[0].includes('模拟')
    ? '模拟行情'
    : (input.market[0].split(' · ')[1] ?? '行情快照')
  const title = source + ' · ' + frame
  const portfolioOnly =
    portfolio && input.portfolio && !cursor && !indicator && !comparing && !grouping
  const remaining = choices.filter(
    (c) => !priorities.includes(c) && (!portfolioOnly || c.ref > input.market.length),
  )
  const options = [...priorities, ...remaining]
  if (!options.length) {
    const text = input.portfolio?.[0]
    if (text && text.length <= 300)
      options.push({
        topic: 'holding',
        ref: input.market.length + 1,
        text,
        label: topics.holding[0],
      })
    else options.push(...choices)
  }
  // Only complete current observations may reach the user. The same plan is
  // rebuilt against the frozen browser snapshot when the response arrives.
  function render(pick: ChartSelection): DottieAnswer | undefined {
    if (
      !pick ||
      ![pick.focus, pick.related].every((x) => Number.isInteger(x) && x >= 1 && x <= options.length)
    )
      return
    const focus = options[pick.focus - 1]
    const related = options[pick.related - 1]
    const required = priorities.slice(0, 3)
    const first = required.length && !required.includes(focus) ? required[0] : focus
    const rows = [...new Set([first, ...required, focus, related])].slice(0, 3)
    let info: string = topics[first.topic][1]
    if (portfolio && !input.portfolio) info = '请先勾选「结合组合」，本次未提供持仓资料。'
    else if (cursor && !choices.some((c) => c.topic === 'cursor' || c.topic === 'selected'))
      info = '这次没有光标位置，请在专业 K 线上选中样本再提问。'
    else if (
      indicator &&
      !choices.some((c) => c.topic === 'position' || c.topic === 'selectedIndicators')
    )
      info = '当前样本不足以比较指标位置。请先核对已加载的周期与样本。'
    else if (
      cursor &&
      comparing &&
      rows.some((c) => c.topic === 'cursor') &&
      rows.some((c) => c.topic === 'period')
    )
      info = '末点与光标比较的是两个选定位置，涨跌幅比较的是相邻两期。两个方向可以不同。'
    const answer = {
      overview: title + ' · ' + (headline(first) || first.label),
      points: rows.map(({ text, ref }) => ({ text, refs: [ref] })),
      guide: info,
    }
    if (supportedAnalysis(answer, facts)) return answer
  }
  return { options, render, title }
}
