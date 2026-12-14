# v0.3 外汇折算

MarketVerse 用欧洲中央银行（ECB）的每日参考汇率估算港币和人民币资产的美元价值。看汇率时，请同时看来源和参考日期。周日看到周五的日期通常是正常的。ECB 只在工作日发布参考值，明确不建议用于交易。详见 [ECB 欧元参考汇率](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html)。

## 从哪里取数

启用真实行情后，本机服务端优先请求 [ECB 每日 XML 文件](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)。如果网络异常、内容无效或数据过旧，最多再请求一次 [Frankfurter 的 ECB 数据集](https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR&quotes=USD,HKD,CNY)。指定 ECB 可以避免混入其他机构的报价。两个地址都无需密钥，只请求公开汇率，不传送持仓和交易记录。离线演示继续使用自己的模拟汇率。[Frankfurter v2 文档](https://frankfurter.dev/) 介绍了按机构筛选及公开接口的使用限制。

快照中的 `source` 标明 ECB 和交叉折算方式，经备源读取时另标 Frankfurter。原始数据可从 ECB 免费获取。引用或再分发前请核对 [ECB 版权与使用条件](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html)，保留来源并说明所做的计算。

## 如何读数

ECB 列出每 1 欧元可折算的美元、港币和人民币数额。MarketVerse 用同一参考日的三项数据计算每单位原币对应的美元数。

| 快照字段    | 含义               | 计算方式                              |
| ----------- | ------------------ | ------------------------------------- |
| `rates.USD` | 1 美元的美元价值   | 固定为 1                              |
| `rates.HKD` | 1 港币的美元价值   | 每欧元的美元数 ÷ 每欧元的港币数       |
| `rates.CNY` | 1 人民币的美元价值 | 每欧元的美元数 ÷ 每欧元的人民币数     |
| `asOf`      | ECB 参考日期       | 保留原始日期 `YYYY-MM-DD`，无盘中时间 |

例如，假设 1 欧元对应 1.2 美元和 10 港币，1 港币的折算率就是 0.12，100 港币折合 12 美元。这个例子使用假设数字。适配器将输入转成定点整数，用整数除法计算比值，四舍五入到小数点后 12 位。现有交易记录中的历史汇率保持不变。

## 日期与故障处理

ECB 通常在欧洲中部时间 16:00 左右更新。适配器按法兰克福当地时间（`Europe/Berlin`，自动处理夏令时）检查下载的快照。17:00 是本项目给发布时间留出约一小时余量后的判断点。

- 发布日 17:00 前接受当日已发布的数值或上一个发布日的数值。从 17:00 起只接受当日数据。
- 周末和 TARGET 休市日只接受最近一个发布日的数据。跨年和复活节长周末按同一规则处理。休市日见 [ECB 公休日表中带星号的日期](https://www.ecb.europa.eu/ecb/contacts/working-hours/html/index.en.html)。复活节日期按 [Oudin 公历算法](https://aa.usno.navy.mil/faq/easter) 推算。临时休市或规则变化需要更新日历。
- 未来日期、缺少币种、日期不一致、重复币种、无效汇率及超过 16 KiB 的响应都会被拒绝。两条渠道均无法提供有效数据时，适配器返回 `offline`，不填入模拟值。
- HTTP 429 或带有效 `Retry-After` 的 503 会停止本轮请求并返回 `throttled`。服务端可据此安排重试，等待时间支持秒数和 HTTP 日期。429 未给出有效等待时间时，建议等待 60 秒。

## 本地验证

在仓库根目录运行 `pnpm exec vitest run packages/market-engine/src/server/fx.test.ts`。测试使用固定日期和模拟响应，不依赖网络，覆盖交叉汇率方向、取整、周末、节假日、夏令时、过期判断、备源与限流。
