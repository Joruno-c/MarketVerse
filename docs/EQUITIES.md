# 美股、港股与 A 股

精选市场的美股默认使用 EODHD 延迟快照，可选 Finnhub 成交推送。A 股使用 EODHD 延迟快照。港股默认使用 Tushare 日终收盘，也可单独选择 EODHD 延迟快照。交易所休市、个股停牌或供应商延后更新时，请以报价旁的来源和时间为准。这里只提供个人查看，不能据此交易。

更多品种请打开[全市场版图](WORLD.md)。该入口独立处理[美国上市证券](WORLD_US.md)及[港股和 A 股](WORLD_ASIA.md)。股本、分红和单只股票延迟日线独立查询，详见[公司资料](CORPORATE.md)。本页介绍精选列表。

## 本机配置

模拟城市可离线使用。查看美股公开样本也不必申请密钥，切到真实行情后才访问网络。需要其他覆盖时，在项目根目录的本机 `.env` 文件里按需填写以下变量，保存后重启本机服务。已有同名环境变量优先。

| 变量                   | 可用范围                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------- |
| `FINNHUB_API_KEY`      | 若已获美股行情授权，填写后美股改用 Finnhub 的六只固定股票。EODHD 仍可供 A 股使用。             |
| `EODHD_API_TOKEN`      | 用于账户有权查询的美股、沪深 A 股及明确选用的港股。留空或填 `demo` 时仅有四只美股公开样本。    |
| `MARKETVERSE_HK_EODHD` | 默认 `false`。设为 `true` 后，精选港股的快照与日线都使用个人 EODHD 授权。                      |
| `EODHD_FULL_MARKET`    | 仅在使用个人 EODHD 密钥并填 `true` 时生效。将美股和 A 股分别扩大到内置的 48 项股票、ETF 样本。 |
| `TUSHARE_TOKEN`        | 仅限已开通「港股历史日线」权限的 Tushare Pro 账户。普通注册账户可能没有这项权限。              |

**切换精选港股来源**时，只需修改 `MARKETVERSE_HK_EODHD` 并重启本机服务，再刷新页面。两个令牌都存在时仍以开关为准。授权不足、限流或断线时不会自动改用另一家。两种来源都只查下表六只港股。`EODHD_FULL_MARKET` 不会扩大这一范围，精选开关也不会开启[版图整所批量行情](WORLD_ASIA.md)或公司资料查询。

不要把密钥写入前端、浏览器地址栏、截图、组合文件或版本库。网关向 EODHD 发出的 HTTPS 请求按其规范携带 `api_token` 参数，Tushare 使用 HTTPS POST 的 JSON 请求体。Finnhub 快照使用 HTTPS 请求头 `X-Finnhub-Token`，加密 WebSocket 握手按其规范使用 `token` 参数。错误不带出请求地址、密钥或原始响应。请勿在代理日志中记录这些请求。

## 美股实时推送

