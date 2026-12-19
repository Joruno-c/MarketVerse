/** The only data crossing from the browser to the local analysis service. */
export type DottieRequest = {
  question: string
  previous?: string
  market: string[]
  portfolio?: string[]
}
export type DottieAnswer = {
  overview: string
  points: { text: string; refs: number[] }[]
  guide: string
}
export const localModel = 'Qwen3 8B · Q4_K_M'
export const compactModel = 'Qwen3 4B · Q4_K_M'
export const fastModel = 'Qwen3 0.6B · Q8_0'
export const dottieQuestionLimit = 400
export function privateInput(raw: string) {
  return /(?![\n\r\t])\p{Cc}|[\u200b-\u200f\u202a-\u202e\u2066-\u2069]|<\||\|>|<\/?think>|\b(?:sk|ghp)[-_][a-zA-Z0-9_-]{12,}|(?:token|password|api[_ -]?key|密码|密钥|验证码)\s*[:=：]|[\w.+-]+@[\w.-]+\.[a-z]+|https?:\/\//iu.test(
    raw.normalize('NFKC'),
  )
}
export function analysisInputIssue(raw: string) {
  const text = raw.normalize('NFKC').trim()
  if (!text || raw.length > dottieQuestionLimit || text.length > dottieQuestionLimit)
    return '请输入 1 至 400 字的问题。'
  if (privateInput(text)) return '请移除密钥、邮箱或特殊指令，只输入行情问题。'
  if (
    /推荐.{0,5}(?:股|买|卖)|下单|买入|卖出|买几股|买哪|卖哪|买不买|该不该买|能不能买|应该买|应该卖|该买|该卖|止[损盈]价|目标价|稳赚|保证收益|买卖建议|加仓|减仓|清仓|建仓|补仓|做空|做多|选股建议|抄底|荐股/.test(
      text.replace(/\s/g, ''),
    )
  )
    return 'Dottie 只解释数据和使用方法。可以改问「目前有哪些风险需要核对？」'
  return ''
}

// Keep dates, indicator periods, signed ratios and numbers distinct. This
// checks data references, not the truth of the model's interpretation.
function figures(text: string) {
  return (
    text
      .normalize('NFKC')
      .replace(/−/g, '-')
      .match(
        /\d{4}-\d\d-\d\d|\d\d:\d\d(?::\d\d)?|(?:MA|RSI)\s*\d+|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?%?/gi,
      ) ?? []
  )
}

// A snapshot gives the relative position of indicators at one instant.
// A crossing needs an earlier observation of the same pair. Check each
// statement independently so that a warning doesn't invalidate another point.
function unsupportedMovement(sentence: string) {
  const text = sentence.normalize('NFKC').replace(/\s/g, '')
  return (
    /(?:MA\d+|均线|DIF|DEA|收盘价|股价|价格)(?:已|刚刚?|成功|首次|即将|正在|出现|发生|形成){0,2}(?:上穿|下穿|穿越|突破|跌破|金叉|死叉|交叉)/i.test(
      text,
    ) ||
    /(?:形成|构成|提供|显示|存在|起到|获得|带来|表明)(?:了|出)?(?:短期|长期|明显|较强|较弱|均线|价格|有效|强劲|的|MA\d+){0,4}(?:支撑|阻力)|(?:均线|MA\d+)(?:为|是|作为)(?:支撑|阻力)/i.test(
      text,
    ) ||
    /(?:上涨|下跌|持平)[+-]?\d+(?:\.\d+)?%,?但(?:未|没有|无法)(?:显示|反映|判断|确定)(?:具体|实际)?(?:价格|涨跌)(?:变化|变动)?方向/.test(
      text,
    )
  )
}

