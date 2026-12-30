// Interpret requests before matching facts. Negation has scope over a request
// ("别看"), never over market observations ("是不是没涨") or a denominator.
export const accountWords =
  /组合|持仓|这[只支](?:股票?|标的)?占|集中|权重|仓位|总资产|现金|占比|占.*市值|行业|类别|收益|盈亏|赚|亏|回撤|成本|股数|本金|金额|前三|最大单项|重仓|比重|估值|盈利|损益|分红|股息|板块|持有|整座城|这栋楼|多少股/
export const plotWords =
  /均线|均价|指标|BOLL|RSI|MACD|DIF|DEA|MA\d|VWAP|成交|量价|价量|分钟量|放量|缩量|光标|十字|定位|报价|昨日|昨收|涨|跌|价格|收盘|开盘|K线|[日周月]K|分时|末点|前一|上期|首个|首尾|首点|起点|上一个|最近|区间|周期|合并|交叉|金叉|死叉|上穿|下穿|支撑|阻力/
const topicPatterns = {
  mean: /均价|平均价|平均线|均值|平均数|平均下来|算术平均/,
  volume: /量价|价量|分钟量|成交量|放量|缩量|缺报/,
  vwap: /VWAP|加权/,
  session: /首个|首点|首尾|第一个|起点|开始|最初/,
  step: /前一|上一|最近两|相邻|最后两|刚刚|前后两|上个点|上个观测/,
  cursor: /光标|十字|定位|选中(?:点|位置|那根)/,
  quote: /报价|快照|昨收|实时|延迟|来源|现价|报多少钱|股价多少/,
  position: /均线|指标|MA(?:\d+|CD)?|DIF|DEA|BOLL|RSI|交叉|金叉|死叉|上穿|下穿|支撑|阻力/,
  grouping: /合并|聚合|周期|局限|完整|统计|最后一天|最后一个交易日/,
  cash: /现金/,
  invested: /总仓位|全部持仓|整体仓位|持仓合计|持仓市值占总资产|股票合计/,
  weight: /(?<!不)含现金|这只|这支|当前标的|个股|这项|权重|这栋楼/,
  stockShare: /剔除现金|不含现金|扣除现金|除去现金/,
  concentration: /集中|前三|最大单项|最大持仓|重仓/,
  sector: /行业|类别|板块|哪一类|哪类/,
  count: /几(?:项|个|只|笔)持仓|持仓(?:项数|有几)/,
  scope: /损益|分红|股息|盈利|盈亏|收益|赚|亏|成本|回撤|金额|股数|本金|多少股/,
}
type Focus = keyof typeof topicPatterns
const patterns = Object.entries(topicPatterns) as [Focus, RegExp][]
const aliases: Record<string, Focus> = {
  barVolume: 'volume',
  cursorMean: 'mean',
  timeCursor: 'cursor',
  selected: 'cursor',
  selectedIndicators: 'position',
  selectedPosition: 'position',
  gap: 'quote',
  category: 'sector',
}
function mentions(text: string) {
  const q = text.replace(/(?:成交量)?加权(?:平均价|均价)/g, 'VWAP')
  const positions = new Map<Focus, number>()
  for (const [key, pattern] of patterns) {
    const i = (
      key === 'cash' ? q.replace(/(?:剔除|不含|扣除|除去|含)现金/g, (m) => '_'.repeat(m.length)) : q
    ).search(pattern)
    if (i >= 0) positions.set(key, i)
  }
  return positions
}
// Restrict candle construction to one clause and keep moving averages,
// returns, portfolio costs and synthetic assets separate.
function normalizeCandles(part: string) {
  if (!/[日周月]K|(?<![一二三四五六七八九十百0-9])[周月]线|蜡烛/.test(part)) return part
  return part
    .replace(
      /(?:组合成|拼起来|拼出|拼成|合起来|汇总|合成)(?!资产|期权|策略|头寸|本|份|交|绩|员)/g,
      '合并',
    )
    .replace(
      /([周月]K(?:线)?|(?<![一二三四五六七八九十百0-9])[周月]线)(?:是)?(?:怎么|如何)(?:算出|算的|算$|得出|组成|构成)/g,
      '$1怎么合并',
    )
    .replace(/(日线|日K线?)(.{0,7}?)(?:变成|拼|汇成)(?=(?:一根)?[周月](?:K|线))/g, '$1$2合并')
    .replace(/(?<![一二三四五六七八九十百0-9])([周月])线(?=[^,。!;?]*合并)/g, '$1K')
}
function normalize(text: string) {
  return text
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\r\n]+/g, ',')
    .replace(/\s/g, '')
    .replace(/[“”「」『』‘’"']/g, '')
    .replace(/(?:现在|此刻|当前)(?:的)?(?:价格|股价)/g, '现价')
    .replace(/(?:这只|这支)(?:票|股票?)?占(?:我的?)?全部持仓(?:市值)?/g, '这只占持仓市值')
    .replace(/(?:最大|最重)(?:的)?[三3](?:个|项|只|笔)(?:持仓|股票)(?:合计)?/g, '前三项持仓')
    .replace(/(?:持仓|股票)(?:加起来|加总|总共|总计|合起来)/g, '总仓位')
    .replace(
      /在持仓(?:里|中)(?:的)?(?:占比|比例|占|比重)?|占(?:我的)?持仓(?:里|中)?(?!市值)/g,
      '占持仓市值',
    )
    .replace(/这[只支](?:股票?)?(?:现在)?多少钱(?:一股)?/g, '报多少钱')
    .replace(/(?:不把|别把)现金算(?:在内|进去)|(?:现金)(?:不算在内|不算进去)/g, '不含现金')
    .replace(/(?:算上|含有|包括|计入|包含)(?:了)?现金/g, '含现金')
    .replace(
      /(?:每(?:个|一个)点|观测点|样本)(?:的)?(?:同样权重|权重(?:相同|相等|一样))/g,
      '等权样本',
    )
    .replace(/鼠标(?:指着|选中|停在)|我指的|十字线/g, '光标')
    .replace(/从头到尾|从头到现在|从最早到现在|从头一个点/g, '首尾')
    .replace(
      /(?:分钟)?量(?=有没有|是不是|比上|比前|大不大|多不多|怎么样|如何|呢|变大|变小)/g,
      (match, i, text) => (text[i - 1] === '交' ? match : '成交量'),
    )
    .replace(/(?:三|3)大重仓|前3(?:个|只|项)?/g, '前三')
    .replace(
      /(?:最近|最后|末尾|前后)(?:的)?(?:那|这)?(?:2|二|俩|两)(?:个)?(?:采样点|观测点|点)/g,
      '最后两个点',
    )
    .replace(/倒数第?二个?点|上一笔观测|紧挨着的两个点/g, '前一个观测点')
    .replace(/第一笔观测|头一个点|最开始的点/g, '首个观测点')
    .replace(/昨(?:天|日)(?:的)?收盘(?:价)?/g, '昨收')
    .replace(/均线价|平均价格/g, '均价')
    .replace(/[^,。!;?]+/g, normalizeCandles)
    .replace(/(?:成交)?量能|分钟的量/g, '成交量')
    .replace(
      /(?:不算(?:上)?|不计(?:入)?|不包括|不包含|不含有|去掉|除去)(?:这部分)?现金/g,
      '不含现金',
    )
    .replace(/现钱|闲钱|手头的钱/g, '现金')
    .replace(/扎堆|抱团|太分散|分散度|集中不集中/g, '集中度')
    .replace(/(?:哪|那)个板块/g, '哪个行业')
    .replace(
      /(?:能不能|可不可以|要不要|是不是|有没有|能否|可否)(?:帮我|给我)?(?=看|说|聊|谈|讲|解释|分析|比较|对比)/g,
      '请',
    )
}
// Keep lists together (including the enumeration comma). Only break an
// unpunctuated phrase at a new directive, not at a factual "不" or "没".
function clauses(text: string) {
  return text
    .replace(
      /除了?([^,。!;?.]{1,22}?)(?:以外|之外)?[,。]?(?:其它|其他|其余|别的)(?:的)?都?(?:不用|别|不必|不要)(?:再)?(?:讲|看|说|提|问)/g,
      ',只看$1,',
    )
    .replace(/除了([^,。!;?.]{1,22}?)(?:以外|之外)?(?:都可以|都行|随便)/g, ',别看$1,')
    .replace(
      /(均价|成交量|仓位|现金|行业|昨收|分时|报价|持仓|VWAP)(?:这次|暂时|这回|先|也|就|都)*(?=(?:别|不用|不要|不必|不想|不再|不|甭)(?:再)?(?:看|说|讲|提|管|问|谈|聊|比|对比|比较|讨论|解释|关心|分析|忽略|漏掉|漏了|忘了)(?:了|吧)?(?:[,。!;?.]|$))/g,
      '$1',
    )
    .replace(/(?:别|不|没|甭|要|想|用|必)再(?=看|讲|说|提|问|谈|分析|比较|对比)/g, (m) => m[0])
    .replace(/([^,。!;?.])不是(VWAP|均价|成交量|现金|行业|报价|昨收)/g, '$1,不是$2')
    .replace(
      /不是([^,。!;?.是]{1,18})是(?=成交量|均价|现金|昨收|行业|报价|分时|持仓|VWAP)/g,
      '不是$1,而是',
    )
    .replace(/(?:我|咱)(?:是|其实)?想(?:要)?(?:问|看|知道|了解)/g, (m, i, t) =>
      i > 0 && /昨收|现金|报价|均价|成交量|行业|持仓|分时|集中度/.test(t.slice(0, i)) ? ',' + m : m,
    )
    .replace(
      /(均价|成交量|现金|行业|持仓|集中度|报价|昨收|VWAP)(?=先(?:看|讲|说|问|聊|分析)|重点(?:是|看|讲)|只(?:问|看|说|谈|讲))/g,
      '$1,',
    )
    .replace(/(?<!对)不对(?!比)(?=[,。!;?.]|$|我|改|再|还是|看|说|只)/g, ',撤回,')
    .replace(
      /(?:等一下|等等|刚才)?(?:算了|说错了|问错了|不对[啊了]|重新来|重来|改口|换个问题|撤回)(?=[,。!;?.]|$|我|改|再|还是|看|说|只|都)/g,
      ',撤回,',
    )
    .replace(/而是|改(?:为|成|问|看|讲|说)|换成|我问的是|我说的是|其实我想问的是/g, ',$&,')
    .replace(
      /(?:然后|还有|最后再|顺便|另外|接着|接下来|再|还|也|又|但(?:是)?|不过)(?=(?:我|请|想|要|不|别|甭|先|只|重点|看|讲|说|问|聊|谈|比较|核对|关心|关注|分析|解释))/g,
      ',$&',
    )
    .replace(
      /([^不别甭非光是再要用想能需会得])(?=(?:我(?:只)?想(?:问|看|知道|了解)|只(?:看|讲|问|谈|说|想|关心|关注|分析)|重点(?:看|是|讲|分析)))/g,
      '$1,',
    )
    .split(/[,。!;?.:]+/)
    .filter(Boolean)
}
// Match only negations within the directive. A phrase such as "不要忽略"
// contains two reversals. "不要只看" removes a restriction, not the topic.
const negations =
  /并非|没有|没|不|别|甭|无需|无须|莫|落下|漏看|忽略|忽视|略过|跳过|排除|省略|漏掉|漏了|忘(?:记|了)?|放(?:到|在)?一边|搁(?:到|在)?一边|先放放|先搁置|撇开/g
const directive =
  /看|问|说|讲|提|管|谈|聊|拿|分析|比较|对比|讨论|解释|解读|关注|关心|考虑|知道|了解|核对|展示|告诉|理会|在意|算上/
const prefix =
  /^(?:嗯|呃|哎|啊|那个|其实|麻烦|劳驾|我|咱们?|你|请|给我|帮我|这次|这回|现在|暂时|先|就|也|还|又|再|但(?:是)?|不过|那|真的|特别|主要|倒是|倒|还是|要不|能不能|可不可以|想要|想|只是|只|把|关于|至于|重点|光|单单|仅仅|单|仅|顺便|然后|最后|接着|另外|都)+/
function negative(part: string) {
  const text = part.replace(/不含现金|不计入现金|不能当|是不是|有没有|有没|涨没涨|跌没跌/g, '口径')
  const start = text.search(
    /均|平均|加权|VWAP|光标|定位|十字|收盘|价格|股价|成交|量价|分钟|分时|报价|昨收|现价|末点|相邻|首|前一|最近两|最后两|前后两|行业|板块|组合|总资产|权重|仓位|持仓|现金|多少股|集中|重仓|前三|这只|标的|涨|跌|[日周月]?K|MA\d|MACD|RSI/,
  )
  const head = (start < 0 ? text : text.slice(0, start)).replace(prefix, '')
  const suffix =
    start < 0
      ? ''
      : (text
          .slice(start)
          .match(
            /(?:(?:并非|不是|不|没|别|甭|无需|无须|不要|不必|不用|不想)(?:再|去|多)?(?:看|说|讲|提|管|问|谈|聊|理|比|分析|比较|对比|考虑|关注|讨论|解释|关心|知道|忽略|排除|漏掉|漏了|忘了|要)|忽略|跳过|排除|省略|先放放|搁置|落下|漏掉|漏了|忘了|(?:搁|放)(?:在|到)?一边)(?:了|掉)?[吧啦啊]?$/,
          )?.[0] ?? '')
  const scope = head + suffix
  const count = scope.match(negations)?.length ?? 0
  if (
    !count ||
    /(?:不只|不仅|不光|别只|别光|甭光|不要只|不要光|别老是|别总是|别仅|别单|不单|不必只|不用只|不要仅)/.test(
      scope,
    )
  )
    return false
  if (
    !suffix &&
    !directive.test(head) &&
    !/^(?:并非|不(?:是|用|必|要|想|需|能|得|再|该|会|关心)?|没|别|甭|非|无需|无须|忽略|排除|略过|跳过|撇开|省略)/.test(
      head,
    )
  )
    return false
  return count % 2 === 1
}
type Plan = { positives: string[]; negatives: string[]; changed: boolean; conflict: boolean }
function parse(raw: string): Plan {
  const positives: string[] = []
  const negatives: string[] = []
  let changed = false
  let conflict = false
  for (const part of clauses(normalize(raw))) {
    if (/^(?:撤回|而是|改[为成问看讲说]|换成|我问的是|我说的是|其实我想问的是)$/.test(part)) {
      positives.length = 0
      if (part !== '而是') negatives.length = 0
      changed = true
      continue
    }
    if (
      part === '不是' ||
      /^(?:刚才|上次|上一个|刚刚)?(?:那个|那个问题|这次|这个)?(?:都|先)?(?:不要|别|不|甭)(?:再)?(?:问|说|看|提|要)?了$/.test(
        part,
      )
    ) {
      positives.length = 0
      negatives.length = 0
      changed = true
      continue
    }
    const excluded = negative(part)
    if (excluded) {
      negatives.push(part)
      changed = true
      continue
    }
    const exclusive =
      /^(?:我|但|但是|现在|就|这次|还是|先|请|你|其实|那|这回|暂时|想)*只(?:问|看|说|讲|谈|想|要|关心|关注|分析|解释)/.test(
        part,
      )
    if (exclusive) {
      if (positives.length) changed = true
      positives.length = 0
    }
    if (
      /^(?:我|那|但|但是|先|这次|请|你|其实|还是|就|不过)*(?:重点|主要|优先|最想|最关心|首先|先看|先讲|先说|先问)/.test(
        part,
      )
    ) {
      positives.unshift(part)
      changed = true
    } else positives.push(part)
  }
  const wanted = mentions(positives.join(','))
  const unwanted = mentions(negatives.join(','))
  for (const key of wanted.keys()) {
    if (key === 'mean' && wanted.has('cursor') !== unwanted.has('cursor')) continue
    if (unwanted.has(key)) conflict = true
  }
  return { positives, negatives, changed, conflict }
}
export function questionIntent(question: string, previous?: string) {
  let plan = parse(question)
  let inheritsTopic = false
  const topic = (text: string) =>
    accountWords.test(text) || plotWords.test(text) || mentions(text).size > 0
  const current = plan.positives.join(',')
  let followUpQuestion = question
  // Only resolve a new denominator for an explicitly identified holding.
  // The previous question supplies the subject, never old portfolio data.
  if (previous && !plan.changed) {
    const previousText = parse(previous).positives.join(',')
    if (
      /^(?:那|如果|要是|现在|再|换成)*(?:不含|扣除|剔除|含)现金(?:呢|的话|怎么算|是多少)?$/.test(
        current,
      ) &&
      /这只|这支|当前标的|个股|这项|这栋楼/.test(previousText) &&
      /占|比重|权重|仓位/.test(previousText)
    ) {
      plan.positives = [/不含|扣除|剔除/.test(current) ? '当前标的占持仓市值' : '当前标的占总资产']
      followUpQuestion = plan.positives[0]
      plan.changed = true
    } else if (
      /^(?:那|换到|再看|看)?光标(?:这里|那儿|那边|这儿|位置|处)?呢?$/.test(current) &&
      mentions(previousText).has('mean') &&
      !mentions(previousText).has('volume')
    ) {
      followUpQuestion = '光标处的均价'
      plan.positives = [followUpQuestion]
      plan.changed = true
    }
  }
  if (
    !plan.changed &&
    !topic(current) &&
    previous &&
    /^(那|再|它|这个|这项|继续|具体|为什么|怎么|能否|能不能|请展开|展开|详细|接着)|呢$/.test(
      current,
    )
  ) {
    plan = parse(previous)
    followUpQuestion = previous
    inheritsTopic = true
  }
  const q = plan.positives.join(',')
  const order = mentions(q)
  const excluded = mentions(plan.negatives.join(','))
  const broad = plan.negatives.filter((part) => !mentions(part).size)
  const rank = (key: string) => order.get(aliases[key] ?? (key as Focus)) ?? Infinity
  const blocked = (key: string, portfolio: boolean) => {
    if (key === 'mean' && !order.has('cursor') && excluded.has('cursor')) return false
    if (key === 'cursorMean' && order.has('cursor') && !excluded.has('cursor')) return false
    if (excluded.has(aliases[key] ?? (key as Focus))) return true
    if (
      (key === 'cursorMean' || key === 'selectedIndicators' || key === 'selectedPosition') &&
      excluded.has('cursor')
    )
      return true
    if (key === 'pair' && excluded.has('volume')) return true
    if (key === 'last' && excluded.has('position')) return true
    return broad.some((part) =>
      portfolio
        ? /组合|持仓(?!明细)/.test(part)
        : key !== 'quote' && /图表|行情|分时|K线|[日周月]K/.test(part) && !order.size,
    )
  }
  const clarification = plan.conflict
    ? '同一项既要求解读又要求跳过。请说明这次想看哪一项。'
    : plan.changed && !topic(q) && !!(plan.negatives.length || !q)
      ? '还没听清这次要看什么，请说出想核对的项目。'
      : undefined
  return {
    q,
    rank,
    blocked,
    clarification,
    inheritsTopic,
    followUpQuestion,
    constrained: !!plan.negatives.length,
    resolvedQuestion: plan.changed || inheritsTopic ? q : undefined,
  }
}
