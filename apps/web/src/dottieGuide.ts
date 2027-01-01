import type { Market, Quote } from '@marketverse/shared'
import type { Tool } from './AnalysisDesk'
import type { GuideBasis } from './growth/guideHeight'
import { hkVendorFor, type HkVendor } from './hkQuotes'
import { phoneBuild } from './phone/runtime'
import { guideChart, dailyGuide } from './guideChart'
import { buildingQuestion } from './buildingQuestion'
import { worldHistoryNotice } from './ChartData'

export type Destination =
  | Tool
  | 'table'
  | 'help'
  | 'legend'
  | 'empire'
  | 'status'
  | 'locate'
  | 'landmarks'
  | 'building'
  | 'heightRecord'
  | 'desk'
  | 'settings'
export type Context = {
  market: Market
  q?: Quote
  real: boolean
  frozen: boolean
  empire: boolean
  guideBasis?: GuideBasis
  stars: number
  hkVendor?: HkVendor
  error?: string
}
export type Answer = { text: string; link?: [Destination, string]; related?: Topic[] }
const intents = [
  [
    'safety',
    /选股吗|买哪|买入建议|卖出建议|推荐.*股|能买|该买|该卖|值得买|买不买|涨停预测|会涨|预测|选股建议|荐股|下单|炒股|买点|卖点|抄底|做空|几倍杠杆/,
  ],
  ['privacy', /隐私|上传|公开(?!(?:股票)?目录)|密码|安全(?!玻璃|舱)|分享|发布|密钥|个人信息/],
  [
    'directory',
    /扩大搜索|扩展(?:股票)?(?:目录|搜索)|公开(?:股票)?目录|精选(?:股|股票|名单|目录)?(?:里|中|之)?(?:以?外|没有|找不到|搜不到|查不到|不包含)|(?:找|查|搜)不到.{0,10}(?:股票|挂牌|公司)|(?:股票|股票代码|公司名).{0,7}(?:不在精选|找不到|搜不到|查不到)|(?:找|搜|查).{0,6}(?:精选以外|更多股票|全市场股票)/,
  ],
  [
    'street',
    /街区优先实景|实景优先|(?:关掉|关闭|取消|停用|打开|启用|应用|不想用|不要|不用).{0,6}实景(?:楼|建筑|取材|模式)|(?:切回|还原|恢复|换回|改回|用回).{0,5}(?:业务意象|原来.{0,2}造型)|(?:实景|总部|图鉴).{0,12}(?:用到|带到|换到|应用|放到|带回).{0,5}(?:街区|城市|帝国)|(?:城市|街区|帝国).{0,10}(?:换成|改成|打开|优先|显示).{0,5}实景/,
  ],
  [
    'closeup',
    /建筑特写|楼体特写|模型特写|看特写|放大(?:看|查看)?(?:建筑|大楼|模型)|(?:看清|看看?|查看|放大|切换到|切到|旋转).{0,7}(?:楼顶|屋顶|基座|楼体标识)|(?:楼顶|屋顶|基座|楼体标识).{0,6}(?:怎么看|怎么放大|看不清|在哪)/,
  ],
  [
    'landmarks',
    /市值(?:前|top)?(?:500|五百)|地标|(?:这栋楼|建筑|大楼|楼房)(?:的)?(?:(?:有(?:什么|啥))?特色|长什么样|长啥样|看点|设计(?:灵感|原型)|取材|外观特点)|(?:为什么|为啥)(?:这栋)?(?:楼|大楼|建筑)(?:像|长得像|设计成)|(?:建筑|楼|楼房)(?:的)?原型|总部|建筑图鉴|(?:建筑|街区|公司|大楼)图册|按(?:楼|外观|建筑)找公司|看图找公司|按图找楼|实景取材|业务意象|(?:建筑|大楼|楼房)(?:的)?造型|[单双]造型|哪些(?:楼|建筑|公司)(?:可以|能|有)(?:切换|换|两种)造型|(?:定位|参观|找到|带我去|带我看).*(?:大楼|建筑)|(?:大楼|建筑|这栋楼)(?:在|是)?(?:哪|怎么找)/,
  ],
  [
    'hkStream',
    /opend|富途|(?:港股|港元柜台).{0,10}(?:逐笔|推送|实时|延迟|日终|有成交吗)|(?:逐笔|实时|延迟|推送).{0,8}(?:港股|港元柜台)/,
  ],
  [
    'hours',
    /市场时钟|交易(?:时间|时段|日历)|全天交易|收市竞价|盘前盘后|开闭市|半日(?:市|交易)|提前(?:收市|收盘)|随机收市|(?:午间|中午)?休市|(?:午休|开市|复市|开盘|收市|收盘)(?:时[间段]|几点|了吗|了么|了没|了嘛|没|吗|了[？?]?$)|(?:几点(?:钟)?|什么时候|何时|多久|还要等多长时间|现在|已经|何时会|还有多长时间|多会儿)(?:会|才|可以|能|就|还|在|开始|停止|正常|下午|重新){0,3}(?:开盘|开市|收盘|收市|交易|复市|午休)(?!价|量|明细|数据|记录)|(?:市场|[美港a]股|港交所|沪市|深市|加密|现在|比特币)(?:现在|目前|今天|此刻|还|仍然|是否|有没有|在|是|正在|正常|全天){0,5}(?:交易中|交易(?:吗|么|嘛|[?？]|$)|[开收]市|[开收]盘(?!价))/,
  ],
  ['focus', /半透明|恢复全城|取消聚焦|遮挡|看清.*楼|聚焦|挡住/],
  [
    'firstAnswer',
    /提前(?:检查|校验|核验)(?:模型|权重)|(?:模型|dottie|ai).{0,10}(?:第一次回答|首次回答|首答|冷启动|载入慢|回答慢|预读|预热|提前校验|提速)|(?:首次回答|第一次回答|首答).{0,8}(?:慢|时间|提速|等|稳定)/,
  ],
  [
    'plotControls',
    /(?:横屏|转屏|竖屏|逐根|逐点).{0,10}(?:看图|怎么看|k线|分时|图表|读图|选点)|(?:k线|分时|图表|看图).{0,8}(?:横屏|竖屏|转屏|放大|缩放|逐点|逐根|方向键|选日期)|(?:放大|缩放|平移|横过来).{0,5}(?:k线|分时图|图表)/,
  ],
  ['settings', /卡顿|掉帧|流畅|不流畅|轻量|画质|关.*动效|减少动效|显示设置|反转.*颜色|颜色.*反转/],
  ['assistant', /安装.*(?:模型|dottie)|本地模型|本机模型|ai解读|本机核对|怎么问你|操作索引/],
  [
    'install',
    /安装包|安装(?:应用|软件|程序|到)|(?:手机|安卓|android|iphone|ios|ipad|mac|电脑|windows|linux).*(?:安装|下载|启动|运行|升级)|(?:升级|安装|下载|启动).*(?:新版|程序|客户端|手机|marketverse)|xcode|apk|打不开.*(?:应用|软件|程序)/,
  ],
  [
    'backup',
    /备份|迁移|换(?:设备|手机|电脑)|转移.*城市|恢复.*(?:账本|城市|组合|数据|存档)|导出.*(?:城市|组合|存档|json)/,
  ],
  [
    'flow',
    /资金流|流入|流出|主力|主动买|主动卖|资金面|净额|净占比|行业资金|板块资金|资金去|钱去|资金|flow/,
  ],
  [
    'groupQuote',
    /多股查价|(?:粘贴|黏贴|贴入|复制|粘进|一次输入|批量输入).{0,9}(?:股票代码|证券代码|股号|股票查价|多只股票|几个代码|行代码|列代码|多个代码)|(?:股票代码|证券代码|多个代码).{0,6}(?:粘贴|黏贴|一起贴)|(?:多股|多只股票|几只股票|两只股票|[2-5]只股票).{0,5}(?:查价|取价|查报价|一起查|批量查)|(?:一次|一键|同时|批量|一起).{0,4}查(?:询)?(?:多只|几只|两只|[2-5]只|股票|行情|报价|价)|批量取价|ashareapi/,
  ],
  ['compare', /多股|对比|比较|谁涨|跑赢|相对表现|compare|vs\b/],
  ['watch', /自选|提醒|盯盘|监控|星标|收藏|预警|关注|到价|watch/],
  ['intraday', /分时|盘中|分钟|日内|均价|intraday/],
  [
    'chart',
    /k线|蜡烛|日k|周k|月k|日线|周线|月线|技术指标|布林|均线|成交量|ma(cd)?\b|rsi|boll|开高低收|k图|看图|图表|历史走势|走势/,
  ],
  ['heat', /热力|热图|色块|板块|哪些行业|大盘|全局|市场概览|heat/],
  ['replay', /回看|回放|时间轴|快照记录|建造过程|重播/],
  [
    'building',
    /多高|高度|高楼|大楼|楼高|建筑|(?:这栋|这座)楼(?:为什么|为啥|怎么|为何)(?:会|能)?(?:这么|那么)?(?:高|矮|变高|变矮|长高)|倒塌|风雨|光环|刻度|vwap|换手率|波动率|市值|楼顶|装修/,
  ],
  ['portfolio', /持仓|记账|组合|帝国|建城|建造|现金|盈亏|成本|流水|存档|csv/],
  ['camera', /键盘|平移|旋转|移动|视角|缩放|方向键|鼠标|漫游|wasd|镜头|相机|拍照|天气|拖动|拖拽/],
  [
    'feed',
    /断开|网络|加载|权限|连接|切换市场|真实|联网|数据源|延迟|模拟|实时|不更新|过期|刷新|行情源|没.*数据|没有报价|看不到|为什么.*空|汇率|授权/,
  ],
  ['table', /搜索|行情表|股票|排行|个股|龙头|查找|涨幅|跌幅|涨跌|成交额|代码|筛选|排序|选股/],
  ['start', /新手|开始|你是谁|你好|hello|hi\b|帮助|怎么用|介绍|能做|怎么玩|指引|入门|第一次/],
] as const
export type Topic = (typeof intents)[number][0]
export const topics: Record<Topic, string> = {
  start: '第一次怎么逛？',
  install: '手机和电脑怎么安装？',
  backup: '换设备前怎么备份城市？',
  landmarks: '去哪里看市值 500？',
  closeup: '怎么放大看楼顶？',
  street: '怎么把实景楼带回街区？',
  focus: '其他大楼挡住了怎么办？',
  settings: '画面卡顿怎么调？',
  assistant: '怎么用 AI 解读？',
  firstAnswer: 'Dottie 首次回答慢怎么办？',
  plotControls: '横屏怎么逐根看图？',
  table: '怎么找一只股票？',
  directory: '怎么查精选以外的股票？',
  groupQuote: '怎么一次查几只股票？',
  chart: '怎么看 K 线？',
  intraday: '分时为什么没线？',
  heat: '热力图怎么看？',
  flow: '行业资金从哪来？',
  compare: '怎么对比多只股票？',
  watch: '如何设置到价提醒？',
  feed: '如何看真实行情？',
  hours: '现在有哪些市场在交易？',
  hkStream: '港股现在是实时行情吗？',
  portfolio: '怎么开始建城？',
  replay: '如何回放建造过程？',
  building: '楼高代表什么？',
  camera: '怎样移动视角？',
  privacy: '持仓会被公开吗？',
  safety: '能替我选股吗？',
}
// A time question may put one market first. Do not infer a listing from
// a company name or change the selected stock, city or feed.
export function requestedClock(text: string): Market | undefined {
  const s = text.normalize('NFKC').toUpperCase().replace(/\s/g, '')
  if (/不要|不是|不想|别看|不问|除外/.test(s)) return
  const names: [Market, RegExp][] = [
    ['US', /美股|美国|纽约|纳斯达克|纽交所|NASDAQ|NYSE/],
    ['HK', /港股|香港|港交所/],
    ['CN', /A股|沪深|沪市|深市|北交所|上交所|深交所|大陆股市/],
    ['CRYPTO', /加密|比特币|数字资产|币圈|币市|BTC|ETH/],
  ]
  const matches = names.filter(([, pattern]) => pattern.test(s))
  if (matches.length === 1) return matches[0][0]
}

