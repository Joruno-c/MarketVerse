# 在「市值 500」核对只读挂牌

在美股中搜索代码，选中大楼，手机上再点「图鉴」。上方数字是历史市值，单位为亿美元。点 **查挂牌参考价** 才会访问公开来源，返回该挂牌的美元单价、交易日期和数据口径。切到别的公司后清空原卡片，读数不写入账本、持仓估值、普通股票的历史缓存和自选股。

例如 `PBR.A` 对应优先股的存托凭证，不能用 `PBR` 的报价代替。日线可用时，卡片画出至多 12 个连续收盘价。盘中日线还没有收盘，只显示盘中参考值，折线停在已完成的交易日。来源只给日期，不声称即时成交或分钟精度。来源没有数据、返回代码不符、收盘跨日、停牌或成交不足时保留缺价。

## 哪些挂牌有入口

以下是项目榜单使用的十个 `NYSE:security:代码:USD` 标识。保留它们在原目录的只读身份。表内股类按各自的发行人资料核对，不用目录名称中的片段猜测。目录的自动分类有时会把美洲移动描述中的 “right to receive” 归入认购权，也可能因丰业银行英文简称含有 Pfd 而列作优先股。参考价入口不修改全市场目录中的既有分类。

| 代码  | 发行人及查核资料                                                                                             | 核对的挂牌               |
| ----- | ------------------------------------------------------------------------------------------------------------ | ------------------------ |
| AMX   | [美洲移动](https://www.sec.gov/Archives/edgar/data/1129137/000114036126017486/ef20060642_20f.htm)            | B 系列股份对应的存托凭证 |
| BNS   | [加拿大丰业银行](https://www.sec.gov/Archives/edgar/data/9631/000119312525304643/d936350d40f.htm)            | 普通股                   |
| CHT   | [中华电信](https://www.sec.gov/Archives/edgar/data/1132924/000119312526155848/cht-20251231.htm)              | 美国存托凭证             |
| EQNR  | [Equinor](https://www.sec.gov/Archives/edgar/data/1140625/000114062526000013/exhibit21descriptionofsecu.htm) | 美国存托凭证             |
| FNV   | [Franco-Nevada](https://www.franco-nevada.com/investors/Stock-Resources/stock-information/default.aspx)      | 普通股                   |
| ITUB  | [伊塔乌银行](https://www.sec.gov/Archives/edgar/data/1132597/000113259726000132/itub-20251231.htm)           | 优先股对应的存托凭证     |
| NEM   | [Newmont](https://www.sec.gov/Archives/edgar/data/1164727/000116472726000010/nem-20251231.htm)               | 普通股                   |
| PBR.A | [巴西石油](https://www.investidorpetrobras.com.br/en/shares/)                                                | 优先股对应的存托凭证     |
| TSM   | [台积电](https://www.sec.gov/Archives/edgar/data/1046179/000162828026025362/exhibit21.htm)                   | 美国存托凭证             |
| TT    | [特灵科技](https://www.sec.gov/Archives/edgar/data/1466258/000162828026005731/tt-20251231.htm)               | 普通股                   |

## 如何判断可以显示

- 桌面端只接受用户触发的公开美股查询。先用当前 [Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt)核对编号、市场、交易所、原始代码、币种、只读类型、完整挂牌名称和同日缺价标志。查询结束再次核对，返回时发生变更就舍弃。名称校验值依据纽约时间 2026 年 12 月 29 日 21:32 的目录生成。失配时应重新查证，不应自动更新。
- 手机使用安装包内的固定代码表，没有动态的 Nasdaq 目录。只允许从指定代码发起只读请求。代码和桌面一致，不能用任意网址、同名企业或相邻股类替代。手机目录可能落后于更名和退市，使用前请核对发行人资料。
- 两端共用 [AShareAPI 日线](https://ashareapi.com/docs/endpoints/quote/)的交易日、停牌、范围和正成交检查。单标的接口可能不回显代码，按单次请求绑定编号，若有返回代码或币种则须精确匹配。请求与普通查价共用限流，个人密钥不会传入。接口覆盖范围可能变化，有入口不保证每次都获得有效报价。
- 三项定向回归分别覆盖网关、手机资源和页面。自动化检查使用固定的合成价格，不能算作线上覆盖率。

```sh
pnpm exec vitest run apps/gateway/src/world.test.ts apps/web/src/phone/phone.test.ts
pnpm verify:phone
pnpm exec playwright test tests/market-return.spec.ts tests/street-guide.spec.ts
```
