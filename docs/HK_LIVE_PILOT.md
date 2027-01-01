# 港股成交推送试点

**可选的富途 OpenD 试点默认关闭。** 已实现本机接入，尚未用有权限的真实会话验收。只显示核实后的最新自动对盘成交。不能证明收齐成交、撤销与修订，不生成分钟量、VWAP 或跨源日线。完整交易日观察仍为 0/10。

默认行情和恢复原有来源的操作见[精选股票行情](EQUITIES.md)。全市场目录、日终参考价和单股查询另见[版图亚洲市场](WORLD_ASIA.md)。

## 为什么值得验证

| 待验证的使用场景 | 需要的证据 | 当前情况 |
| --- | --- | --- |
| 用户盘中选中腾讯控股，想知道哪一笔新成交改变了楼高 | 同一柜台的成交时间、价格、网关收件时间和楼高目标更新时间 | 产品假设，尚无真实试用反馈 |
| 用户在两次延迟快照之间判断街景为何变热闹 | 可核实的连续成交、完整分钟股数以及同口径的历史样本 | 产品假设，试点不从日累计量反推分钟量 |
| 用户希望在午休、断线或停牌时区分无成交和数据中断 | 分段订阅、确认、拒绝、心跳、缺口与恢复证据 | 产品假设，已设计合成故障演练 |

公开参考价缺失说明该报价仍需核实。它本身不能证明有逐笔推送需求。未开展访谈，未为本项目开通或订购任何新服务。

## 本机使用富途 OpenD

