# 加密资产的项目资料与平台标签

MarketVerse 从四份公开资料选择项目编号、名称、分类或平台标签，与 [CoinLore 公开目录](https://www.coinlore.com/cryptocurrency-data-api) 核对。行业标签用于整理街区。平台标签仅供识别和检索，不影响行业、计价、资产编号或账本。资料原作者未对匹配结果和中文映射作出背书。各份数据的许可分别适用于对应内容，项目源代码的许可证见根目录。

| 提供方                                                                                                          | 版本                                                                                                 | MarketVerse 的筛选和改动                                   | 许可                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Amberdata ARC](https://github.com/amberdata/arc/tree/066bd0090c6f1920952e517b913bdb804e13051c/packages/assets) | 2026-10-22，提交 `066bd0090c6f1920952e517b913bdb804e13051c`                                          | 映射 89 个项目的行业，选取 67 个项目的区块链名称并规范拼写 | [Apache License 2.0](https://github.com/amberdata/arc/blob/066bd0090c6f1920952e517b913bdb804e13051c/LICENSE)，原文附后 |
| [Data by CoinSpectrum](https://coin-spectrum.com)                                                               | [assets.json](https://coin-spectrum.com/api/v1/assets.json)，版本 5，2026-12-13 22:12:17 UTC         | 映射 18 个项目的行业，选取 908 个项目的平台标签            | [署名 4.0 国际](https://creativecommons.org/licenses/by/4.0/)                                                          |
| [The SI Observatory, tsio.si](https://tsio.si/standard/)                                                        | [SI Sector Standard v2026.11](https://tsio.si/standard/v2026.11/si-sector-standard.json)，2026-11-11 | 映射 25 个项目的 SI 主分类，选取 55 个项目的平台标签       | [署名 4.0 国际](https://creativecommons.org/licenses/by/4.0/)                                                          |
| [Tribulnation Catalogue](https://github.com/tribulnation/catalogue)                                             | [assets.json](https://catalogue.tribulnation.com/api/v1/assets.json)，2026-12-14 获取                | 映射 8 个项目的行业。若多个标签对应同一行业，保留原标签    | [MIT](https://github.com/tribulnation/catalogue/blob/main/LICENSE)，原文附后                                           |

表中数量是本地对照表的候选数，按每条标签显示的主要来源统计。同一项目可以同时有行业和平台资料。运行时能显示多少取决于完整目录的实际匹配结果。

## 查流动性与交易对

在[加密主目录](http://127.0.0.1:5173/#atlas-CRYPTO)选择项目，点「查流动性与交易对」。[CoinLore V2](https://www.coinlore.com/cryptocurrency-data-api) 的流动性接口和交易对接口分别返回评级、活跃数量和场所记录。每次只查本机已载入的一个 CoinLore 编号，正常结果在该批目录内缓存五分钟。页面不会自动轮询，查阅不上传持仓，自选和搜索不会触发该请求。

- 评级与每条交易对各自标明 UTC 时间。评级标为过期或早于读取时间一天以上时不展示级别和活跃数量。来源的质量提示与流动性级别是两个独立字段。没有可信记录与来源明确返回空列表分开提示。
- 同时核对项目编号和基础资产代码。每条交易对都要有一天内的有效时间、正数原价与折合美元价。按来源成交额排列，最多展示 50 条。折合价、原币价和成交额只供核对，不替代主目录价格，不参与持仓估值、楼高或收益。不同交易对的报价时间可能不同。
- 2026 年 12 月 14 日晚间，将 13 个主目录缺价编号交给该来源的批量报价接口，返回的价格仍全部为空。单独查交易对时，C45431 有一条场所记录，其余 12 项返回空列表。C2827 另测为流动性资料过期。以上仅为本批核对结果，项目不附带这些行情。

## 个人查阅与多周期涨跌

在[全球聚合](http://127.0.0.1:5173/#atlas-CRYPTO)或下述独立目录中，打开「收录」并选「多周期涨跌」。表格只列同一条报价里三个时段都齐全的项目。可在「排序」中选一个周期并按涨幅或跌幅排列。详情会显示来源时间。原始涨跌为 0 时按 0 显示，空缺不填 0。价格无效或缺少同步时间时不显示涨跌。单独更新报价后，旧的小时和周涨跌会清除，到下次整本目录更新时再核对。

全球聚合沿用 [CoinLore 的 V2 筛选目录](https://api.coinlore.com/api/v2/docs/)，不增加请求。按 C 编号保留身份。2026 年 12 月 14 日对原始 151 页快照回放，15,045 项的顺序、身份、分类、供应量及原有报价逐项相同。缺少小时和周数据的项目仍可在普通目录查看。

### Powered by CoinPaprika

[CoinPaprika](https://coinpaprika.com/) 目录需要在加密版图点「更多加密项目」后主动选择「个人查阅 · 加载 CoinPaprika」。不会记住选择，打开原链接仍回到主目录。项目不附送供应商的数据或密钥。此入口按免费个人查阅设计。使用者应阅读[许可范围](https://coinpaprika.com/api/licensing)与 [API 条款](https://coinpaprika.com/terms-api)，公开展示、向别人提供数据或商用前需另行确认授权。仓库的代码许可不覆盖第三方数据。

- 本机服务按顺序读取[项目清单](https://docs.coinpaprika.com/api-reference/coins/list-coins)、[全表报价](https://docs.coinpaprika.com/api-reference/tickers/get-tickers-for-all-active-coins)和[标签成员](https://docs.coinpaprika.com/api-reference/tags/list-tags)。不发送搜索内容、自选或持仓，结果只在运行时使用。正常结果缓存约 15 分钟，遇到限流按来源指示退避。
- 仅取来源标记活跃、项目编号唯一的币种和代币。代码可以重复，搜索支持来源编号。原始名称、代码和编号逐字相同才接收报价。只使用一天内的正数美元价，标为延迟。免费报价有数量上限，目录里更多项目只展示资料。分类或报价接口失败时保留可用部分。此目录不与 CoinLore 或 Kraken 按代码对应，不影响个人城市。
- 「项目特征」保留多个标签，可展开查看原词。日期为本机本次读取的 UTC 日期。街区优先使用明确的资产形式或用途，其次用基础设施和治理等标签。标签重叠时按 `paprikaTopics.ts` 中的顺序选择一个主行业。单凭链名、平台、地区、投资方、项目代码或价格不推断行业。分类不验证代币合约、网络、储备或可交易性。

## RC4 项目身份

新增[按加密项目身份整理](CRYPTO_REVIEW.md)筛选。第三方行业标签、平台和特征继续分别展示。聚合项目和交易所现货目录独立核对。一个市场的项目身份不用于给另一个市场的条目提供报价。

## RC3 代币供应

在[加密资产目录](http://127.0.0.1:5173/#atlas-CRYPTO)顶部点收录数字，展开「代币供应」，点某一行即可浏览匹配项目。也可在报价范围中选择「总量低于上限」等筛选条件。点选资产并展开「代币供应」可以看到完整数量和 UTC 资料时间。Kraken 现货和本机目录不使用此功能。

[CoinLore V2](https://api.coinlore.com/api/v2/docs/) 的[市场筛选目录](https://api.coinlore.net/api/v2/screener/)同时提供流通量、总供应量和最大供应量。页面以每个项目的原生代币为单位显示，保留目录页同步时间。该时间只说明供应商同步时间，不能当作最近铸造或销毁的时间。刷新个别报价不会刷新供应量。重新加载公开目录才会更新这项资料。用户无需为供应量单独授权或额外联网，程序沿用原来的目录请求。

流通量表示供应商列为市场流通的数量，总量表示报告的总供应数量，最大供应量为来源列出的上限。缺少上限不表示可以无限增发。出现零值或空值时不显示该项。数量顺序相互矛盾、字段格式异常、重复编号或页面时间无效时不采用该项目的供应量。缺少价格的项目也可以有供应资料。行业、主链和供应机制彼此独立，供应量不用于推算市值、估值、楼高、交易或任何资产担保。

数值在目录中按十进制字符串保存，最多 36 位整数和 24 位小数。仅当流通量、总量或上限中的对应两项都有效时才显示比例，按百分比四舍五入至两位小数。小于 0.01% 或超过 99.99% 且会舍入至 0 或 100 的非端点另作提示。筛选按原始精度逐位比较，不使用显示用的舍入值。「总量等于上限」只反映这份记录，不能用于判断未来供应政策。

香港时间 2026 年 12 月 14 日 18:00 起读取的 15,045 个项目中，14,135 项有资料。包括 8,697 个待分类项目，以及当次没有报价的 13 个项目。缺少资料的 910 项继续留空。筛选条件有交集。

| 流通量 | 总量 | 上限 | 三项齐全 | 总量等于上限 | 总量低于上限 | 已有供应资料但未列上限 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5,791 | 13,748 | 11,481 | 4,200 | 8,666 | 2,549 | 2,654 |

## RC2 项目归类复核

2026-12-14 用当前目录 15,045 项与本地 CoinLore 公开元数据逐项核对。未分组的 9,407 项中有 20 项存在通过身份核验的 SI 主分类。进一步查看项目方的公开文件，只采纳其中 10 项的项目主用途。复算后待分类 9,397 项，按行业可查的项目从 5,638 项增至 5,648 项。行业候选表 130 → 140 条，其中 SI 15 → 25 条。实测通过全部校验的行业资料标签 128 → 138 条，含 SI 25 条。独立特征、平台资料和价格均无变更。数量会随目录更新及重复项变化。

[The SI Observatory, tsio.si](https://tsio.si/standard/) 的 [SI Sector Standard v2026.11](https://tsio.si/standard/v2026.11/si-sector-standard.json) 发布于 2026-11-11，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。MarketVerse 挑选并映射 25 个项目的 SI 主分类，另有 55 个项目的平台标签。新增 10 个项目均经项目方公开资料核对用途，项目方未为映射背书。对这些项目，`si-infrastructure` 和 `si-compute` 映射到链上基础设施。行业映射只对下面逐项核对的条目生效，同标签的其他项目仍保留独立特征。允许多个技术用途或治理标签并存。没有将上游行情、合约、项目方页面或 CoinGecko 类别库连同代码分发。

| CoinLore 编号 | 代码 | 核对的项目资料 | SI 原词 | 对应基础设施 |
|---|---|---|---|---|
| 147705 | FORT | [Forta](https://forta.org/fort) | si-infrastructure | 链上安全网络 |
| 44728 | DKA | [dKargo](https://dkargo.io/en/resources/faq) | si-infrastructure | 物流区块链设施 |
| 183387 | SLC | [Silencio](https://whitepaper.silencio.network/tokenomics) 与[采集说明](https://whitepaper.silencio.network/silencio-introduction/how-we-source-data) | si-compute | 分布式音频采集网络 |
| 161473 | NIL | [Nillion](https://nillion.com/legal/mica/july-15-2026-white-paper.html) | si-infrastructure | 隐私计算及存储 |
| 146523 | 4EVER | [4EVERLAND](https://docs.4everland.org/get-started/tokenomics) | si-compute | 去中心化云服务 |
| 182967 | WMTX | [World Mobile](https://worldmobile.io/help) 与[代币迁移说明](https://worldmobile.io/blog/post/world-mobile-token-migrates-to-base-ethereum-and-bnb-chain) | si-compute | 分布式通信网络 |
| 182971 | OPG | [OpenGradient](https://docs.opengradient.ai/learn/onchain_inference/verifiable_execution.html) | si-infrastructure | 可验证推理网络 |
| 183033 | ACU | [Acurast](https://docs.acurast.com/investors/acurast-token/) | si-compute | 分布式计算网络 |
| 183077 | BLUAI | [Bluwhale](https://www.bluwhale.com/terms-and-conditions) | si-infrastructure | 跨链智能服务网络 |
| 183225 | IMU | [Immunefi](https://immunefi.com/blog/all/anchorage-makes-strategic-purchase-of-imu-partners-with-immunefi/) | si-infrastructure | 链上安全与漏洞披露设施 |

每次加载均要核对 CoinLore 编号、代码、名称、网址标识、交易市场、币种、资产类型及同名碰撞。只有完整目录且供应商原标签为空、没有既有行业时才会补充行业。所有 SI 行业需与日期有效的同项目唯一 SI 主类相符。观察时间缺失或早于资料发布日期时不补该行业。主类所指方向宽泛或涉及多种金融用途的项目保留待分类状态，例如 MESSIER。子网编号也不视作发行方代币代码。未发现能在相同单一身份及许可条件下新增数千行业的外部数据。项目资料使用本地对照表，运行时无新增联网。

## 多来源项目特征

在行业之外，可以按项目特征交叉查找。一个项目可有多种特征，不同资料可能分别关注应用、技术或治理。以 Osmosis 为例，Amberdata ARC 的原标签包括去中心化交易所、衍生品、治理、借贷与质押。项目原先没有明确的主行业，仍然归入其他加密资产。原词与来源版本可在详情中核对。

| 来源                                                                                                            | 原始字段与日期                                                                                                  | 本次处理                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [CoinLore API](https://www.coinlore.com/cryptocurrency-data-api)                                                | [公开筛选目录](https://api.coinlore.net/api/v2/screener/)，`sector_ids`，各页同步日期按 UTC 显示                | 沿用同一批次的项目编号和原词。行业栏为便于阅读只显示部分词，特征保留完整有效列表。                                                       |
| [Amberdata ARC](https://github.com/amberdata/arc/tree/066bd0090c6f1920952e517b913bdb804e13051c/packages/assets) | `classificationTags`，2026-10-22                                                                                | 418 项，节选治理、质押、借贷等标签。[Apache 2.0](https://github.com/amberdata/arc/blob/066bd0090c6f1920952e517b913bdb804e13051c/LICENSE) |
| [Data by CoinSpectrum](https://coin-spectrum.com)                                                               | [版本 5 资产表](https://coin-spectrum.com/api/v1/assets.json) 的 `subcategory`，2026-12-13                      | 113 项，节选有明确细类的代币。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                                  |
| [The SI Observatory, tsio.si](https://tsio.si/standard/)                                                        | [SI Sector Standard v2026.11](https://tsio.si/standard/v2026.11/si-sector-standard.json) 的 `class`，2026-11-11 | 134 项，保留发布方的 SI 主分类原词。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                            |
| [Tribulnation Catalogue](https://github.com/tribulnation/catalogue)                                             | [项目资料表](https://catalogue.tribulnation.com/api/v1/assets.json) 的 `tags`，2026-12-14 获取                  | 72 项，节选跨链桥、人工智能、去中心化金融、社交等标签。[MIT](https://github.com/tribulnation/catalogue/blob/main/LICENSE)                |

以上四份第三方资料沿用本页列明的版本、摘要与许可证，原作者没有为 MarketVerse 的选择和中文翻译背书。发布日期或获取日期只说明资料版本，项目后续可能变化。表中第三方记录共 737 份，涉及 646 个不同的 CoinLore 项目。它们按来源分列，不代表多个来源对同一用途达成一致。

只在完整的公开目录核对通过后补充特征。每个来源每个项目最多 16 个原词，每个词最多 60 字符。同名、同代码或网址标识冲突时，仅保留 CoinLore 直接给该编号的有效标签。补充资料还要求编号、项目代码、名称、网址标识与本地表逐字相同，且资料日期不晚于本批次同步日。明显冲突的一层和二层网络提示予以剔除。项目名、代码、链名均不能独立决定特征。

本地对照表位于 `packages/market-engine/src/server/world/cryptoTopicData.ts`。它不含地址、图标、价格或持仓。特征不改变行业、平台、估值、自选或账本，无须逐币请求。查到某个特征不能证明当前业务、合约身份、隐私保护、收益或资产担保。缺少资料时也不能据此断言项目缺少相应功能。

实测 15,045 个项目中 4,552 个具有特征，428 个有多个来源。原本未分组的项目中 70 个可看到第三方提供的特征，原行业仍然保留。130 个来源词合并为 101 个中文选项。支持搜索原词和中文名称，详情可按来源查看日期与资料编号。

## 资料的使用边界

- 仅在完整的公开目录加载成功后核对 CoinLore 编号、区分大小写的代码、项目全名和网址标识。四项必须逐字相同。名称、网址标识或代码在整本目录中有冲突时，取消相应补充。残缺目录、加载中的快照和本机文件不套用这份对照表。
- 对照表制作时按项目全名与代码核实两方身份，核查来源编号唯一性，排除同名同码和明显冲突。存在相近时点的 CoinSpectrum 资料时，过期、时间错位、缺价或明显价差会否决候选。行情不决定类别，表中不带价格。原始资料文件不随运行时下载。
- 行业优先沿用 CoinLore 标签、专门核对的项目和已有名称主题。SI 的 `si-agents`、`si-applications` 归入智能计算，`si-compute` 归入链上基础设施。[SI 的分类方法](https://tsio.si/standard/method/) 使用 CoinGecko 公开类别作为规则输入，MarketVerse 只显示 SI 发布的主分类。Tribulnation 的 AI、DePIN 与 Infrastructure、DeFi 与 DEX、Meme 分别对应智能计算、链上基础设施、去中心化金融、社区代币。
- 平台标签取自 CoinSpectrum 的 `chains`、ARC 的 `assetAddresses[].blockchainName` 或 SI 的 `chains[].chain`。候选来源并存时只取一致的标签。平台名称可能包括跨链版本或历史登记，并不完整。保留来源中的 `bnb`、`binance-smart-chain` 等不同拼写。第三方记录无法证明主链、合约、转账网络、担保或安全性。没有标签也不意味着项目不支持某个平台。
- 项目编号和原标签供查证。平台地址、图标、合约、报价和外部项目网址均未复制到标签表。更新本地对照表前应重新核对授权、版本和匹配方法。

## 文件校验

对照表在 `packages/market-engine/src/server/world/cryptoReferenceData.ts` 和 `cryptoPlatformData.ts`。下列 SHA-256 对应筛选时的原始文件。滚动发布的文件日后可能不同。

| 文件                          | SHA-256                                                            |
| ----------------------------- | ------------------------------------------------------------------ |
| ARC 提交压缩包                | `a2497b645cc2f908a3b379c071f25234ec59244a691743fb18736c2ef043eeef` |
| CoinSpectrum 资产表           | `a00d999576abed1d20b2889bf6018d97cd7003f0134a821e9499249bcb3ed708` |
| SI Sector Standard JSON       | `7f32926a105008ae41dd0fbeebbaa5c7c95b761e0bb6a6c148ac4b9f3fa3dab3` |
| Tribulnation Catalogue 资产表 | `2b0bf5a6138bef49e69536da97b1b4a0c1c3025656230bd51e602fb3d3bec137` |

## Tribulnation Catalogue 所附许可证

```text
MIT License

Copyright (c) 2026 Tribulnation Labs, S.L.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Amberdata ARC 所附许可证

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```