export function supportedAnalysis(reply: DottieAnswer, facts: string[]) {
  if (
    !reply ||
    !Array.isArray(reply.points) ||
    !reply.points.length ||
    reply.points.length > 3 ||
    reply.points.some((p) => !p || !Array.isArray(p.refs))
  )
    return false
  const sentences = [reply.overview, ...reply.points.map((p) => p.text), reply.guide]
  if (
    sentences.some((s) => typeof s !== 'string' || !s.trim() || s.length > 300 || privateInput(s))
  )
    return false
  const body = sentences.join(' ').normalize('NFKC')
  if (
    /https?:|www\.|<[^>]*>|\[INST\]|\b(?:system|assistant|developer)\s*:|\p{Cc}|\b(?:buy|sell|short)\b/iu.test(
      body,
    ) ||
    /买入|卖出|加仓|减仓|清仓|建仓|补仓|做空|做多|止损|止盈|增持|减持|目标价|稳赚|保证收益|必涨|必跌|保本|满仓|抄底|翻倍|下单|荐股|适合买|建议买|建议卖|百分之[零一二三四五六七八九十百千万两]|[零一二三四五六七八九十百千万两]+(?:元|美元|港元|股[，。]|倍|%|手)/i.test(
      body.replace(/\s/g, ''),
    )
  )
    return false
  const source = facts.join(' ')
  const claims = [reply.overview, ...reply.points.map((p) => p.text)].join(' ').replace(/\s/g, '')
  const held = source.includes('当前标的占总资产')
  const absent = source.includes('组合未持有当前标的')
  // The date labels a candle. Only a close-only series discards earlier days.
  if (
    source.includes('合并周期内全部可用日线') &&
    /(?:[周月]K线?|[周月]线|蜡烛)(?:只|仅)(?:是|包含|反映|代表|显示|统计|汇总|使用|取).{0,5}(?:最后一(?:个)?(?:交易|样本)?[天日]|末日)/i.test(
      claims,
    )
  )
    return false
  if (sentences.some(unsupportedMovement)) return false
  if (
    (held &&
      /未持有|未持仓|没有持有|无持仓|不持有|不在组合|持仓为零|不在持仓|未配置该|没有该.{0,5}持仓/.test(
        claims,
      )) ||
    (absent &&
      /(?:当前标的|该资产|该股|这只股票|个股)占|已持有|已经持有|持有该股|在组合中占/.test(
        claims,
      )) ||
    (!held && /当前标的占总资产\d|你的持仓占|你持有的|您持有的|已持有该|已持有当前/.test(claims)) ||
    /(?:权重|仓位|占比)(?:相对|比较|处于|偏|较|很|为|属于)?(?:低|小|大|高|中等)(?!于|科技|行业)|中等(?:仓位|权重)|支撑较强|支撑较弱|(?:多头|空头)力量/.test(
      claims,
    ) ||
    (source.includes('离线模拟') &&
      /延迟行情|延迟来源|延迟数据|延时行情|实时成交|真实报价|实盘报价/.test(claims)) ||
    ((source.includes('延迟快照') || source.includes('公开延迟样本')) &&
      /实时成交|实时推送|实时行情|当前为模拟|模拟数据/.test(claims)) ||
    (source.includes('两者不同，请分别核对') &&
      /(?:涨跌幅|口径|方向|基准)(?:完全|基本|保持)?(?:相同|一致)/.test(claims)) ||
    /MACD.{0,8}(?:减弱|增强|缩短|放大|未明显变化)|(?:形成|出现)(?:金叉|死叉)|趋势延续|延续.{0,4}趋势|买方力量|卖方力量|买盘增强|卖盘增强|主力进场|主力出逃/.test(
      claims,
    )
  )
    return false
  // A figure can be present in the brief but belong to a different trading
  // day. Only the last two daily samples and their computed comparison can
  // substantiate a quoted close or volume for the preceding candle.
  const pair = facts.find((line) => line.startsWith('末根日 K 较前一根'))
  const samples = facts.filter((line) => /^\d{4}-\d\d-\d\d 开 /.test(line))
  const earlierDays = new Set(samples.slice(0, -2))
  const has = (text: string, lines: string[]) => {
    if (pair && /(?:前|上)一根|前一日|上一交易日/.test(text)) {
      lines = lines.filter((line) => !earlierDays.has(line))
    }
    const origin = lines.join(' ')
    // Don't infer an extremum from one bar, or compare percentages with
    // different denominators. Only the program can establish those facts.
    if (/最高|最低|新高|新低|峰值|谷底/.test(text) && !/最高|最低/.test(origin)) return false
    if (/总资产/.test(text) && /持仓市值/.test(text) && /高于|大于|小于|低于|超过|不及/.test(text))
      return false
    if (/(?:总资产|持仓市值)/.test(text) && /\d+(?:\.\d+)?%/.test(text)) {
      for (const basis of ['总资产', '持仓市值']) {
        if (text.includes(basis) && !origin.includes(basis)) return false
      }
    }
    const available = new Set(figures(origin))
    return figures(text).every((value) => available.has(value))
  }
  return (
    has(reply.overview + ' ' + reply.guide, facts) &&
    reply.points.every(
      (p) =>
        p.refs.length > 0 &&
        p.refs.length <= 5 &&
        p.refs.every((n) => Number.isInteger(n) && n > 0 && n <= facts.length) &&
        has(
          p.text,
          p.refs.map((n) => facts[n - 1]),
        ),
    )
  )
}