1. 先核对[行情权限](https://openapi.futunn.com/futu-api-doc/intro/authority.html)和本人私用范围。仅在已有适用的免费实时权限时继续。本人在[官方 OpenD](https://openapi.futunn.com/futu-api-doc/quick/opend-base.html) 登录并完成必要的问卷和协议。保留本机回环访问限制，不为此关闭加密或开放外部端口。程序只连接 `127.0.0.1:11111`，不支持强制加密会话。没有适用权限时保留原来源。
2. 运行 `pnpm setup:feeds`，输入 `O`，确认范围后输入 `Y`，再重启。手动配置时将 `.env` 的 `MARKETVERSE_HK_LIVE` 和 `MARKETVERSE_HK_OPEND` 都设为 `true`，`MARKETVERSE_HK_EODHD` 设为 `false`，`HK_LIVE_API_KEY` 留空。OpenD 适配器无需登录密码、交易密码或 API 密钥。
3. 连续交易时段用菜单 `L` 或 `pnpm verify:feeds --only=hk-live` 短检。先核实登录、交易时段、权限、免责声明、至少 5 个剩余名额和五只正股身份，订阅后回查本连接。15 秒内 5 只都确认且至少一只有新成交，短检才通过。[断开后名额释放可能延迟](https://openapi.futunn.com/futu-api-doc/quote/sub.html)，请避免并行启动多个实例。
4. 等待名额恢复。进入“港股 → 真实行情”，点击行情状态查看来源、数量和时间。也可以单独运行 `pnpm exec tsx apps/gateway/src/hkPilot.ts --observe`，在同一连续交易段观察 60 秒。摘要中 `dayEvidence` 为假。观察失败不填入历史报价。
5. 退出时用菜单 `O`，输入 `E` 或 `T` 选回原来源后重启。也可同时关闭两个试点开关，恢复原来的延迟来源。

协议依据为[官方协议说明](https://openapi.futunn.com/futu-api-doc/ftapi/protocol.html)、[逐笔推送](https://openapi.futunn.com/futu-api-doc/quote/update-ticker.html)和 [SDK 10.14.7408](https://pypi.org/project/futu-api/10.14.7408/)。只读请求不含登录、交易、持仓、解锁或购买操作。柜台代码为 00700、09988、00005、01299、01211，拒绝别名和人民币柜台。首批缓存、超过 5 秒、时间不一致或类型不符的成交不能作为当前报价。协议回放不能证明账户权限。

### 查看每个柜台的成交状态

在桌面端使用已配置的 OpenD，点行情状态，展开「逐只核对港元柜台」。五个柜台按固定顺序显示。列表只读已核准的当前来源，不发起额外订阅。价格旁标出香港时间。

- 连续交易时段内，未收到可采用的成交显示「等待成交」。若本时段已有的报价从完整快照中消失，显示「报价已撤下」。不能据此认定交易所撤单或停牌。
- 午休、休市、竞价和无法确认连续交易的时段不会显示上一时段价格。首次读取返回空清单时，会注明「未订阅」。
- 断线、授权异常或未提供五个柜台完整身份时不展示这份清单。延迟数据不进入本清单。

## 其他来源和完整逐笔权限核查

| 来源及正式资料 | 可确认范围 | 上线前的缺口 |
| --- | --- | --- |
| [Tushare 港股日线](https://tushare.pro/document/2?doc_id=192) | `hk_daily` 提供日终数据，须核对相应权限 | 日线授权不能作为港元柜台实时成交授权 |
| [EODHD WebSocket 产品说明](https://eodhd.com/financial-apis/new-real-time-data-api-websockets) | 说明列举美股、欧洲股票、外汇和加密资产 | 现有精选港股延迟查询和历史日线不能证明该账户可订阅港股逐笔。五个柜台均待核实 |
| [Finnhub 成交推送](https://finnhub.io/docs/api/websocket-trades) | 项目现有实测范围限美股 | 五个港元柜台的证券代码、覆盖范围与账户权限待核实 |
| [港交所实时数据产品](https://www.hkex.com.hk/Services/Market-Data-Services/Real-Time-Data-Services/Overview/Real_time-Datafeeds?sc_lang=en) | 仅供区分数据产品和覆盖级别 | 产品目录不能充当个人订阅合同、转发许可或存储许可 |

四项资料的本次核查日期均为 2026 年 12 月 25 日。未取得可确认下列完整条件的合同或供应商书面授权。任一条件不明时保持完整分钟能力禁用，不增加付费，也不通过延迟行情猜测实时成交。

2026 年 12 月 31 日（香港时间）补查 QOS、港交所面向企业的试用、Saxo 和 Massive，均为文档核查，不作为账户实测或新增覆盖率。

同日查看了[币安香港股票 WebSocket 文档](https://developers.binance.info/en/docs/products/hk-stocks/websocket-streams-general-info)。列出的一级数据为报价、价格和 K 线，香港市场实时行情需登录授权。十档深度的资格限制另列。登录后的价格变化、订单簿和用户本人的成交回报都不能作为全市场逐笔成交与更正记录。未配置此来源，未开立证券账户。

另查华盛的[获取实时逐笔](https://quant-open.hstong.com/api-docs/market-interface/market-get/get-realtime-tick-by-tick.html)与[逐笔推送](https://quant-open.hstong.com/api-docs/market-interface/market-push/push-tick-by-tick.html)。[权限说明](https://quant-open.hstong.com/api-docs/introduction/permission-description.html)要求当前登录账户有对应的行情权限。未取得五个试点柜台的免费授权与完整性证据，目前只记录为备选，未登录或订购。

2026 年 12 月 30 日补查长桥。其[定价说明](https://open.longbridge.com/zh-CN/pricing)列出港股一档推广免费，[行情概览](https://open.longbridge.com/zh-CN/docs/quote/overview)却将基础港股行情列为约 15 分钟延迟且不推送，把实时推送列在单独的行情权限下。[模拟账户说明](https://open.longbridge.com/zh-CN/docs/qa/general)区分账户地区，行情权限仍取决于应用授权。仅凭推广页、模拟账户或[推送消息格式](https://open.longbridge.com/zh-CN/docs/quote/push/trade)无法确认当前用户有五只港股的免费实时逐笔权限。未开通交易账户，未订购行情，未启用这个来源。
同日也核对了以下不要求项目先行付费的入口，暂未找到可用当前账户验证五只港股的第二条免费逐笔路径。

| 来源 | 已核对的免费范围 | 为什么不能计入本次逐笔验收 |
| --- | --- | --- |
| [微牛香港](https://developer.webull.hk/apis/zh-hant/docs/market-data-api/overview/) | 行情概览列出港股一档免费 | [测试账户](https://developer.webull.hk/apis/zh-hant/docs/market-data-api/getting-started/)仅开放 AAPL。[进阶报价](https://developer.webull.hk/apis/zh-hant/docs/market-data-api/subscribe-quotes/)含逐笔，应用与接口权限分开。无当前用户港股逐笔授权证明 |
| [AShareAPI](https://ashareapi.com/docs/endpoints/quote/) | 每组最多五个股票代码，已用港股试点五个柜台实查日线 | 仅显示日期，不能还原同一交易日内的每一笔成交或供应商时延 |
| [Interactive Brokers](https://www.interactivebrokers.com/docs/market-data/tws-data-vs-api-data) | TWS 内可见的行情与程序接口权限分开 | 无法据此确认 API 免费覆盖五个港股柜台 |
| [TickDB](https://tickdb.ai/pricing) | 7 天试用，只含指定证券的报价和 K 线，可并发订阅 5 个代码 | 逐笔成交列在付费档。5 个订阅名额不能证明包含指定的 5 家公司和连续逐笔 |
| [OpenD 登录和行情权限](https://openapi.moomoo.com/moomoo-api-doc/en/intro/authority.html) | 可用已有富途或 moomoo 登录，无需先开交易账户。首次接入须完成对应问卷和协议 | 应用权限与 API 权限分开核对。当前没有可用的已授权会话，不能把登录成功或剩余名额当成五只港股实时逐笔授权 |
| [港交所 BMP](https://www.hkex.com.hk/-/media/HKEX-Market/Services/Market-Data-Services/Real-Time-Data-Services/Data-Licensing/Licence-Agreements-Guiding-Notes-Vendor-Licence/Guiding-Notes/Guiding-Notes-on-Basic-Market-Prices-Service_eng.pdf?la=en#page=3) | 可按具体产品查看基本报价 | 价格快照缺少连续的逐笔和完整分钟数据 |
| [老虎证券](https://docs.itigerup.com/docs/permission) | 港股 BMP 可按次手动刷新 | 不提供连续逐笔。历史数据和订阅数量额度不能证明实时权限 |
| [AllTick](https://alltick.co/blog/hk-stock-data-api) | 免费档供支持的示例产品联调 | [方案说明](https://alltick.co/blog/how-to-choose-the-right-alltick-plan)将逐笔更新列入付费扩展，尚无五只股票的免费连续推送证据 |
| [iTick 免费计划](https://itick.org/zh-cn/pricing) | 热门股票，单条连接最多订阅 3 个代码，[每 7 天需联系续期](https://docs.itick.org/zh-cn/faq/renewal) | [免费与付费比较](https://itick.org/free-market-data-api)将逐笔列为付费内容。三只的上限也无法同时覆盖五只 |
| [Twelve Data](https://support.twelvedata.com/en/articles/12682324-end-of-day-eod-pricing-market-data) | XHKG 列在收盘行情的覆盖清单 | 这项记录只证明日末价格覆盖，不能证明免费完整逐笔推送 |
| [NOAH](https://securities-open-api.noahgroup.com/index-mcp.html) | 文档列出经 OAuth 授权的只读逐笔查询，包含序号、时间与数量 | 尚无本机授权和连续订阅证据。一次成交查询不足以证明无遗漏 |
| [QOS 套餐说明](https://qos.hk/) | 七天试用可选三个品种，每分钟五次批量请求，含最新成交价 | 五个柜台无法同时接入。最新价、盘口和 K 线也不能证明每笔成交与更正齐全 |
| [港交所 OMD 试用说明](https://www.hkex.com.hk/-/media/HKEX-Market/Services/Market-Data-Services/Real-Time-Data-Services/Data-Licensing/Market-Data-Vendor-Licence/Licence-Agreements_Guiding-Notes/Guiding-Notes/Guiding-Note-on-Free-Trial-Programme-and-product-description-%28v202211%29.pdf#page=1) | 条款列出新企业客户内部试用实时 FullTick 的程序 | 需事前批准和使用协议，另有接入安排。个人使用不能沿用企业试用资格 |
| [Saxo OpenAPI](https://www.developer.saxo/openapi/learn/core-business-concepts) | 文档说明免费实时价格适用于外汇和债券 | 交易所产品需要相应行情订阅，不开通付费方案 |
| [Massive 国际覆盖范围](https://massive.com/knowledge-base/article/does-massive-offer-international-data) | 股票行情覆盖美国交易所与美国场外市场 | 即使是同一家公司的美国存托凭证，也不能替代香港柜台逐笔成交 |
| [InfoWay 试用清单](https://docs.infoway.io/getting-started/api-limitation/free-plan) | [试用档](https://infoway.io/hk/pricing)允许 10 个并发订阅，但港股只列出腾讯和盈富基金 | 五个目标只覆盖腾讯。账户上限不等于可选名单，不能以另一只基金替代其余四个柜台。未申请试用 |
| [BIT Securities 行情权限](https://securities.bit.com/docs/quote/overview) | 基础港股行情不含实时推送 | [快照页面](https://securities.bit.com/docs/quote/stocks/quote)的级别描述不同，无法据此确认免费的推送权。未购买订阅 |
| [咕咕数据接口](https://www.gugudata.com/api/details/stockhkrealtime) | 购买前可预览响应结构 | 正式密钥需付费。快照中的累计成交量也不足以证明连续成交 |
| [Tick Data 港股](https://www.tickdata.com/equity-data/hong-kong-equities) | 逐笔历史记录和分钟文件 | 未确认免费实时接入及本次五个柜台的完整推送权限 |

12 月 31 日又核对了四种接口，没有申请付费服务。

| 来源 | 可查到的能力 | 验收决定 |
| --- | --- | --- |
| [Marketstack 接口问答](https://marketstack.com/faq) | 提供按次拉取的 REST 接口。供应商明确说明没有 WebSocket 或连续推送接口。 | 即使能轮询到新价格，仍不能证明两次拉取之间的每笔成交。 |
| [Finage 股票行情](https://finage.co.uk/product/stocks) | 提供试用及双向报价推送。说明中列出场外交易、流动性提供商等数据来源，与交易所成交记录不能直接等同。 | 未核实香港挂牌的完整逐笔、盘中修正和可核对的分钟股数。 |
| [Financial Modeling Prep 订阅范围](https://site.financialmodelingprep.com/developer/docs/pricing) | 免费档说明列出日终历史和参考信息，全球覆盖单列在收费方案中。 | 不能仅凭免费请求次数确认港股实时成交权限。 |
| [阿里云港股云行情](https://help.aliyun.com/zh/cloudquotation/product-overview/description-of-cloudquotation-for-hkex) | 有实时成交产品。[计费规则](https://help.aliyun.com/zh/cloudquotation/product-overview/pricing-of-cloudquotation-for-hkex)包含基础费并按月申报终端使用量。 | 属于后付费服务，不开通。 |

2027 年 1 月 1 日（香港时间）另查两家提供逐笔接口的券商。

- [盈立证券行情推送](https://api-doc.usmart.sg/zh-cn/quote-push.html)有逐笔订阅。[开放条件](https://api-doc.usmart.sg/zh-cn/)要求已开户且在该券商持有资产。无法以当前的行情账户直接核实五个柜台。
- [致富证券的推送协议](https://documents.chiefgroup.com.hk/open-link/ws/)列有港股逐笔。[申请流程](https://documents.chiefgroup.com.hk/open-link/)需要证券账户、风险测评、联系客户经理和量化交易权限。本项目只需行情，未申请该权限。

这两项仅核对官方文档，未开户、入金、申请交易权限或订购服务。未找到能用当前免费行情账户独立核对五个柜台成交、更正和撤销的证据，实际观察计数不变。

2027 年 1 月 1 日（香港时间）补查三项公开说明。下列核查均未发起开户、转账、订购或数据试用。

| 来源 | 公开说明可以确认的范围 | 尚缺证据或不可用原因 |
| --- | --- | --- |
| [盈立证券](https://api-doc.usmart8.com/zh-hk/) | [功能说明](https://api-doc.usmart8.com/zh-hk/function.html)列有逐笔查询和行情推送。 | 须在该券商有已开户且持有资产的账户，另需申请和签署协议。不能作为任意安装用户可用的免费渠道。 |
| [LSEG 香港交易所股票](https://www.lseg.com/en/data-catalogue/equities/pricing/equities-the-stock-exchange-of-hong-kong-limited-sehk) | 目录包含连续行情、交易记录与交易场所标识。 | 这份目录未给出上述五只股票的免费个人逐笔授权、订阅额度和纠错约定。 |
| [dxFeed 亚太地区](https://dxfeed.com/coverage/apac/) | 列有香港等地的指数。 | 指数数据不能核实单一港元柜台的每笔成交。 |

[港交所行情问答](https://www.hkex.com.hk/Global/Exchange/FAQ/Market-Data/Getting-Market-Data?sc_lang=en)另列出 OMD 恢复范围。取得最新市场快照不能证明补回中断期间的所有成交。试点仍保留缺口，不以累计量之差补制逐笔或完整分钟。

### 免费交易日数据与实盘试点分开验收

2026 年 12 月 31 日另查港交所 [《免费试用单位指引》第 3 条](https://www.hkex.com.hk/-/media/HKEX-Market/Services/Market-Data-Services/Real-Time-Data-Services/Data-Licensing_/HKEX_IS-Guiding-Note/Guiding-Note-on-Free-Trial-Unit-%28v202501%29.pdf#page=1)。获批供应商在指定设备或独立账户上提供的按月连续访问，适用试用期最多 30 天。该指引明确排除数据流服务。用户在网页上看到实时价格，不代表有权把逐笔推送交给程序处理。还需逐一核对供应商的免费 API 权限、交易所许可、五个柜台、成交撤销和更正能力。

2026 年 12 月 31 日半日市，在桌面浏览器载入手机端生产资源。香港时间 11 时 41 分使用 [4f98532](https://github.com/Joruno-c/MarketVerse/commit/4f985321af77ee6f491ec53a46ca4e58437506d5)，12 时 25 分使用 [ce848c8](https://github.com/Joruno-c/MarketVerse/commit/ce848c843cb6af8843e5c264c0664617e675ac92)。各向 AShareAPI 发送一次五股查询，复用当次响应检查本表的五个港元柜台。

- 盘中五张报价卡均保留 12 月 31 日参考价，已完成日 K 各 29 根，截至 12 月 30 日。收市后五张卡均显示日线参考，各 30 根，截至 12 月 31 日。
- 用图表的逐点读数逐根比较交易日与开高低收。两次合计 295 根、1,180 项价格均与各自响应按界面精度一致。Dottie 本机规则逐只复核最近两日的收盘与方向。在缺乏成交量单位证明时，不画量柱，也不回答放量或缩量。
- 这里比较的是同一份响应与界面，仅确认交易日参考处理。上游未返回逐笔时刻和序列，不合成交易时间，不计入下表的实盘单元。

本机只读取已获授权的行情，不会自动开户或代签协议。确认有合适的只读权限后，仍须核对以下各项。

| 核查项 | 供应商与账户需提供的证据 | 本机边界 |
| --- | --- | --- |
| 证券和权限 | HKEX、股票类别、HKD 柜台、五个挂牌的精确代码、逐笔权限和覆盖级别 | 仅接受固定清单，拒绝人民币柜台、去零别名及跨市场代码 |
| 时间与交易日 | 时间戳基准、精度、时区、迟到窗口、交易日和异常休市通知 | 统一为 UTC 毫秒，以香港本地交易日划分。未知日停用成交推断 |
| 数量及完整性 | 股数或手数、该柜台的生效手数表、是否覆盖完整成交、修订及撤销语义 | 缺有效手数表时可保留可信价格，数量未知。未证明完整覆盖不封存分钟 |
| 连续性与额度 | 订阅确认、心跳间隔、并发上限、计费单位、限流重试、重订和退订协议 | 只做单连接多柜台的本地演练。真实额度、连接许可和心跳参数均待核实 |
| 使用及历史范围 | 私人显示、可否合成分钟、历史权限、保存周期及跨设备限制 | 仅本机回环。无同源日线，不复用其他来源的分钟或历史。未获留存许可不写港股分钟归档 |

## 试点清单和十个实盘观察单元

以精选列表中的腾讯控股为首个核验对象。表内代码来自内置目录，富途代码映射见上文，实际订阅资格待核实。每个观察单元必须覆盖一个完整交易日。实盘日期尚未选定，下表两列均保留待验。

| 回放序号 | 股票 | 唯一柜台 ID | 实盘第 1 日 | 实盘第 2 日 |
| --- | --- | --- | --- | --- |
| 1 | 腾讯控股 | `HKEX:stock:0700.HK:HKD` | 待验 | 待验 |
| 2 | 阿里巴巴 | `HKEX:stock:9988.HK:HKD` | 待验 | 待验 |
| 3 | 汇丰控股 | `HKEX:stock:0005.HK:HKD` | 待验 | 待验 |
| 4 | 友邦保险 | `HKEX:stock:1299.HK:HKD` | 待验 | 待验 |
| 5 | 比亚迪股份 | `HKEX:stock:1211.HK:HKD` | 待验 | 待验 |

十格的权限、订阅、有效成交、分钟核对、来源、前台延迟、异常和额度均缺真实证据。补测时为每格记录香港本地日期、观察起止时间和失败原因。有成交的柜台每天至少核对一个完整分钟。无成交时保留订阅和连接证据，缺少核对样本的单元不得通过。发生缺口后另约完整交易日复测，不拼接相邻交易日。

## 内部事件约定

这些字段属于 [HkLive 的注入接口](../packages/market-engine/src/server/hkLive.ts)。富途只使用部分字段，完整成交覆盖仍待核实。

| 内部字段 | 验证与使用 |
| --- | --- |
| `type` | 区分订阅确认、权限拒绝、心跳、成交、断开、限流、更正和撤销。收到心跳或确认不增加成交计数 |
| `symbol`、`market`、`kind`、`currency` | 精确匹配股票代码、HK、stock、HKD，再映射到上表 ID |
| `time`、`price`、`tradeId` | UTC 毫秒、有限正价、成交标识。相同标识重放不加量，迟到记录可修订原分钟量，不能把旧价写回当前报价 |
| `size`、`unit`、`lot` | 单笔股数，或由已核实的每手股数换算。手数资料来自只读柜台配置，禁止自行假定每手股数 |
| `complete` | 经证明可完整覆盖成交时才可设为真。分钟标识固定为 `HK · 授权成交:1m`，原始股数口径为 `shares` 和 `raw` |
| `receivedAtMs`、`generation`、`seq` | 本机诊断生成的收件毫秒、订阅代次和按柜台递增的采纳序号。用于关联有效报价，禁止写入组合与外部日志 |
| `retryAfterMs` | 本地退避下限。合成测试采用 15 秒心跳阈值、首次 3 秒指数退避和 25 秒空闲释放，均为测试策略，真实参数待核实 |

连续交易按项目日历判断。普通交易日分上午和下午两段，半日市按实际收市时点截止。午休、竞价、随机收市区间均不补成交。订阅当下的不完整分钟及断线缺口不进入分钟量。整分钟结束后再等待 2 秒。成交时间和收件时间必须在同一连续交易时段，午休及收市后不再用上一时段的成交充当现价。

**撤销与更正如何处理**

- 合成接口以原成交的柜台、香港交易日和 `tradeId` 识别一次成交，修订帧的 `time` 指原成交时间。协议未核对前不猜测供应商是否沿用标识。修订和撤销都会作废相关分钟，重建窗口以外的同段修订会中断滚动样本。
- 撤到当前一笔，立即移除该柜台的现价。不同标识的旧价和同一毫秒的后到记录不能接替它。只有时间更晚且标识有效的新成交才能恢复报价。随后仍在封存窗口内的作废分钟会标记 `invalidMinute`，不填零或还原已撤股数。
- 同日重订、跨分钟或午后重放相同失效标识都不能恢复报价。失效记录分柜台在适配器内存中保存至下一交易日，最多 65,536 条，超出后当日停用该柜台。重启进程不保留记录，正式接入前须确认供应商重放边界及序列恢复协议。
- 网关每次返回所有有效柜台。成功快照省略某柜台时，浏览器立即清除该柜台的旧价、冻结高度和分时基准。全部为空时面板显示“等待成交”。网络断开时仍保留既有断线提示和仅供绘制的高度。两者都不使用旧价估值。

## 无需授权的离线复核

在项目根目录按顺序执行。最后一条只在本机测试服务端口 5176 空闲时运行，避免与其他端到端测试或性能测试并行。

```sh
pnpm exec vitest run packages/market-engine/src/server/hkLive.test.ts packages/market-engine/src/server/minutes.test.ts packages/market-engine/src/activity.test.ts packages/market-engine/src/server/world/hkCounters.test.ts
pnpm exec vitest run apps/gateway/src/feedSettings.test.ts apps/gateway/src/feeds.test.ts apps/gateway/src/local.test.ts apps/gateway/src/minuteArchive.test.ts apps/gateway/src/acceptance.test.ts
pnpm exec vitest run apps/web/src/quoteState.test.ts apps/web/src/ChartData.test.ts apps/web/src/world/stockBook.test.ts packages/market-engine/src/indicators.test.ts apps/web/src/confirmedMinutes.test.ts apps/web/src/quoteMonitor.test.ts
pnpm exec vitest run apps/gateway/src/hkPilot.test.ts apps/gateway/src/hkProvider.test.ts apps/gateway/src/futu.test.ts apps/gateway/src/futuWire.test.ts
pnpm exec tsx apps/gateway/src/hkPilot.ts --fixture
pnpm exec playwright test tests/hk-live.spec.ts tests/feed-latency.spec.ts
```

[离线观察脚本](../apps/gateway/src/hkPilot.ts) 以 2026 年 12 月 14 日和 15 日作为合成时钟。它不读取个人密钥，不修改本机来源，不向外部发起请求。输出分为正常回放 `days` 和故障演练 `drill`。每个交易日按柜台序号列出以下摘要。

- `subscriptions`、`confirmed`、`denied` 分别记录订阅、确认、拒绝。上午和下午分段订阅，不能把两次确认算成两个标的。
- `trades`、`duplicates`、`rejected` 分开记录有效成交、重放与拒绝。每分钟输入一笔合成成交，重复帧和错误币种不增加有效数。
- `minutes` 是在观察段内通过独立核对的不同分钟数。正常回放每个柜台每天产生 330 笔合成成交，核对 328 个完整分钟。两个时段末尾各有一分钟在停止观察时尚未过封存宽限期。核对差异应为零。
- `p95ReceiptMs` 只衡量合成源时间到收件的差值，示例固定为 100 毫秒。`p95AppliedMs` 和 `quota` 留空，分别表示未测浏览器目标更新、未使用真实额度。
- `issues` 记录异常，`continuous` 标记覆盖是否连续，`closed` 表示脚本已经释放连接。故障演练主动断线并重订，次日模拟限流、缺成交和分钟不一致，故障单元必须保留缺口。

## 获准后的现场顺序与退出

1. 以下为完整逐笔观察的独立验收。先核对需求、柜台、协议、额度、用户使用范围、修订和留存证据。不得用真实超限请求测试限流。
2. HKEX 参考数据、EODHD 和 Tushare 日线不授予逐笔权限，旧密钥单独配置也不接通新源。
3. 按上文进行五柜台短检。公开检查、模拟模式及常规个人检查均不启动推送。选择推送时按来源逐项检查。
4. 只有能核实完整覆盖的适配器才能运行 `pnpm exec tsx apps/gateway/src/hkPilot.ts --live`。每个交易日需在香港时间 09:29 至开盘前启动，分段观察，半日市按日历缩短。OpenD 最新成交模式会拒绝此项。确认错误币种采纳、旧价覆盖、完整分钟量差异均为零。
5. 前台延迟以本机收到报价到楼高目标采纳的时间差计算，至少 100 个有效变化才评估 P95 是否不超过 2,000 毫秒。若超标，先单独测前台轮询等待与页面提交花费，再判断是否有必要调整本机传输。
6. 结束时退订并关闭连接，关闭 `MARKETVERSE_HK_LIVE`，恢复原先的 `MARKETVERSE_HK_EODHD` 选择，重启本机网关并刷新页面。检查行情面板已恢复 Tushare 收盘交易日或 EODHD 延迟报价时间，图表无旧推送残留。没有权限、限流或断线时不自动切换到其他来源。

## A 股差距评估

本轮不新增 A 股推送连接。沪、深、北三地分别核实后才能考虑新的试点。

| 项目 | 已有能力 | 仍需核实 |
| --- | --- | --- |
| 柜台和代码 | 可按完整挂牌 ID 查看现有观测值 | 分交易所核对可订阅名单、代码规则和账户权限 |
| 推送和连续性 | 已有延迟查询及本地时段判定 | 逐笔协议、成交序列、心跳、撤单和重订缺口 |
| 股数与价格 | 可区分报价与成交量 | 各来源的股、手、金额单位，特殊交易和复权口径 |
| 交易日 | 支持已核准年度及未知时段保护 | 逐所复核新年度公告、临时停市和特殊交易安排 |
| 合同与留存 | 本机使用，不主动共享 | 逐所确认并发、免费额度、历史范围、计算和落盘许可 |