export function matchTopic(question: string) {
  const clean = question
    .normalize('NFKC')
    .replace(/[\s·_-]/g, '')
    .toLowerCase()
  const intent = intents.find(([, pattern]) => pattern.test(clean))?.[0]
  // Some indexed titles contain 行情 or 分时. Preserve safety and privacy
  // first, then keep explicit model questions out of market-data actions.
  if (intent !== 'safety' && intent !== 'privacy' && buildingQuestion(question)) return 'landmarks'
  return intent
}

// Offer an in-app explanation for navigation questions typed in the analysis tab.
// Do not capture requests to analyse data or silently switch financial context.
export function operationTopic(input: string) {
  const question = input.normalize('NFKC').replace(/\s/g, '').toLowerCase()
  if (
    /别|不要|不想|并非|不是|分析|解读一下|对不对|相较|前一|末根|首尾|几倍|多少|为什么.*涨|为什么.*跌/.test(
      question,
    )
  )
    return
  const help = matchTopic(question)
  if (help === 'landmarks' && buildingQuestion(question)) return help
  if (
    help === 'directory' &&
    /怎么|怎样|如何|在哪|去哪|找不到|搜不到|查不到|哪里|怎么办/.test(question)
  )
    return help
  if (
    (help === 'firstAnswer' || help === 'plotControls') &&
    !/价格|涨跌|持仓|成交量|比较|复盘|收益|市值/.test(question) &&
    /怎么|如何|怎样|能否|哪里|慢|提前校验/.test(question)
  )
    return help
  if (
    help === 'hours' &&
    !/涨跌|涨了|跌了|价格|价差|成交量|市值|收益|仓位|持仓|组合|比较|复盘|为何上涨/.test(question)
  )
    return 'hours'
  if (
    !/(本机核对(?:怎么|怎样|如何)用|港股(?:现在)?是实时行情吗|在哪|去哪里|哪儿|哪里|哪个按钮|(?:怎么|怎样|如何)(?:在(?:手机|电脑|安卓|android|mac|windows|iphone|linux)上?)?(?:按(?:楼|外观|建筑)找公司|看图找公司|按图找楼|放大看|看清楼顶|看清基座|把实景|把总部|把图鉴|粘贴|黏贴|贴入|复制|一次输入|批量输入|一次查|同时查|一起查|批量查|打开|进入|设置|开启|关掉|关闭|取消|导入|导出|备份|切换|找到|添加|调整|安装|升级|下载|使用|用本机核对|操作|旋转|移动视角|缩放|恢复全城|看市值(?:前)?500)|(?:能|可以).{0,6}(?:粘贴|黏贴|一起贴)吗|找不到|新手|操作指南|操作索引)/.test(
      question,
    )
  )
    return
  const topic = matchTopic(question)
  return topic && !['privacy', 'safety'].includes(topic) ? topic : undefined
}

