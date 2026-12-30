import { questionIntent, accountWords, plotWords } from './dottieIntent'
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
  invested: ['总仓位', '全部持仓的合计占比以总资产为分母，不能当成单项权重。'],
  stockShare: [
    '标的占持仓市值的比例',
    '这里的分母是持仓市值，不包含现金。请与含现金的总资产权重分开核对。',
  ],
  category: ['当前标的所属行业', '这是整个类别的占比。单项权重和类别占比应分开核对。'],
  count: ['持仓项数', '这里只统计当前组合的持仓项目。'],
  scope: ['组合摘要的范围', '组合权重不能表示投资损益。金额和收益请在「我的帝国」核对。'],
  empty: ['组合没有持仓', '没有可用于计算持仓集中度的市值。'],
  session: ['分时首尾变化', '从首个观测点算起，不代表从开盘或昨收算起的涨跌幅。'],
  step: ['最近两个观测点', '前一个观测点不一定在上一分钟。请核对两个时间戳。'],
  mean: ['分时样本算术均价', '样本按观测次数平均。成交量加权均价使用不同的权重。'],
  cursorMean: ['光标处的样本算术均价', '均价只取截至光标时的样本。'],
  barVolume: ['K 线成交量缺口', '先核对成交量单位和日期范围。价格变化不能用来补推成交量。'],
  volume: ['分时成交量', '只核对图中已有的成交量。缺失值不能当作零。'],
  vwap: ['成交量加权均价', '请分别核对加权方式和统计窗口。'],
  timeCursor: ['分时光标与末点', '光标是选定的观测点。首尾变化以首个观测点为基准。'],
  frame: ['图表范围', '请先核对当前周期与来源。'],
  cash: ['组合现金', '按包含现金的总资产核对这一比例。'],
  holding: ['组合估值范围', '请在「我的帝国」核对估值时点、缺价项目和汇率。'],
} as const
type Topic = keyof typeof topics
type Choice = { topic: Topic; ref: number; label: string; text: string }
export type ChartSelection = { focus: number; related: number }

function namedAverages(question: string) {
  const periods = new Set<string>()
  const references = question.matchAll(
    /MA(\d+)|(?<![0-9一二三四五六七八九十百])(\d+|五|十|二十)(?:日|天|周|月|期)均线/g,
  )
  for (const [, latin, spoken] of references) {
    const term = latin ?? spoken
    periods.add('MA' + (term === '五' ? '5' : term === '十' ? '10' : term === '二十' ? '20' : term))
  }
  return [...periods]
}

// Return an entire clause from this location's evidence. Never infer MA5
// versus MA20 by chaining two comparisons, or reverse a quoted inequality.
function positionHeadline(text: string, question: string) {
  const clauses = text.split('比较，')[1]?.split('。')[0].split('，')
  if (!clauses) return
  const moving = namedAverages(question)
  const macd = /MACD|DIF|DEA/.test(question)
  if (
    macd &&
    (!moving.length || question.search(/MACD|DIF|DEA/) < question.search(/MA\d|[日天周月期]均线/))
  )
    return clauses.find((part) => /DIF .+ DEA/.test(part))
  if (moving.length) {
    const wanted = moving.slice(0, 2)
    return clauses.find((part) => {
      const labels: string[] = part.match(/MA\d+/g) ?? []
      return (
        (wanted.length === 2 || part.startsWith('收盘价')) &&
        labels.length === wanted.length &&
        wanted.every((label) => labels.includes(label))
      )
    })
  }
  return clauses[0]
}

function headline(item: Choice, question: string) {
  const sentences = item.text.split('。').filter(Boolean)
  switch (item.topic) {
    case 'pair':
    case 'cash':
    case 'invested':
    case 'stockShare':
    case 'weight':
      return sentences[0]
    case 'mean':
    case 'cursorMean':
    case 'session':
    case 'step':
    case 'period':
      return sentences[1]
    case 'position':
    case 'selectedPosition':
      return positionHeadline(item.text, question)
    case 'timeCursor':
    case 'cursor':
      return sentences.at(-1)
  }
}

