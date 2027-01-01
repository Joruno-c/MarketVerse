// Parse only explicit questions about the owner of a model, not a
// financial query, a company name or a request to navigate by ticker.
export function buildingQuestion(input: string) {
  if (input.length > 160) return
  const text = input.normalize('NFKC').toUpperCase().replace(/\s/g, '')
  if (/不要|别|不想|并非|不是|不看|排除|除了|不用|不需要|不能|不去|买入|卖出|走势|持仓/.test(text))
    return
  // Some models have market vocabulary in their names (同顺分时窗,
  // 格林尼治报价架). Don't capture financial questions ending in 哪家公司.
  if (
    /大盘|股价|价格|市值|涨幅|跌幅|涨跌|增长率|涨了|跌了|最高|最低|收盘价|开盘价|成交量|成交额|回报率|换手|营收|利润|PE比率|股息|分红|波动率|报价(?!架|桥|厅)|溢价|亏损|盈利|收益|持有|资产净值|仓位|分析|应该买|前收|财报|交易量|均线|个股|回撤|投资组合|现价|行情(?!楼|尺|腰线)|K线|分时(?!窗)|实时报|涨停|跌停|股票代码|自选股|估值|赚钱|排行|最近|今天|昨日|明天|当日/.test(
      text,
    )
  )
    return
  const query = text
    .replace(/^(?:请问|帮我查一下|帮我查查|告诉我|我想知道|我想问一下|请告诉我|麻烦问一下)/, '')
    .replace(
      /(?:美股|港股|A股|美国市场|香港市场|港交所|沪市|深市|上交所|深交所|北交所|沪深|纽交所|纳斯达克)的?/g,
      '',
    )
    .replace(/[?。!呢呀啊]+$/, '')
  const after =
    /^(.{2,90}?)(?:这栋楼|这座楼|这栋建筑|这个原型)?(?:是|属于|对应的?是?|取材于|代表的是?)(?:哪一?家(?:上市)?公司|哪几家(?:上市)?公司|哪家|谁|哪只股(?:票)?)(?:的(?:大楼|建筑|总部|楼|地标|模型|原型)?)?$/.exec(
      query,
    )
  const before =
    /^(?:哪一?家(?:上市)?公司|哪几家(?:上市)?公司|谁)(?:的(?:大楼|建筑|地标|模型))?(?:是用|参考了?|取材于|以|用了?|叫做?|的原型是)(.{2,90}?)(?:作为原型|作原型|为原型|做原型|设计的|为灵感)?$/.exec(
      query,
    )
  const term = (after ?? before)?.[1]
  if (!term) return
  const key = buildingKey(term)
  if (/^(?:选中|正在看|当前|这座|这栋|这个)(?:的)?(?:大楼|建筑|地标|楼|原型|模型)?$/.test(key))
    return
  if (key.length >= 3) return key
}

export function buildingKey(value: string) {
  return value
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\s·“”「」"'、，,。]/gu, '')
}