// Resolve only explicit, unambiguous references in the current market.
// Do not look up the question remotely or treat it as a navigation URL.
export function mentionedQuote(question: string, rows: Quote[]) {
  const text = question.normalize('NFKC').toUpperCase()
  const tokens = new Set(text.match(/[A-Z0-9]+(?:[.-][A-Z0-9]+)*/g))
  const matches = rows.filter(
    (q) =>
      tokens.has(q.symbol.toUpperCase()) ||
      (/^[0-9]{4,6}\./.test(q.symbol) && tokens.has(q.symbol.split('.')[0])) ||
      (q.name.length >= 2 && /[\u3400-\u9fff]/.test(q.name) && text.includes(q.name.toUpperCase())),
  )
  return matches.length === 1 ? matches[0] : undefined
}

export function explain(topic: Topic | undefined, c: Context): Answer {
  const name = c.q?.symbol || '一只股票'
  const method = guideChart(c.q, c.real)
  const quote = c.q && !c.frozen
  const status: Answer['link'] = c.real ? ['status', '检查行情来源'] : ['help', '查看连接说明']
  const missing = c.frozen || (!quote && c.error)
  const warning = '这里没有可用的新报价。先检查连接或选择有报价的资产。旧报价只用于保留楼的位置。'
  if (
    (topic === 'chart' ||
      topic === 'intraday' ||
      (topic === 'plotControls' && method === 'reference')) &&
    !missing &&
    c.q
  ) {
    if (method === 'reference')
      return {
        text: (worldHistoryNotice(c.q) ?? '当前只有参考价。') + '请在行情表改选有同源历史的证券。',
        link: ['table', '打开行情表'],
        related: ['feed', 'table'],
      }
    if (method === 'daily' || method === 'public')
      return {
        text: dailyGuide(c.q),
        link: ['chart', '看日线'],
        related: ['feed', 'compare', 'table'],
      }
    if (method === 'session' && topic === 'chart')
      return {
        text: '这只证券当前没有同源日线。打开分时图，查看本次会话收到的报价。缺口没有补点，不能当成完整的一分钟成交。',
        link: ['intraday', '打开分时'],
        related: ['intraday', 'feed'],
      }
  }
  switch (topic) {
    case 'install':
      return {
        text: 'Windows 选 x64 安装包。Mac 在「关于本机」核对 Apple 芯片或 Intel，下载对应压缩包，解压后打开应用。Linux 选 x64 包。安卓用 APK。iPhone 预览需要在 Mac 上用 Xcode 个人签名，不能直接安装压缩包。升级前请导出城市备份。',
        related: ['backup', 'assistant', 'settings'],
      }
    case 'backup':
      return {
        text: '在「我的帝国」确认是自己的城市，点「导出城市 JSON」。把文件私下转到新设备，用「我的帝国」里的上传箭头打开。校验通过后会创建副本，原城市仍在。备份含有未加密的个人流水，请保存在私人目录。自选和显示偏好需要重新设置。',
        link: ['empire', '进入我的帝国'],
        related: ['privacy', 'install', 'replay'],
      }
    case 'closeup':
      return {
        text: '手机安装版查看真实行情时，选中一栋楼，点顶部「看特写」。也可以点开个股的「建筑图鉴」，或在「市值 500」选一栋楼，打开「图鉴」。点模型右上角的放大按钮，选「楼顶」「基座」或「俯看」。横向拖动可旋转，按 Home 回到正面全貌。特写不改变街区的造型和楼高。',
        link: ['landmarks', '参观市值 500'],
        related: ['landmarks', 'street', 'camera'],
      }
    case 'landmarks':
      return {
        text: '打开「市值 500」，按公司查看能跳过同一发行人的重复股类。点「建筑图册」里的放大镜，搜公司、建筑原型或 #排名。选图后回到对应街区。也可以直接问我「六角大楼是哪家公司的楼？」缩略图用统一楼高。在「全部造型」里选「双造型」，点一栋楼，手机上再点「图鉴」。试试在美股输入 NVDA，在「实景取材」和「业务意象」间切换。要把实景楼带回城市，请在「显示设置」打开「街区优先实景取材」。这里是历史榜单。点「查看真实行情」核对同一挂牌，点「返回市值 500」回到刚才的街区。',
        link: ['landmarks', '参观市值 500'],
        related: ['focus', 'building', 'table'],
      }
    case 'focus':
      return {
        text: phoneBuild
          ? '轻触一栋楼，周围楼体会淡到 50%。单指转动或双指缩放。点相机栏的复位键恢复全城。只有一栋楼时，收起行情卡可以看清楼顶。'
          : '在市场里点一栋楼，周围建筑会变成半透明。键盘按 Esc 或点「恢复全城」可以取消聚焦。拖动视角或缩放还能绕开眼前的建筑。',
        link: !c.empire && quote ? ['building', '聚焦当前建筑'] : ['desk', '回到市场'],
        related: ['camera', 'landmarks', 'settings'],
      }
    case 'street':
      return {
        text: '勾选下方的「街区优先实景取材」，双造型的楼就会换成实景版。取消勾选可恢复业务意象，楼高和持仓不变。你也可以从「显示设置」或个股的「建筑图鉴」更改。',
        link: ['settings', '打开显示设置'],
        related: ['landmarks', 'building', 'focus'],
      }
    case 'settings':
      return {
        text: '在「显示设置」里试试轻量模式，打开「移动时自适应分辨率」。需要更安静的画面，可以减少动效。切换显示方式不会改写持仓。',
        link: ['settings', '打开显示设置'],
        related: ['camera', 'focus'],
      }
    case 'firstAnswer':
      return {
        text: phoneBuild
          ? '手机的「本机核对」按行情逐项核对，不加载大模型。请先确认选中的证券和图表周期。桌面端的「AI 解读」才会使用另行安装的模型。'
          : '用 Intel Mac 的 0.6B 模型时，在「AI 解读」勾选「下次打开行情后提前校验模型」。下次会在首屏显示后读取约 660 MB，默认关闭。可以直接提问。未显示开关时可以先用「本机核对」查看数据，不用等模型。',
        related: ['assistant', 'settings'],
      }
    case 'plotControls':
      if (missing) return { text: warning, link: status, related: ['feed', 'table'] }
      return {
        text: '打开专业图表，横屏时右侧显示选中时点，底部是可见范围的日期或时间。向下滑到图表下面，用左右箭头逐点看，点「全部」恢复范围。电脑也可以点选图表后按方向键，按 End 回到末点。',
        link: method === 'session' ? ['intraday', '打开分时图'] : ['chart', '打开专业图表'],
        related: ['chart', 'intraday'],
      }
    case 'assistant':
      return {
        text: phoneBuild
          ? '操作向导离线可用。点「本机核对」，选好公司和周期，再问具体数据。手机上按规则逐项核对，不调用大模型。想要本地模型解读，可在桌面版安装。'
          : '操作向导可离线帮你找功能。到个股图表点「询问 Dottie」，确认证券和周期。想查涨跌或成交量，选「本机核对」，无需下载模型。想让模型帮你选重点，选「AI 解读」。只有主动勾选后才会结合组合。',
        related: ['privacy', 'chart', 'intraday'],
      }
    case 'start':
      if (phoneBuild && c.real && c.market !== 'CRYPTO')
        return {
          text: '先在「手机选股」查一只股票。打开它的日线，看清价格对应的交易日。选中楼体后，点行情卡上的「建筑」核对高度。',
          link: ['table', '打开手机选股'],
          related: ['chart', 'building', 'feed'],
        }
      return {
        text: '先用热力图找今天变化明显的行业。点色块里的股票，再点「查看行情」回到它的楼。打开专业 K 线查看历史，想继续跟踪就点星标。',
        link: ['heat', '从热力图出发'],
        related: ['chart', 'watch', 'portfolio'],
      }
    case 'directory': {
      const ready = c.real && !c.empire && c.market !== 'CRYPTO'
      const start = ready ? '' : '回到市场，选美股、港股或 A 股，再点「真实行情」。'
      return {
        text:
          start +
          (phoneBuild
            ? '先核对市场和代码。精选里找不到时，点「扩大搜索」，看清来源再读取目录。搜索词留在手机上。点「查日线」才把这只股票的代码发给 AShareAPI。价格按交易日期显示，不能当成实时成交。拖动日 K 下方的滑块可核对已收盘的行情。'
            : '在行情表里清除筛选，输入交易所代码。找到挂牌后再查报价。若未找到，核对交易所、股份类别和是否更名。手机安装版的精选列表还能点「扩大搜索」，按需读取公开目录。'),
        link: ready ? ['table', phoneBuild ? '打开手机选股' : '打开行情表'] : undefined,
        related: ['table', 'feed', 'privacy'],
      }
    }
    case 'groupQuote': {
      const ready = c.real && !c.empire && c.market !== 'CRYPTO'
      return {
        text:
          (ready ? '' : '回到市场，选择美股、港股或 A 股，切到「真实行情」。') +
          '在「' +
          (phoneBuild ? '手机选股' : '行情表') +
          '」点「多股查价」，选同一市场的 2 至 5 只股票。可逐只勾选，也可用逗号、空格或换行分隔，粘贴股票代码。本机核对公司和币种后点「添加」，再点「查询」才会把代码发给 AShareAPI。每分钟最多两次，返回可能延迟的日线。免费源盘中约 5 分钟更新，多股会共用每日条数。缺价时看这一行的原因。',
        link: ready ? ['table', phoneBuild ? '打开手机选股' : '打开行情表'] : undefined,
        related: ['compare', 'feed', 'table'],
      }
    }
    case 'table':
      return {
        text: phoneBuild
          ? '点顶部的放大镜，输入公司名称或代码。联网后在行情表点「查报价」，核验通过可回到那栋楼。找不到时先核对市场，再点「扩大搜索」看更多股票。'
          : '在首页按 /，输入代码或公司名。也可以在行情表里点击列名排序，点一行就能定位到那栋楼。表格沿用首页行业筛选，想看更多标的可打开全市场版图。',
        link: ['table', '打开行情表'],
        related: ['groupQuote', 'directory', 'watch'],
      }
    case 'chart':
      return missing
        ? { text: warning, link: status, related: ['feed', 'table'] }
        : {
            text:
              (c.real
                ? '先点「加载日线」。只有收盘价时显示收盘线，缺少的开盘、最高、最低价不会补造。'
                : '先看一根日 K，实体两端是开盘和收盘，影线分别到最高和最低价。') +
              ' 选日、周或月查看不同周期，悬停或聚焦图表后按左右键读数。MA 是移动平均线，BOLL 是布林带。下方可切换成交量、MACD 或 RSI。',
            link: ['chart', '打开专业图表'],
            related: ['intraday', 'compare', 'feed'],
          }
    case 'intraday':
      return missing
        ? { text: warning, link: status, related: ['feed', 'chart'] }
        : {
            text: !c.real
              ? '模拟分时从演示行情生成。打开分时后，可用左右方向键逐点查看价格和均价。真实模式需要同一市场日的有效采样。'
              : c.q && hkVendorFor(c.q) === 'live'
                ? '港股试点只显示可核实的成交。没有新成交时不补点，缺口不能当成零成交或完整分钟。'
                : '分时只连同一天取得的价格。至少要有两个不同时间点。' +
                  (c.q?.mode === 'delayed'
                    ? '这是延迟快照，等待下一次有效刷新。'
                    : '等候下一分钟报价。休市或断线期间不会补点。'),
            link: ['intraday', '打开分时'],
            related: ['feed', 'chart'],
          }
    case 'heat':
      return {
        text: '先看颜色辨涨跌，色阶越深，变化越大。面积可按市值或等权展示，缺少市值时用等权查看。点行业名放大，再从下方查看个股。颜色跟随「显示设置」。',
        link: ['heat', '打开市场热力图'],
        related: ['flow', 'table', 'compare'],
      }
    case 'flow':
      return {
        text: '净额等于主动买入额减去主动卖出额。先下载示例 CSV 看格式，再导入你有权使用的同市场明细，按日期查看行业。首页涨跌和成交量无法推算资金方向。导入只在本页保留，刷新后清空。',
        link: ['flow', '查看行业资金流向'],
        related: ['heat', 'compare'],
      }
    case 'compare':
      if (method === 'public')
        return {
          text: '先在同一市场查至少两只股票，再打开对比。图上只用共同的已结束交易日，以第一个共同收盘价为起点，不比较盘中参考价。来源没有说明复权口径，拆股和分红可能影响结果。',
          link: ['compare', '开始多股对比'],
          related: ['table', 'feed', 'chart'],
        }
      return {
        text:
          '用「添加对比证券」选同一市场的标的。曲线从共同起点的 0% 出发，拖动时间游标读出同一时刻的变化。' +
          (c.real
            ? '共同采样不足时，等新报价或在来源支持时加载历史。'
            : '可以先比较近一个月的走势。'),
        link: ['compare', '开始多股对比'],
        related: ['chart', 'watch'],
      }
    case 'watch':
      return {
        text:
          (c.stars ? '你已关注 ' + c.stars + ' 项。' : '先在个股详情或行情表点亮星标。') +
          ' 在「自选监控」点铃铛，按原币设置价格上限、下限或涨跌幅。收到新报价并越过门槛时才会提醒。关掉页面就停止监控。' +
          ' 换市场后仍能从列表按原代码核对股票。缺价时打开该股行情表，手动查报价。' +
          (!c.real ? ' 回到首页点击「模拟行情」可以播放价格变化。' : ''),
        link: ['watch', '设置自选提醒'],
        related: ['feed', 'table'],
      }
    case 'hkStream': {
      if (phoneBuild)
        return {
          text: '手机港股按需查询日线，盘中参考可能延迟。手机没有逐笔推送。要检验单笔成交，请在桌面版查看「行情与外汇」里的来源和时间。',
          related: ['feed', 'table', 'intraday'],
        }
      const current =
        c.real && c.market === 'HK' && !c.frozen && c.q?.market === 'HK' ? c.q : undefined
      const vendor = current && hkVendorFor(current)
      const first = !c.real
        ? '现在是模拟行情。'
        : c.market !== 'HK'
          ? '请先切到港股，核对选中柜台的来源和成交时间。'
          : !current
            ? '当前没有选中可核实的港股报价。'
            : vendor === 'live'
              ? current.symbol +
                ' 显示本次会话收到的港元成交。只看这笔不能确认全部成交，也不能推算分钟成交量。'
              : vendor === 'tushare'
                ? current.symbol + ' 采用 Tushare 日终收盘。'
                : vendor === 'eodhd'
                  ? current.symbol + ' 采用 EODHD 延迟报价。'
                  : current.symbol + ' 来自另一条报价路径。请看它自己的来源和日期。'
      const next =
        c.hkVendor === 'live' && c.real
          ? '已选择港股推送试点。请在「行情与外汇」核对连接、权限和收到的标的。连接成功不代表已有成交。'
          : '查看实时成交需要本人已有权限。桌面试点支持本机富途 OpenD 和五只港元股票，默认关闭。普通日线和延迟快照不会补成实时成交。'
      return { text: first + next, link: status, related: ['feed', 'intraday', 'privacy'] }
    }
    case 'hours':
      return {
        text: '想知道价格为什么没变？再看股票旁的报价来源和时间。开市后也可能只有延迟报价。',
        link: c.real ? status : undefined,
        related: ['feed', 'hkStream', 'intraday'],
      }
    case 'feed':
      if (phoneBuild)
        return {
          text: '点「真实行情」后会读取欧洲央行参考汇率。点「查报价」或确认「多股查价」才发送所选股票代码，每分钟最多查两次。手机日线只有交易日期，免费源盘中约 5 分钟更新，数据可能延迟。加密资产使用 Kraken 美元现货，离开市场后断开。',
          link: c.real && c.market !== 'CRYPTO' ? ['table', '打开手机选股'] : status,
          related: ['table', 'privacy'],
        }
      return {
        text: !c.real
          ? '当前是离线模拟。关闭向导，在首页选好市场，再点「真实行情」才会联网。查看个股旁的来源和时间，实时、延迟和日终数据的更新频率不同。'
          : (c.error || (c.frozen ? '当前证券缺少新报价。' : '先看个股价格下方的来源和时间。')) +
            ' 打开「行情与外汇」查看连接状态与可用刷新方式。密钥请只填在本机配置里。',
        link: status,
        related:
          c.market === 'HK'
            ? ['hkStream', 'hours', 'intraday', 'privacy']
            : ['hours', 'intraday', 'privacy'],
      }
    case 'portfolio':
      return {
        text:
          '先打开「我的帝国」，核对当前存档和币种，再记录持仓。你也可以回到 ' +
          name +
          ' 的详情，点「添加至持仓」。记录只改变本机账本，不会发出交易指令。',
        link: ['empire', '进入我的帝国'],
        related: ['replay', 'building', 'privacy'],
      }
    case 'replay':
      return {
        text: '在「我的帝国」里打开「城市回放」，拉动时间轴看每次记录后的城市。流水按成本和现金重建，想记住当时的估值和布局就保存快照。',
        link: ['empire', '进入我的帝国'],
        related: ['portfolio', 'building'],
      }
    case 'building':
      return {
        text: c.empire
          ? '个人城市按持仓的美元估值分级。楼体缩小可能是价格下跌，也可能是仓位减少，先对照自己的流水。'
          : c.guideBasis === 'cap' && !c.real
            ? '现在按市值查看体量。同一市场内，市值越大，楼通常越高。要看价格怎么改变楼高，在筛选里切回「按价格」。'
            : (c.guideBasis === 'long'
                ? '长期成长把价格变化平滑地映射到楼高。'
                : '短期价格按可比价相对起点的变化调整楼高。') +
              '起始体量参考基准市值。光环表示波动，青色刻度表示换手率。楼高不能直接当成投资回报或风险评级。',
        link: ['legend', '打开建筑图例'],
        related: ['replay', 'camera'],
      }
    case 'camera':
      return {
        text: '关闭面板后，用方向键、WASD 或鼠标拖动平移，Shift 加拖动旋转，滚轮缩放。触屏用单指旋转、双指缩放。迷路时点「复位视角」。天气和拍照在场景工具栏。',
        link: ['help', '查看操作指南'],
        related: ['building', 'replay'],
      }
    case 'privacy':
      return {
        text: '账本、自选和提醒保存在本机。联网行情会向对应来源请求市场数据，城市分享须自己发起。分享前请检查外观预览。请勿把密码、密钥或账户信息输入向导。',
        related: ['feed', 'watch'],
      }
    case 'safety':
      return {
        text: '我可以带你核对报价、看走势和比较风险，不提供买卖建议，也不能替你下单。先确认当前是模拟还是真实行情，再比较同一段时间的变化。',
        link: ['compare', '比较历史走势'],
        related: ['chart', 'feed'],
      }
    default:
      return {
        text: '我还没找到对应的操作。可以问我「怎么设置到价提醒」「分时为什么没线」，或从下面选一个主题。',
        link: ['help', '查看操作指南'],
        related: ['start', 'watch', 'intraday', 'flow', 'replay'],
      }
  }
}