export function chartReading(input: DottieRequest) {
  const facts = [...input.market, ...(input.portfolio ?? [])]
  const period = input.market.find((line) => /^(?:[日周月] K|分时) · /.test(line))
  if (!period && !input.portfolio?.length) return
  const frame = period?.split(' · ')[0]
  const session = frame === '分时'
  const intent = questionIntent(input.question, input.previous)
  const { q, inheritsTopic, resolvedQuestion } = intent
  const choices = new Map<Topic, Choice>()
  const add = (topic: Topic, pattern: RegExp, portfolio = false) => {
    const lines = portfolio ? (input.portfolio ?? []) : input.market
    const i = lines.findIndex((line) => pattern.test(line))
    if (i < 0 || lines[i].length > 300) return
    const ref = i + 1 + (portfolio ? input.market.length : 0)
    choices.set(topic, { topic, ref, label: topics[topic][0], text: lines[i] })
  }
  add('gap', /两者不同，请分别核对/)
  add('limited', /仅有收盘线|日线数据有缺口|^(?:[日周月] K|分时) · (?!\d+ )/)
  const cutoff =
    /^日线数据有缺口。(\d{4}-\d{2}-\d{2}) 收盘未核实，图表截至 (\d{4}-\d{2}-\d{2})。/.exec(
      choices.get('limited')?.text ?? '',
    )
  add('frame', /^(?:[日周月] K|分时) · /)
  add('pair', /^末根日 K 较前一根/)
  if (!session) add('barVolume', /^[日周月] K 成交量 · /)
  add('period', /^相邻收盘比较/)
  add(session ? 'timeCursor' : 'cursor', /^光标与图表末点|^定位点不在/)
  add('selected', /^最近光标定位/)
  add('selectedPosition', /^定位点按显示精度比较/)
  add('selectedIndicators', /^定位点指标/)
  add('position', /^图表末点按显示精度比较/)
  add('last', /^图表末点(较上期收盘|较首个观测点|收盘价| · )/)
  add('grouping', /^每根蜡烛合并|^每期只取最后/)
  add('range', /^最近 \d+ (根|个收盘点)按时间先后排列，/)
  add('quote', / · 报价 /)
  if (session) {
    add('session', /^分时首尾比较 · /)
    add('step', /^分时相邻比较 · /)
    add('mean', /^分时均价 · /)
    add('cursorMean', /^分时光标均价 · /)
    add('volume', /^分时成交量 · /)
    add('vwap', /^分时 VWAP · /)
  }
  add('count', /^个人组合（/, true)
  add('weight', /^当前标的占总资产|^组合未持有|^持仓与当前行情/, true)
  add('stockShare', /^当前标的占持仓市值/, true)
  add('concentration', /^按持仓市值计算/, true)
  add('sector', /^行业或资产类别中|^部分持仓的行业未知/, true)
  add('category', /^所属类别/, true)
  add('invested', /^持仓市值占总资产/, true)
  add('cash', /^现金占总资产/, true)
  add('holding', /组合暂不可估值|暂不计算占比与集中度/, true)
  add('scope', /^本次组合摘要/, true)
  add('empty', /^组合没有持仓/, true)
  const required: Choice[] = []
  const extras: Choice[] = []
  const append = (list: Choice[], keys: Topic[]) => {
    for (const key of keys) {
      if (intent.blocked(key, (choices.get(key)?.ref ?? 0) > input.market.length)) continue
      const entry = choices.get(key)
      if (entry && !list.some((row) => row.ref === entry.ref)) list.push(entry)
    }
  }
  const prefer = (...keys: Topic[]) => append(required, keys)
  const allow = (...keys: Topic[]) => append(extras, keys)
  const hasAccount = !!input.portfolio?.length
  const account =
    accountWords.test(
      q.replace(/(?:观测点|样本|每(?:一)?个点)(?:的)?权重(?:相同|相等|一样)/g, ''),
    ) ||
    (hasAccount && /风险|持股|多少仓/.test(q)) ||
    (!frame && hasAccount && !plotWords.test(q))
  const cursor = /光标|十字|定位|选中(?:点|位置|那根)/.test(q)
  const indicator =
    /均线|指标|MA(?:\d+|CD)?|DIF|DEA|BOLL|RSI|交叉|金叉|死叉|上穿|下穿|支撑|阻力/.test(q)
  const priceMove = /前一|上一|上期|环比|涨|跌|变化|量价|价量|成交量|相邻|收盘|走势/.test(q)
  const grouping = /合并|聚合|周期|局限|完整|统计|首尾|最后一天|最后一个交易日/.test(q)
  const status = /报价|快照|昨收|实时|延迟|来源|现价|报多少钱|股价多少/.test(q)
  const cash = /现金/.test(q.replace(/(?:不含|扣除|剔除|除去|含)现金/g, ''))
  const stock = /当前|这(?:项|个|只|笔|支)|该(?:项|股|标的)|个股|它|标的|权重/.test(q)
  let guide = ''
  function portfolioTopics() {
    if (!hasAccount) {
      guide = '请先勾选「结合组合」，本次未提供持仓资料。'
      return
    }
    if (choices.has('holding')) return prefer('holding', 'count')
    if (
      /损益|分红|股息|盈利|盈亏|收益|赚|亏|成本|回撤|金额|股数|本金|组合总值|多少股|多少钱|多少元|多少现金|^(?!.*(?:占|比例|比重|权重|成|百分|几份)).{0,12}(?:总资产|持仓市值|现金)(?:现在)?(?:是|有)?多少[?。]?$/.test(
        q,
      ) &&
      choices.has('scope')
    )
      return prefer('scope')
    const aggregate =
      /总仓位|全部持仓|整体仓位|持仓合计|持仓市值占总资产|现金和持仓(?!集中)|持仓和现金|股票合计/.test(
        q.replace(/占(?:我的?)?全部持仓/g, '占持仓'),
      )
    const individual = /(?:这[只支项]|个股|标的|这栋楼)[^,]{0,12}(?:占|比重|权重|多少仓)/.test(q)
    const ownSector = /(?:这[只支项]|个股|标的)[^,]{0,8}(?:所属|所在|行业|板块|类别)/.test(q)
    const sector = /行业|类别|板块|哪一类|哪类/.test(q)
    const concentrated = /集中|前三|最大单项|最大持仓|重仓/.test(q)
    if (/变化|变动|增加|减少|过去|以前|历史/.test(q))
      guide = '这里只提供提问时的组合快照，无法比较历史变化。'
    if (sector && /几个|几种|多少个|多少种/.test(q))
      guide = '摘要没有列出全部行业。请在组合报告中核对行业分布。'
    const count = !sector && /几(?:项|个|只|笔)|多少(?:项|只|个)|项数/.test(q)
    const share =
      stock &&
      (!sector || (individual && !ownSector)) &&
      (!aggregate || individual) &&
      ((/持仓市值/.test(q) && !/总资产/.test(q)) ||
        /不含现金|剔除现金|扣除现金|最大持仓|最大单项/.test(q))
    if (count) prefer('count')
    if (cash) prefer('cash')
    if (aggregate) prefer('invested')
    if (choices.has('empty')) return prefer('empty', 'cash')
    if (sector) {
      if (/所属|所在/.test(q) || (stock && !/最大|最高|哪个/.test(q))) {
        if (choices.has('category')) prefer('category')
        else if (choices.get('sector')?.text.startsWith('部分')) prefer('sector')
        else prefer('weight')
        if (/最大|最高|对比|分别/.test(q)) prefer('sector')
      } else prefer('sector')
    }
    if (share && /总资产|(?<!不)含现金/.test(q)) prefer('weight')
    if (share) prefer(choices.has('stockShare') ? 'stockShare' : 'weight')
    const weight =
      !sector &&
      !aggregate &&
      !share &&
      (!cash || /标的|个股|这项|这只/.test(q)) &&
      (/总资产|权重|比重|占比|仓位|整座城|这栋楼/.test(q) || (stock && !concentrated))
    if (weight || (individual && !share && !ownSector)) prefer('weight')
    if (concentrated) prefer('concentration')
    if (stock && /总资产/.test(q) && /持仓市值/.test(q)) prefer('stockShare')
    if (!required.some((c) => c.ref > input.market.length)) prefer('weight', 'concentration')
    if (!required.some((c) => c.ref > input.market.length)) prefer('count', 'cash', 'sector')
    if (
      !cash &&
      !intent.constrained &&
      !sector &&
      !count &&
      !concentrated &&
      !share &&
      !aggregate &&
      !choices.get('weight')?.text.startsWith('组合未持有')
    )
      allow('concentration', 'stockShare')
  }

  function marketTopics() {
    if (!frame) {
      if (hasAccount && !account) {
        guide = '当前没有可核对的行情图表，请先选择证券并加载相应周期。'
        prefer('count')
      }
      return
    }
    // A weekly or monthly candle may be built from daily bars. Its target
    // interval must still agree with the evidence. In particular, do not
    // use an explanation of weeks for months (or intraday data for either).
    const periods = q.match(/分时|[日周月]K|(?<![一二三四五六七八九十百0-9])[日周月]线/g) ?? []
    const intervals =
      grouping && periods.some((p) => /^[周月]/.test(p))
        ? periods.filter((p) => p[0] !== '日')
        : periods
    const averageFrames = q.matchAll(/[0-9一二三四五六七八九十百]([日天周月])均线/g)
    if (
      intervals.some((p) => p[0] !== frame[0]) ||
      [...averageFrames].some(([, unit]) => (unit === '天' ? '日' : unit) !== frame[0])
    ) {
      guide = '问题中的周期与当前图表不同，请切换到相应周期再提问。'
      return prefer('frame')
    }
    if (
      cutoff &&
      (q.includes(cutoff[1]) ||
        /昨收|昨日|昨天|上(?:一|个|一个)交易日|(?:今天|今日|当天).{0,4}收盘/.test(q) ||
        (/前收|前一个交易日/.test(q) && !/光标|图表|末根|末点/.test(q)))
    ) {
      guide = '请先核对交易日。不能用更早的收盘价或盘中参考补齐缺失的收盘价。'
      return prefer('limited')
    }
    if (/样本范围|样本数|有多少个点|样本时间|时区/.test(q)) prefer('frame')
    if (status) prefer('gap', 'quote')
    if (choices.get('limited')?.text.startsWith(frame)) return prefer('limited')
    if (cursor && !choices.has('selected') && !choices.has(session ? 'timeCursor' : 'cursor')) {
      guide = '这次没有光标位置，请在专业 K 线上选中样本再提问。'
      prefer('frame')
    }
    if (session) {
      const vwap = /VWAP|加权/.test(q)
      const mean = /均价|平均价|平均线|均值|平均数|平均下来|算术平均|均线/.test(
        q.replace(/(?:成交量)?加权(?:平均价|均价)/g, ''),
      )
      const step =
        /前一|上一|最近两|相邻|最后两|刚才(?:那个点|那一点)|刚刚|前后两|上个点|上个观测/.test(q)
      const first = /首个|首点|首尾|第一个|起点|开始|最初/.test(q)
      const volume = /量价|价量|分钟量|成交量|放量|缩量|缺报/.test(q.replace(/成交量加权/g, ''))
      if (vwap) prefer('vwap')
      if (mean) {
        if (cursor && choices.has('cursorMean')) prefer('cursorMean')
        if (
          !cursor ||
          /末点|最后|当前|现在/.test(q) ||
          choices.get('timeCursor')?.text.includes('同一个样本')
        )
          prefer('mean')
      }
      if (volume) prefer('volume')
      if (cursor && !indicator && !mean) prefer('timeCursor')
      if (first) prefer('session')
      if (step && (!volume || !/量[^,]{0,6}(?:前一|上一)分钟/.test(q))) prefer('step')
      if (
        !step &&
        !first &&
        (!volume || /量价|价量|涨|跌|价格/.test(q)) &&
        (priceMove || /价格|区间/.test(q)) &&
        (!status || /分时|区间/.test(q)) &&
        !mean &&
        !indicator &&
        !vwap &&
        !cursor
      )
        prefer('session', 'step')
      if (cursor && !mean && !indicator) allow('selected')
      if (first && step)
        guide = '首尾变化和相邻变化使用不同的起点。即使两个方向相反，也要分别核对。'
    }
    const countBefore = required.length
    if (indicator && (!session || !q.includes('均线') || /指标|MACD|DIF|DEA|RSI/.test(q))) {
      const reading = /BOLL|RSI/.test(q)
      if (cursor) {
        if (reading) prefer('selectedIndicators')
        else prefer('selectedPosition', 'selectedIndicators')
      }
      if (
        !cursor ||
        /末点|当前|最后/.test(q) ||
        choices.get(session ? 'timeCursor' : 'cursor')?.text.includes('同一个样本')
      ) {
        if (reading) prefer('last')
        else prefer('position', 'last')
      }
      if (cursor) prefer(session ? 'timeCursor' : 'cursor')
      if (required.length === countBefore)
        guide = '当前样本不足以比较指标位置。请先核对已加载的周期与样本。'
    }
    if (!session) {
      if (cursor && !indicator) prefer('cursor')
      const volume = /量价|价量|成交量|放量|缩量/.test(q)
      if (volume) prefer('barVolume')
      if ((volume && !choices.has('barVolume')) || /缺|不足|开盘|最高|最低/.test(q))
        prefer('limited')
      if (
        ((priceMove || volume) && (!indicator || volume || /相邻|上期|前一|涨跌/.test(q))) ||
        (frame !== '日 K' && cursor && /末点|最后/.test(q))
      )
        prefer('period', 'pair')
      if (grouping || (frame !== '日 K' && volume)) prefer('grouping')
      if (cursor && !indicator && !priceMove && !grouping) prefer('selected')
      if (/最近|区间/.test(q) && !/前一根|上一根/.test(q)) prefer('range')
      if (cursor && priceMove && choices.has('cursor') && choices.has('period'))
        guide = '末点与光标比较的是两个选定位置，涨跌幅比较的是相邻两期。两个方向可以不同。'
      if (priceMove) allow('last')
    }
    if (!required.length && !indicator && /末点|最新/.test(q)) prefer('last')
    if (!required.length) prefer('limited')
  }
  const plot = !account || plotWords.test(q)
  const chartFirst = account && plot && q.search(plotWords) < q.search(accountWords)
  if (chartFirst) marketTopics()
  if (account) portfolioTopics()
  if (plot && !chartFirst) marketTopics()
  if (account && !hasAccount && !plot) prefer('frame')
  if (!required.length && !account)
    allow(
      'session',
      'step',
      'mean',
      'volume',
      'pair',
      'period',
      'position',
      'last',
      'grouping',
      'range',
      'quote',
    )
  if (!required.length && !extras.length) allow('frame', 'count')
  // Keep the stable domain order for implicit supporting observations.
  // Reorder only named topics, leaving cursor comparisons and their readings together.
  // In “光标处的 MA5 和 MA10” the cursor identifies where to read the
  // indicators. Its close-to-close comparison is supporting context.
  const addressOnly = cursor && indicator && !/末点|最后|当前|光标.{0,6}(?:收盘|价格)/.test(q)
  const rank = (c: Choice) =>
    addressOnly && (c.topic === 'selectedPosition' || c.topic === 'selectedIndicators')
      ? Math.min(intent.rank('cursor'), intent.rank(c.topic))
      : intent.rank(c.topic)
  const named = required.filter((c) => Number.isFinite(rank(c))).sort((a, b) => rank(a) - rank(b))
  let i = 0
  for (const [j, row] of required.entries())
    if (Number.isFinite(rank(row))) required[j] = named[i++]
  const clarification =
    intent.clarification ||
    (intent.constrained && !required.length
      ? '无法从当前资料确定要保留的项目，请明确要核对的内容。'
      : undefined)
  const options = clarification ? [] : [...new Set([...required, ...extras])].slice(0, 9)
  if (!options.length && !clarification) return
  const source = input.market[0].includes('模拟')
    ? '模拟行情'
    : (input.market[0].split(' · ')[1] ?? '行情快照')
  const label = input.portfolio?.[0]?.match(/^个人组合（(.+?)）/)?.[1]
  const title =
    options[0]?.ref > input.market.length
      ? '个人组合' + (label ? ' · ' + label : '')
      : source +
        (frame ? ' · ' + frame : '') +
        (cutoff && options[0]?.topic !== 'quote' && options[0]?.topic !== 'limited'
          ? ' · 截至 ' + cutoff[2]
          : '')
  const focusLabels = clarification ? [] : required.slice(0, 3).map((c) => c.label)
  const focusLabel = focusLabels[0]
  const direct = !!focusLabel && options.length === 1
  // For explicit requests the first observation is fixed on both sides of
  // the loopback boundary. The model can refine it only with allowed context.
  function render(pick: ChartSelection): DottieAnswer | undefined {
    if (
      !pick ||
      Object.keys(pick).length !== 2 ||
      ![pick.focus, pick.related].every((x) => Number.isInteger(x) && x >= 1 && x <= options.length)
    )
      return
    const first = required[0] ?? options[pick.focus - 1]
    const rows = [
      ...new Set([first, ...required, options[pick.focus - 1], options[pick.related - 1]]),
    ].slice(0, 3)
    const lead = headline(first, q)
    const detail = lead || first.label
    const unmatched =
      (first.topic === 'position' || first.topic === 'selectedPosition') &&
      !lead &&
      (namedAverages(q).length > 0 || /DIF|DEA|MACD/.test(q))
    // The lead and its verification tip stay together. A secondary selection
    // still supplies supporting evidence, never a change of subject.
    const tip =
      required[0] ?? (rows.includes(options[pick.related - 1]) ? options[pick.related - 1] : first)
    const answer = {
      overview: title + ' · ' + (session && detail.startsWith('分时') ? detail.slice(2) : detail),
      points: rows.map(({ text, ref }) => ({ text, refs: [ref] })),
      guide:
        guide ||
        (unmatched
          ? '该位置的资料没有直接列出所问的比较，请核对周期、指标和样本数。'
          : topics[tip.topic][1]),
    }
    if (supportedAnalysis(answer, facts)) return answer
  }
  return {
    options,
    render,
    title,
    focusLabel,
    focusLabels,
    direct,
    clarification,
    inheritsTopic,
    followUpQuestion: intent.followUpQuestion,
    resolvedQuestion,
  }
}