1. 配置 `FINNHUB_API_KEY` 后进入真实美股市场。本机网关通过 [Finnhub 报价接口](https://finnhub.io/docs/api/quote)取各股票的最近报价和昨收，同时通过[成交推送](https://finnhub.io/docs/api/websocket-trades)订阅六只股票。有成交时更新最新价，休市或没有新成交时保留最后已知的有效报价和源时间。「实时」表示数据源支持推送，具体成交覆盖和延迟受账户权限与上游服务影响。
2. 推送只提供逐笔成交量，本版本不将其当作全天成交量。涨跌幅参照对应纽约交易日的昨收，跨日后重新取快照。若昨收还未更新，先显示最新价并暂缺涨跌幅。暂不请求需要额外权限的 [Finnhub 股票历史接口](https://finnhub.io/docs/api/stock-candles)。
3. 同一网关的标签页共享一个连接。连续 25 秒没有读取请求即断开。连接失败时，按 3 秒起、最长 60 秒退避重试，限流时遵守 `Retry-After`。每次启动或补取昨收消耗 6 次 REST 调用，本机每分钟最多发起 5 批。[Finnhub 个人方案](https://www.finnhub.io/pricing)所列免费额度为每分钟 60 次调用、50 个订阅代码。[官方接口说明](https://finnhub.io/docs/api)限制每个密钥同时使用一个 WebSocket 连接，请避免在其他程序同时使用同一密钥连接。
4. 该配置优先于美股的 `EODHD_API_TOKEN` 和 `EODHD_FULL_MARKET`。授权失败或连接中断时不会切换至其他供应商。如需使用 EODHD 的延迟行情及日线，清空 `FINNHUB_API_KEY` 并重启网关。

当成交时间比本机时钟快 5 秒以内，网关会暂存成交，到达原时间后再处理。成交始终归入来源标记的分钟。订阅或重连时，可能只收到部分成交的开头区间会被舍弃，详见[成交活动和行情质量](ACTIVITY.md)。

## 样本与额度

| 切换到的市场             | 固定代码                                       | 网关未命中缓存时                                   |
| ------------------------ | ---------------------------------------------- | -------------------------------------------------- |
| 美股 Finnhub，USD        | NVDA、AAPL、MSFT、GOOGL、AMZN、TSLA            | 首次取 6 份报价，后续使用成交推送                  |
| 美股 EODHD 公开样本，USD | AAPL、AMZN、TSLA、VTI                          | 1 个批量请求，使用官方公开测试令牌                 |
| 美股 EODHD 个人密钥，USD | 公开样本另加 NVDA、MSFT                        | 1 个请求，计 6 次调用                              |
| 港股 Tushare，HKD        | 0700、9988、0005、1299、1211、0941             | 逐只请求 6 次，各取最近 14 个自然日中的最新日线    |
| 港股 EODHD，HKD          | 0700、9988、0005、1299、1211、0941             | 1 个批量请求，约计 6 次调用，另查一只日线约计 1 次 |
| A 股，CNY                | 600519、000858、300750、601318、600036、002594 | 1 个请求，计 6 次调用                              |

- EODHD 按证券数计算用量。扩大样本后，每个市场每轮分 3 批，每批 16 项，总计 48 次调用。官方文档列出的免费方案每日 20 次，无法覆盖一次扩大后的全组查询。批量查询和历史查询共享账户额度，失败请求也可能计费。参见 [EODHD 延迟快照与批量参数](https://eodhd.com/financial-apis/live-ohlcv-stocks-api)及[额度与重置规则](https://eodhd.com/financial-apis/api-limits)。
- EODHD 和 Tushare 成功的市场快照在网关缓存 15 分钟。两者的股票图表需手动点击「加载日线图」，每只证券取一次近一年日线，网关缓存 24 小时。切换图表区间只裁剪本机数据。缓存保存在内存中，重启服务后失效。
- 请求内容由内置证券列表、所选市场和手动查看历史时的证券代码决定。不会按用户持仓拼接请求，不发送持仓数量、交易、成本或自选列表。未配置、无权限、上游失败时不切换至其他数据源。

## 时间、代码及字段

- **美股及 A 股**采用 [EODHD 的交易所代码](https://eodhd.com/list-of-stock-markets)。美股追加 `.US`，上海 `.SH` 转 `.SHG`，深圳 `.SZ` 转 `.SHE`。例如本机 `000858.SZ` 请求 `000858.SHE`，返回数据仍关联原有资产 ID。快照没有统一币种字段，报价币种由内置证券目录确定。仅接受指定市场、完整证券代码匹配的响应。EODHD 称股票通常延迟 15 至 20 分钟，具体可用性、更新时刻和精度受证券、账户与[上游来源](https://eodhd.com/financial-apis/our-data-sources-and-data-partners)影响。
- **港股 Tushare** 只查询上述港元柜台。例如本机 `0700.HK` 通过 [Tushare HTTPS 接口](https://tushare.pro/document/1?doc_id=130)请求 `00700.HK`。[hk_daily 日线](https://tushare.pro/document/2?doc_id=192)只提供交易日期，用该日 UTC 零时编码。界面显示收盘交易日，不据此推断成交时刻。
- **港股 EODHD** 使用同一组港元柜台，保留四位代码及后缀，如 `0700.HK`。快照显示来源给出的延迟报价时刻，另查的日线按交易日期显示。不会用人民币柜台替代同公司的港元报价，详见[港交所双柜台模式说明](https://www.hkex.com.hk/-/media/HKEX-Market/Services/Trading/Securities/Overview/Trading-Mechanism/HKDRMB-Dual-Counter/Dual-Counter-Model-FAQ_E.pdf#page=6)。
- **快照**保留来源、报价时间、最新价或收盘价，按可用性附加成交量及相对前收盘的百分比涨跌幅。缺少百分比时可由有效前收盘价计算。市值、日均成交额和相对成交量等缺失字段不填模拟值。部分证券缺失时仅返回有效项目。空结果、重复代码、超大响应、无效价格、超过 14 天或超前 60 秒以上的报价不会进入有效行情。
- **历史**显示交易所当地日期的未复权收盘价。以 UTC 零时表示交易日，保留休市空档，不把日内快照拼接为收盘价。拆股、分红等可能造成跳变。参见 [EODHD 历史价格字段与调整方式](https://eodhd.com/financial-apis/api-for-historical-data-and-volumes)。

## 无数据时

1. **未配置或无权限**时，请核对密钥和对应市场的数据许可。公开样本仅适用于上表四只美股。自备密钥查询失败不会自动改用公开样本。
2. **额度耗尽或限流**时，请等待。EODHD 的 HTTP 402 表示当日额度耗尽，等待至下一个 UTC 零时。HTTP 429 会优先遵守 `Retry-After`。Tushare 即使返回 HTTP 200 也可能在数据包里报告权限或频次限制。
3. **暂不可用**时，可检查本机网络、系统时间及供应商状态，再手动重试。离线时可继续使用明确标注的模拟城市。

## 授权与验证边界

代码许可不授予行情再分发权。个人账户只用于本人在本机查看。不要共享密钥、含真实行情的截图、导出数据或对外开放本机网关。公开展示和多人使用须另行核实授权。参见 [EODHD 个人使用说明](https://eodhd.com/help/personal-use)和 [Tushare 数据服务协议](https://tushare.pro/document/1?doc_id=405)。

本轮个人授权实测仅涵盖固定样本。Finnhub 六只美股收到报价，主动断开再订阅后收到完整成交分钟。EODHD 的美股、A 股和港股各收到六只快照，另取各一只的近一年未复权日线。AAPL 返回 251 个交易日，600519.SH 返回 242 个，0700.HK 返回 246 个。日数会随查询日期和市场日历变化。**Tushare 港股个人授权尚未通过实测**。扩大样本也不在本轮实测范围内。

运行 `pnpm verify:feeds --only=eodhd-hk` 可单独核验 EODHD 港股，约用 6 + 1 次调用额度。这项检查只验证该来源，不改变应用开关。`pnpm verify:feeds --personal` 验证当前选择的港股来源，默认选 Tushare，只有 `MARKETVERSE_HK_EODHD=true` 时才选 EODHD。Tushare 可用 `pnpm verify:feeds --only=tushare` 单独复验。两种命令均使用本机配置，不要把密钥写入命令行。

无需授权即可运行 `pnpm exec vitest run packages/market-engine/src/server/equities.test.ts packages/market-engine/src/server/usLive.test.ts apps/gateway/src/local.test.ts`，用构造的响应离线复核解析、来源隔离和错误处理。
