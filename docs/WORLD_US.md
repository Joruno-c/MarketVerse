# 美股和全球加密资产地图

离线演示不需要网络请求。用户打开真实地图或选择额外来源后，网关从本机直接访问相应数据源。地图只在内存保存结果，停止查看后由网关结束同步。项目不附带行情文件、供应商密钥或上市公司清单，也不提供交易、再分发和公开托管。

## v2.3 识别发行人资料的新版表头

2027 年 1 月 1 日逐份核对 [FinanceDatabase](https://github.com/JerBouma/FinanceDatabase/tree/main/database) 的十二个文件。新版股票文件在退市标记前增加 CIK 和 LEI，合计 24 列。旧版股票文件有 22 列，ETF 文件仍为 11 列。只读取已识别结构的退市状态，缺列、错序或状态不明的行不能给股票添加资料。新字段不作为自动合并同名公司或股类的依据。

将同一批原文件分交修改前后的解析器，旧版拒绝六份新版股票文件。修复后读回的记录数如下。六份 ETF 文件的数量前后相同。表中校验标识为下载时的 Git 文件对象编号，程序不把目录文件装进发布包。

| 文件 | 字段数 | 文件数据行 | 标明退市 | 通过本步筛选 | 文件标识 |
| --- | ---: | ---: | ---: | ---: | --- |
| [equities/HKG](https://github.com/JerBouma/FinanceDatabase/blob/main/database/equities/HKG.csv) | 24 | 2970 | 180 | 2790 | `b4e48926abbe` |
| [equities/NMS](https://github.com/JerBouma/FinanceDatabase/blob/main/database/equities/NMS.csv) | 24 | 5795 | 2484 | 3252 | `555739cfb630` |
| [equities/NYQ](https://github.com/JerBouma/FinanceDatabase/blob/main/database/equities/NYQ.csv) | 24 | 4003 | 1452 | 2196 | `da2407372437` |
| [equities/ASE](https://github.com/JerBouma/FinanceDatabase/blob/main/database/equities/ASE.csv) | 24 | 607 | 322 | 263 | `59aa88759051` |
| [equities/NCM](https://github.com/JerBouma/FinanceDatabase/blob/main/database/equities/NCM.csv) | 24 | 807 | 514 | 293 | `76093295d065` |
| [equities/NGM](https://github.com/JerBouma/FinanceDatabase/blob/main/database/equities/NGM.csv) | 24 | 273 | 125 | 148 | `89d2bcceca9a` |
| [etfs/HKG](https://github.com/JerBouma/FinanceDatabase/blob/main/database/etfs/HKG.csv) | 11 | 251 | 0 | 251 | `5865e0227400` |
| [etfs/PCX](https://github.com/JerBouma/FinanceDatabase/blob/main/database/etfs/PCX.csv) | 11 | 3311 | 516 | 2755 | `5d5319505e85` |
| [etfs/BTS](https://github.com/JerBouma/FinanceDatabase/blob/main/database/etfs/BTS.csv) | 11 | 1863 | 184 | 1649 | `df1c0bdfe2a6` |
| [etfs/NGM](https://github.com/JerBouma/FinanceDatabase/blob/main/database/etfs/NGM.csv) | 11 | 1233 | 114 | 1094 | `772c6c732cd5` |
| [etfs/NMS](https://github.com/JerBouma/FinanceDatabase/blob/main/database/etfs/NMS.csv) | 11 | 239 | 64 | 175 | `072765107d0f` |
| [etfs/NYQ](https://github.com/JerBouma/FinanceDatabase/blob/main/database/etfs/NYQ.csv) | 11 | 85 | 13 | 69 | `580dfc094ad0` |

美国五份股票文件共读到 6,152 条公司资料。这些资料用于核对行业、发行人和股类，只有与本机实际挂牌匹配时才可使用。它们并不代表新增了同样数量的股票或报价。[港股文件在慢速网络的读取表现](WORLD_ASIA.md)单独记录。

## v2.2.2 美股挂牌身份与日线

本机在 2026 年 12 月 20 日重读 12 月 18 日的公开行情，先单独验证不需要个人密钥的日线部分。下表不计入其它来源后来补入的价格。使用相同目录和当批数据对比，原有报价全部保留。

| 范围         |   目录 | v2.2.1 有价 | 本次核验后有价 | 覆盖率 |  尚缺 |
| ------------ | -----: | ----------: | -------------: | -----: | ----: |
| 股票类       |  5,494 |       5,205 |          5,266 | 95.85% |   228 |
| 全部挂牌证券 | 13,274 |      11,270 |         11,331 | 85.36% | 1,943 |

新增 61 只股票，其中 46 只按发行人披露核实股类或名称，15 只按在美挂牌的存托凭证核对。后者有 10 只的挂牌名称容易让人以为是境外普通股。核对通过后，界面按美国存托凭证显示，保留原证券编号，不引入境外股本或市值。用另一份同日行情复核，61 只的收盘和前收都一致。成交量存在口径差异，界面只取日线文件中的量，不叠加其它来源。5,266 份报价均对应 12 月 18 日。

完整日线核对通过 277 只。逐只回查，276 只末日收盘、成交量、相邻收盘涨跌与图表一致。HAFN 延续下文的特别除息处理。只用本组公开数据时，仍有 94 只证券条款或身份待核实，68 只主档待核实，41 只没有当日记录，24 只快照开盘越界，1 只资料冲突。程序会保留对应提示。

### 本次采用的发行人申报资料

SEC 申报用于确认交易所、发行人和证券类别，价格来自当日独立日线。核对结果与挂牌全名、股类、发行人编号、交易所、币种、上市日期和主档中的名称等字段绑定。字段发生变化或者纽约日期到达 2027 年 4 月 1 日就停用本批核对结果。日线的原有交易日和量价校验继续生效。程序无需逐只访问以下链接。

- 当前与历史名称同时出现的情况，可核对 [AIN](https://www.sec.gov/Archives/edgar/data/819793/000162828026078733/ain-20261214xex991.htm)、[ATLQ](https://www.sec.gov/Archives/edgar/data/2128739/000121390026120220/ea0310891-10q_atlantic1.htm)、[BG](https://www.sec.gov/Archives/edgar/data/1996862/000162828026050334/bg-20260729.htm)、[IA](https://www.sec.gov/Archives/edgar/data/836690/000110465926095548/tm2623046d1_ex99-1.htm)。另见 [Bunge 迁册说明](https://www.sec.gov/Archives/edgar/data/1996862/000110465923113123/tm2329005d3_ex99-1.htm)和 [IA 的现用代码](https://www.sec.gov/Archives/edgar/data/836690/000110465926138117/R1.htm)。
- 挂牌股票及股类的申报见 [ACU](https://www.sec.gov/Archives/edgar/data/2098/000119312526455587/R1.htm)、[AME](https://www.sec.gov/Archives/edgar/data/1037868/000103786826000196/R1.htm)、[ASST](https://www.sec.gov/Archives/edgar/data/1920406/000162828026071331/R1.htm)、[BCC](https://www.sec.gov/Archives/edgar/data/1328581/000132858126000034/bcc-20260930.htm)、[BCSS](https://www.sec.gov/Archives/edgar/data/2064355/000119312526460644/R1.htm)、[BEPC](https://www.sec.gov/Archives/edgar/data/1791863/000179186326000014/bep-20260630_d2.htm)、[BH](https://www.sec.gov/Archives/edgar/data/1726173/000162828026071730/bh-20260930_htm.xml)、[BHB](https://www.sec.gov/Archives/edgar/data/743367/000110465926109353/bhb-20260921x8k.htm)、[BIO](https://www.sec.gov/Archives/edgar/data/12208/000001220826000046/R1.htm)、[BLX](https://www.sec.gov/Archives/edgar/data/890541/000162828026026056/blx-20251231.htm)、[CD](https://www.sec.gov/Archives/edgar/data/1527762/000149315226034956/R1.htm)、[CEPL](https://www.sec.gov/Archives/edgar/data/1009759/000110465926128474/R1.htm)、[CMCT](https://www.sec.gov/Archives/edgar/data/908311/000090831126000113/cmct-20260930.htm)、[CPF](https://www.sec.gov/Archives/edgar/data/701347/000070134726000077/R1.htm)。
- [CVEO](https://www.sec.gov/Archives/edgar/data/1590584/000159058426000094/cveo-20260930.htm)、[FAF](https://www.sec.gov/Archives/edgar/data/1472787/000119312526429203/R1.htm)、[FNLC](https://www.sec.gov/Archives/edgar/data/765207/000076520726000110/fnlc-20260924.htm)、[FRHC](https://www.sec.gov/Archives/edgar/data/924805/000092480526000063/R1.htm)、[FWONK](https://www.sec.gov/Archives/edgar/data/1560385/000156038526000026/R1.htm)、[GEO](https://www.sec.gov/Archives/edgar/data/923796/000119312526451881/geo-20260930.htm)、[GOOS](https://www.sec.gov/Archives/edgar/data/1690511/000169051126000012/R1.htm)、[GSL](https://www.sec.gov/Archives/edgar/data/1430725/000114036126009637/R1.htm)、[KWR](https://www.sec.gov/Archives/edgar/data/81362/000162828026068284/R1.htm)、[LOGI](https://www.sec.gov/Archives/edgar/data/1032975/000103297526000059/logi-20261027.htm)、[MBI](https://www.sec.gov/Archives/edgar/data/814585/000119312526338136/mbi-20260630.htm)、[MT](https://www.sec.gov/Archives/edgar/data/1243429/000124342926000020/mt-20251231.htm)、[MWA](https://www.sec.gov/Archives/edgar/data/1350593/000135059326000050/mwa-20260930.htm)、[MZYX](https://www.sec.gov/Archives/edgar/data/2097376/000121390026071599/R1.htm)。
- [NBIS](https://www.sec.gov/Archives/edgar/data/1513845/000110465926052948/nbis-20251231x20f.htm?output=1)、[NJR](https://www.sec.gov/Archives/edgar/data/356309/000035630926000040/njr-20260930.htm)、[OVV](https://www.sec.gov/Archives/edgar/data/1792580/000119312526445603/ovv-20260930.htm)、[QUAD](https://www.sec.gov/Archives/edgar/data/1481792/000148179226000084/a12312025formq42025xxfinal.pdf#page=47)、[RCI](https://www.sec.gov/Archives/edgar/data/733099/000119312526096759/d27646dex991.pdf#page=166)、[RGR](https://www.sec.gov/Archives/edgar/data/95029/000117494726000877/form8k-36350_rgr.htm)、[RIG](https://www.sec.gov/Archives/edgar/data/1451505/000145150526000085/R1.htm)、[SAR](https://www.sec.gov/Archives/edgar/data/1377936/000121390026116056/ea0309848-01_n148c.htm)、[SKYH](https://www.sec.gov/Archives/edgar/data/1823587/000143774926036142/R1.htm)、[SRE](https://www.sec.gov/Archives/edgar/data/1032208/000103220826000059/R1.htm)、[STRW](https://www.sec.gov/Archives/edgar/data/1782430/000149315226050266/form8-k.htm)、[STWD](https://www.sec.gov/Archives/edgar/data/1465128/000146512826000031/stwd-20260930_htm.xml)、[TONT](https://www.sec.gov/Archives/edgar/data/1897463/000110465926117985/R1.htm)、[VG](https://www.sec.gov/Archives/edgar/data/2007855/000200785526000088/R1.htm)。
- 存托份额的发行人文件见 [AAPG](https://www.sec.gov/Archives/edgar/data/2023311/000121390026079420/ea029853401ex99-1.htm)、[AERO](https://www.sec.gov/Archives/edgar/data/1561861/000119312526197494/R1.htm)、[ASR](https://www.sec.gov/Archives/edgar/data/1123452/000110465926044448/R1.htm)、[BTI](https://www.sec.gov/Archives/edgar/data/1303523/000130352326000017/bti-20251231.htm)、[BVN](https://www.sec.gov/Archives/edgar/data/1013131/000110465926053101/tmb-20251231x20f.htm)、[EDN](https://www.sec.gov/Archives/edgar/data/1395213/000129281426002270/ednform20f_2025.htm)、[EMBJ](https://www.sec.gov/Archives/edgar/data/1355444/000162828026021824/embj-20251231xex26.htm)、[ING](https://www.sec.gov/Archives/edgar/data/1039765/000162828026011979/a2025exhibit21.htm)、[PAC](https://www.sec.gov/Archives/edgar/data/1347557/000119312526161714/pac-20251231.htm)、[PUK](https://www.sec.gov/Archives/edgar/data/1116578/000162828026021178/puk-20251231.htm)、[RIO](https://www.sec.gov/Archives/edgar/data/863064/000162828026009531/R1.htm)、[SNN](https://www.sec.gov/Archives/edgar/data/845982/000110465926028258/snn-20251231xex2dd.htm)、[SQM](https://www.sec.gov/Archives/edgar/data/909037/000090903726000023/sqm-20251231.htm)、[TGS](https://www.sec.gov/Archives/edgar/data/931427/000093142726000010/tgs.htm)、[UGP](https://www.sec.gov/Archives/edgar/data/1094972/000155485526000796/ugp-20251231.htm)。

## v2.2.1 美股公开报价

打开[美股版图](http://127.0.0.1:5173/#atlas-US)，按代码查找挂牌证券。选择「AlphaDojo · 美股独立日线收盘」可以单独查看通过日线核对的股票。这里展示的是最近完整交易日的收盘数据。开市期间，盘中价格可能不同。

2026 年 12 月 20 日，本机重新读取了 [Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs)和当批公开文件，用同一批数据回放两个版本的核对规则。目录生成于 12 月 18 日 23:03 UTC。下表的股票类包含存托凭证，剔除保留旧股票编号的优先股和其他特殊证券。全部挂牌证券还包括 ETF、权证和债券等品种。两者均不含场外市场及测试代码。

| 范围         |   目录 | v2.2.0 有价 | v2.2.1 有价 | 最新覆盖率 | 仍缺价 |
| ------------ | -----: | ----------: | ----------: | ---------: | -----: |
| 股票类       |  5,494 |       5,102 |       5,205 |     94.74% |    289 |
| 全部挂牌证券 | 13,274 |      11,167 |      11,270 |     84.90% |  2,004 |

5,205 只股票的报价全部属于 12 月 18 日。其中 4,986 只来自 [AlphaDojo 交易日快照](https://huggingface.co/datasets/AlphaDojo/dojo_quote)，3 只来自 EODHD 公开样本，216 只来自 [AlphaDojo 独立日线](https://huggingface.co/datasets/AlphaDojo/dojo_stock_kline)。本次新增 104 只，撤回 1 只，净增加 103 只。按当前挂牌和快照检查的首个缺价原因分类，148 只缺少可确认的证券条款或身份，75 只主档待核实，41 只无当天记录，24 只快照开盘价越界且未通过其他核对，1 只资料冲突。覆盖数随交易日和来源可用性变化。

### 独立日线怎样核对

- 只有公开模式会使用这组规则。核对[证券主档](https://huggingface.co/datasets/AlphaDojo/dojo_stock_info)、[SEC 发行人登记](https://www.sec.gov/files/company_tickers_exchange.json)和 [JANalytics 挂牌资料](https://github.com/JANalytics/us-stock-universe)中的股票代码、发行人、交易所、美元币种、上市日与股类。允许对照已知的注册地后缀。若主档缺少公司全称，须由快照英文名称、发行人和挂牌全称相互印证。单独的缩写、译名或相同代码都不够。
- 同批 255 只候选共用已经下载的日线文件。必须至少有两根连续完整的日线，最后一根必须是快照当天。保留开盘越界时的原有区间和量额检查，并要求快照前收与上一根日线收盘完全相等。若两份文件覆盖的成交量不同，另用快照自己的成交量核对成交额、均价及涨跌，再对照日线开盘、日内高低及收盘，完整日线的成交量不能少于快照，也不能多出 25% 以上。若开盘正常但此前未能匹配证券，则另要求两份收盘相差不超过 0.5%，成交量相差不超过 5%。
- 新增的 104 只中有 96 只快照开盘越界，另有 8 只重新核实了挂牌身份。只采用独立日线的收盘和成交量。两份文件来自同一发布方，复权口径未明。没有从快照推算股本、市值、成交均价或分红。无需个人密钥，也没有新增逐股网络请求。
- 逐只回查 215 只股票的日线，末日收盘、成交量和相邻收盘涨跌幅全部一致。另 1 只 HAFN 在[发行人公告所列的纽约特别除息日](https://investor.hafnia.com/ir-news/news-details/2026/HAFNIA-LIMITED-Ex-Dividend-on-the-Oslo-Stock-Exchange-Today-2026-PDENDF3fLX/default.aspx)有两种前收口径，快照与日线的当日收盘一致。核实后只显示当天收盘和成交量，关闭当天涨跌和跨日对比。后续公开参考图表从该除息日开始，避免跨越未核实的复权变化。TSQ 的前收差异无法确认原因，因此撤回原报价。

### 需要单独核实的证券

下列代码分别链接至发行人提交的 SEC 文件。程序只保存证券身份的核对结果。证券全称、主档、上市日期、交易所、发行人登记等字段变动，或者纽约日期到达 2027 年 6 月 1 日，这批核对结果就会失效。每次报价仍须通过当日价格和成交量检查。

- NYSE American 普通股的 SEC 登记可能只列 NYSE。逐项核实交易所的 10 只为[BKTI](https://www.sec.gov/Archives/edgar/data/2186/000143774926027476/bkti20260630_10q.htm)、[CMCL](https://www.sec.gov/Archives/edgar/data/766011/000110465926047739/cmcl-20251231x20f.htm)、[CMT](https://www.sec.gov/Archives/edgar/data/1026655/000102665526000076/cmt-20260930.htm)、[CVU](https://www.sec.gov/Archives/edgar/data/889348/000199937126017859/cvu-10q_063026.htm)、[EVI](https://www.sec.gov/Archives/edgar/data/65312/000143774926033252/evi20260630_10ka.htm)、[MPTI](https://www.sec.gov/Archives/edgar/data/1902314/000143774926036399/mpti20260930_10q.htm)、[NHC](https://www.sec.gov/Archives/edgar/data/1047335/000143774926035256/nhc20260930_10q.htm)、[REI](https://www.sec.gov/Archives/edgar/data/1384195/000138419526000086/rei-20260930.htm)、[SEB](https://www.sec.gov/Archives/edgar/data/88121/000008812126000067/seb-20261003x10q.htm)、[VENU](https://www.sec.gov/Archives/edgar/data/1770501/000149315226052001/form10-q.htm)。
- 美国存托凭证按其在美挂牌的份额、股类和发行人核对，不套用境外普通股股本。逐项核实的 12 只为[CRESY](https://www.sec.gov/Archives/edgar/data/1034957/000165495426009074/cresud_20f.htm)、[EDU](https://www.sec.gov/Archives/edgar/data/1372920/000119312526397192/d157159d20f.htm)、[ERIC](https://www.sec.gov/Archives/edgar/data/717826/000119312526104149/d948057d20f.htm)、[HKD](https://www.sec.gov/Archives/edgar/data/1809691/000121390026021555/ea0276786-20f_amtd.htm)、[IX](https://www.sec.gov/Archives/edgar/data/1070304/000119312526276640/d29000d20f.htm)、[NWG](https://www.sec.gov/Archives/edgar/data/844150/000110465926016245/nwg-20251231xex2d4.htm)、[PHI](https://www.sec.gov/Archives/edgar/data/78150/000119312526401539/phi-ex99_1.htm)、[RERE](https://www.sec.gov/Archives/edgar/data/1838957/000119312526146260/rere-20251231.htm)、[SONY](https://www.sec.gov/Archives/edgar/data/313838/000119312526274893/d28719d20f.htm)、[TUYA](https://www.sec.gov/Archives/edgar/data/1829118/000110465926046399/tuya-20251231x20f.htm)、[TX](https://www.sec.gov/Archives/edgar/data/1342874/000134287426000020/tx-20251231.htm)、[VOD](https://www.sec.gov/Archives/edgar/data/839923/000119312526235425/R1.htm)。

## v2.2.0 美股真实行情记录

打开[美股版图](http://127.0.0.1:5173/#atlas-US)，搜索代码可以找到已同步的挂牌证券，包括本批缺价的股票。按来源筛选「AlphaDojo · 美股独立日线收盘」可以单独核对补入的收盘价。收盘数据按纽约交易日标识，盘中价格可能不同。使用授权行情、试用样本或本机文件时，程序保持所选来源的范围。

2026 年 12 月 20 日本机以公开模式读取 [Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs)，目录生成于 12 月 18 日 23:03 UTC。下表是这次读取的结果。股票类按目录中的股票编号统计，剔除已确认属于优先股、信托等品种的旧股票编号。全部挂牌证券另含 ETF 和其他品种，不含场外市场及测试代码。

| 范围         |   目录 | 原有报价 | 增加日线核对后 | 报价覆盖率 |  缺价 |
| ------------ | -----: | -------: | -------------: | ---------: | ----: |
| 股票类       |  5,494 |    4,989 |          5,102 |     92.86% |   392 |
| 全部挂牌证券 | 13,274 |   11,054 |         11,167 |     84.13% | 2,107 |

股票类的 5,102 个价格均对应 12 月 18 日，其中 4,986 个来自 [AlphaDojo 交易日快照](https://huggingface.co/datasets/AlphaDojo/dojo_quote)，3 个来自 EODHD 公开延迟样本，113 个来自 [AlphaDojo 独立日线](https://huggingface.co/datasets/AlphaDojo/dojo_stock_kline)。逐只回查新增的 113 份日线，末日收盘、成交量和相邻收盘涨跌幅均与界面所用报价一致。数量随交易日、上市状态和数据源可用性变化。

仍缺价的股票按每只一个主要原因统计。219 只未核实身份或证券条款，79 只主档待核实，52 只快照开盘价越界且没有通过日线核对，41 只无对应记录，1 只资料冲突。使用本次目录逐项验证单股查询代码与模拟响应，5,494 个代码均可构造请求并正确对应原编号，包括 23 个含点号的股类代码。没有逐只向单股供应商发出 5,494 次请求，代码可查询并不保证供应商有报价。

### 快照开盘价异常时如何核对

1. 本机只检查最近已收盘交易日、原快照开盘越界但有成交的候选股票。重新核对 [AlphaDojo 证券主档](https://huggingface.co/datasets/AlphaDojo/dojo_stock_info)、[SEC 发行人登记](https://www.sec.gov/files/company_tickers_exchange.json)和 [JANalytics 挂牌资料](https://github.com/JANalytics/us-stock-universe)。要求代码、交易所、美元币种、发行人、上市日和股类相符。重复记录、异名、证券编号冲突或挂牌风险标记均不补价。
2. 当批 205 个候选通过上述核对后，共用一次独立日线读取。至少要有两根连续、完整的日线，最后一根须为同一交易日。不跨越拆股、分红或复权因子变化。独立收盘必须落在快照的日内区间，快照成交额与日线成交量的比值也必须与该区间相符，容差为 0.5%。
3. 报价和图表都使用日线文件的值。涨跌按相邻收盘计算，复权口径未明。不采纳问题快照中的开盘、报价或成交量，不据此推算股本、市值、换手率和分红。日线校验失败时保留原缺价提示。
4. 这次实测读取日线分段约 26.53 MiB，完整美股目录一次同步耗时约 27 秒。网关先显示挂牌名单和已核实的行情，后续图表复用相同批次的日线缓存。不会向上游发送持仓，也不会自动转用按次收费的接口。

## 数据覆盖

### 权证、优先股和债券的发行人行业

在[美股版图](http://127.0.0.1:5173/#atlas-US)搜索 `AACIW`、`AACIU` 或 `ABXL`，可查看只读证券的发行人行业。前两项是同一发行人的认股权证和组合单位，均列为空白支票公司。第三项是债务证券，发行人行业为投资顾问。点开「核对原文」可前往该发行人的 SEC 披露页。行业说明只描述发行人的业务，不能据此判断证券的偿付顺序、权益、担保或收益。

2026 年 12 月 14 日，以 RC6 公开目录 13,278 项逐条回放。1,926 项只读证券中，原有 41 项封闭式基金的细分主题保持不变。另有 773 项获得发行人行业，涉及 436 个发行人、80 种 SIC 行业。只读证券缺少细分资料的数量从 1,885 降到 1,112。整版仍有 1,385 项缺少细分资料，其中还包括 256 只 ETF 和 17 项保留股票编号的特殊证券。统计细分资料时使用行业字段，证券大类已有标签的数量保持不变。

| 只读证券类别     | 增加发行人行业 |
| ---------------- | -------------: |
| 认股权证         |            245 |
| 优先股及存托份额 |            208 |
| 组合单位         |            187 |
| 认购权           |             71 |
| 债务证券         |             62 |

本轮复用 [Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs)、[SEC 公司代码与交易所名册](https://www.sec.gov/files/company_tickers_exchange.json)和 [JANalytics 上市公司与 SIC 资料](https://github.com/JANalytics/us-stock-universe)。本地运行时不会为这些证券另发请求。开发回放另读了一次完整 SEC 名册和 JANalytics 名册，逐条核对结果与缓存一致。详情里的 12 月 8 日是本批 SEC 名册的修改日，行情日期单独显示。

- 同一 CIK 必须能对应目录中唯一的普通股。两份 SEC 登记的公司全名和交易所必须相同，普通股还要匹配独立名册中的挂牌名称、公司原名以及 SIC 代码和行业描述。保留原始 SIC 英文描述供查询，行业中文名称由本项目翻译。
- 只读证券名称须完整包含同一发行人，并能独立识别对应证券的类型。排除子公司名称不同、同名多股类、身份有歧义、挂牌异常、目录不完整或名册超过 14 天的情况。另有 45 项涉及收购载体，来源所列行业与空白支票公司类别不一致，保持原分类。
- 新增行业的证券中，319 项原本已有价，454 项仍缺价。核对全部目录项后，编号、价格、股本、证券类别和只读资格均未改变。美股有价数仍为 11,210，缺价 2,068。排除旧编号保留的非普通证券后，5,498 项股票类中缺参考股本 503 项，其中 451 项同时缺价。

香港时间 20:16 使用默认公开网关联网复测，挂牌目录已更新至 12:01 UTC。将上述行业补充应用于上一批目录后，13,278 项记录按稳定编号逐项、逐字段与联网结果一致。

### A 类与 B 类普通股的交易日参考价

在[美股版图](http://127.0.0.1:5173/#atlas-US)中搜索 `RBRK` 或 `NMAX`，可按挂牌全名区分 A 类和 B 类普通股。股类不同，发行人的总股本和分红不能直接套到当前挂牌上。本次只补每日参考价和成交量额，保持原来的股本、分红日历和财报资格。

2026 年 12 月 14 日，以 RC5 的 13,278 项美股目录和本地保留的原始来源字段回放，最近已结束交易日是纽约 12 月 11 日。新增 ANDG、BTGO、CTEV、FIRY、FLOC、NMAX、RBRK 共 7 项，有价数从 11,203 增至 11,210，其余目录项逐项不变。包括沿用股票编号的非普通证券在内，股票类缺价从 480 项降至 473 项。排除这部分特殊编号后，5,498 项中仍有 451 项缺价、503 项缺参考股本。上述数字是回放结果，实际加载还会核对五份完整股票文件中的重复编号。

- 仅在 [AlphaDojo 主档](https://huggingface.co/datasets/AlphaDojo/dojo_stock_info)缺公司栏，但简称和[当日行情](https://huggingface.co/datasets/AlphaDojo/dojo_quote)名称均完整时，核对 [Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs)与 [JANalytics](https://github.com/JANalytics/us-stock-universe) 上的完整股类名称。两份挂牌名称须逐字相同。另与 [SEC 发行人名册](https://www.sec.gov/files/company_tickers_exchange.json)核实发行人全称、挂牌所和 CIK。同一 CIK 出现第二条登记时，即使另一代码未被应用收录，也不适用此规则。
- 仅复用已读的 [FinanceDatabase 股票资料](https://github.com/JerBouma/FinanceDatabase/tree/main/database/equities)。NMS、NGM、NCM、NYQ、ASE 五份文件都要有有效证券编号。美国发行人及美元挂牌信息须一致，美国 ISIN 及其内部 CUSIP 校验位均须通过，且编号在五份文件中只出现一次。程序不会将这个独立编号写进公开目录。资料不全、同发行人其他股类并列或身份冲突时，保持缺价。
- 除既有成交、市场和交易日检查外，要求上市日不晚于 SEC 名册日期，名册不晚于交易日且读取时不超过 14 天。价格与前收相差超过 20%、价格乘成交量与成交额相差超过 2%、已报涨跌幅偏差超过 0.05 个百分点，均排除在这轮补价之外。例如 OPTU 仍然缺价。这些限制只针对本轮证据不完整的情形。
- 本地同周日线回放中，7 项均能读取历史。BTGO 的日线末值与同日快照相同，另外 6 项存在差异，最大绝对差为 0.12 美元。图表保留独立日线，快照保留原值。更换主档、改写价格或登记证据后，原记录无法继续通过历史核对。

### ETF 份额与名称沿革

在[美股版图](http://127.0.0.1:5173/#atlas-US)的公开目录完成同步后，可在 ETF 分类中搜索 `DWAS`、`JPMB`、`EDC` 和 `EDZ`。基金更名或更新参考指数后，目录、主档和日线可能使用不同名称。参考价对应已完成的交易日。历史图沿用独立日线的原始序列，更名前后的投资策略可能不同。

2026 年 12 月 14 日香港时间 19:01 读取的美股目录包含 5,821 只 ETF，原来有 614 项缺价。对同一批数据做回放，其中 67 项通过最近完整交易日、美元、交易所、品种、同一美国 ISIN、成交、份额连续性及杠杆初筛。逐项核对发行人资料和登记沿革后，65 项得到纽约 12 月 11 日参考价。ETF 有价数从 5,207 增至 5,272，仍有 549 项缺价。美股整版 13,278 项中有价数从 11,138 增至 11,203。FTEC 的挂牌名称仅有品种，HDGE 的发行人和策略名称仍有歧义，保留缺价。

- 本轮复用 [SEC 当前名册](https://www.sec.gov/files/company_tickers_mf.json)与 [2025、2026 两期基金登记](https://www.sec.gov/data-research/sec-markets-data/investment-company-series-class-information)，核对注册人名称、CIK、系列、份额类别和代码。两份主档必须给出相同的有效美国 ISIN，同时核对其内部美国证券编号校验位。其他挂牌占用同一编号、重复代码或识别码冲突时停用本轮附加匹配。
- 名称、简称、挂牌所、上市日期、原始代码、主档和登记任一关键字段改变，都要重新复核。交易日参考价只取原始有效成交。要求正数前收，价格乘成交量与成交额的相对差不超过 2%，若有涨跌幅，与前收、价格算出的涨跌幅之差不超过 0.05 个百分点。前收只用于校验。没有根据名称或编号补造行情，未增加按基金访问上游的请求。
- 另用本地保存的同一周日线样本回放，65 项全部通过身份核对，56 项可绘制历史。其余 9 项 First Trust 产品的 12 月 11 日记录均有分红标记，复权因子与前一日不同。图表按原规则不跨分红日拼接，只有一个可用点时不画线。日线与快照来源文件不同，56 项中 17 项末值与快照完全一致，最大绝对差约 0.55 美元。没有修改历史、股本、估值口径或存档。复核摘要有效期沿用纽约时间 2027 年 6 月 1 日前的窗口。

香港时间 19:14:48 至 19:15:32 使用默认公开网关重新读取美股与分红日历。挂牌目录从 08:01 UTC 更新到 11:01 UTC，按稳定编号逐项核对，13,278 项均与回放一致。美股仍有 2,075 项缺价，参考股本 4,995 项。除息日历含 1,526 个证券的 11,246 条记录，不将此次补价的 ETF 当成普通股。

#### 核对依据

软件只保存代码和核对字段的摘要。下列补充核对在开发时完成，不会在使用时逐项下载旧年资料。发行人和监管机构未为本应用背书。

1. **10 项旧称**。以相同的 CIK、系列、类别和代码回查 [SEC 历年登记](https://www.sec.gov/data-research/sec-markets-data/investment-company-series-class-information)。[2019 年](https://www.sec.gov/files/investment/data/other/investment-company-series-and-class-information/investment_company_series_class_2019.csv)对应 FFIU、OSCV，[2022 年](https://www.sec.gov/files/investment/data/other/investment-company-series-and-class-information/investment_company_series_class_2022.csv)对应 INDS，[2023 年](https://www.sec.gov/files/investment/data/other/investment-company-series-class-information/investment_company_series_class_2023.csv)对应 DWAS、PEJ、PWB、PWV、PXE、PXI、PYZ。历史登记名称对应两份主档，最近两期登记对应挂牌全名。没有将 DWA、Dynamic 等词作为通用删词规则。
2. **3 项独立申报**。核对 [FLQL](https://www.sec.gov/Archives/edgar/data/1655589/000165558926001531/c497k.htm) 的更名后招募说明、[RAFE](https://www.sec.gov/Archives/edgar/data/141036826090111/0001410368-26-090111-index.htm) 的登记类别和 [VSLU](https://www.sec.gov/Archives/edgar/data/1771146/000199937126020108/applied-ncsrs_063026.htm) 的半年度报告。RAFE 的主档重复了完整产品名。
3. **52 项发行人资料**。另将产品页、事实表或公告中证券编号与两份主档的美国证券编号核对。下表列出代表性来源。早期文件仅用于确认沿革，均需当前登记和当日成交。

| 核对范围                   | 发行人或申报资料                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 产品名缩写、识别码及交易所 | First Trust 的 [AIRR](https://www.ftportfolios.com/Retail/Etf/EtfSummary.aspx?Ticker=AIRR)、[DALI](https://www.ftportfolios.com/Retail/Etf/EtfSummary.aspx?Ticker=DALI)、[FGD](https://www.ftportfolios.com/retail/etf/etfsummary.aspx?ticker=fgd)、[KNG 份额](https://www.sec.gov/Archives/edgar/data/1517936/000144554626007948/0001445546-26-007948-index.htm)，以及 [CALF](https://www.paceretfs.com/media/calf.pdf)、[CNRG](https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-kensho-grid-innovation-etf-cnrg)、[MGC](https://advisors.vanguard.com/investments/products/mgc/vanguard-mega-cap-etf)、[TILT](https://www.sec.gov/Archives/edgar/data/1491978/000119312526418836/0001193125-26-418836-index.htm) |
| 基金名称与策略变更         | [DDLS](https://www.wisdomtree.com/us/products/equity/ddls)、[DDWM](https://www.wisdomtree.com/us/products/equity/ddwm)、[EES](https://www.wisdomtree.com/us/products/equity/ees)、[EZM](https://www.wisdomtree.com/us/products/equity/ezm)、[JOET](https://www.sec.gov/Archives/edgar/data/1648403/000199937126026451/joet-497k_112826.htm)、[JPMB](https://www.sec.gov/Archives/edgar/data/1485894/000119312526484467/d70257d497k.htm)、[RIGS](https://www.alpsfunds.com/exchange-traded-funds/RIGS)、[RVNU](https://etf.dws.com/en-us/RVNU-municipal-infrastructure-revenue-bond-active-etf/)、[SPUC](https://www.simplify.us/etfs/spuc-simplify-us-equity-income-etf)                                                          |
| 指数与主题沿革             | [IYW 早期文件](https://www.sec.gov/Archives/edgar/data/1100663/000119312506116417/d497.htm)、[SOXX 旧称](https://www.sec.gov/Archives/edgar/data/1100663/000119312512505158/R184.htm)、[KEMQ](https://kraneshares.com/etf/kemq/)、[KGRN](https://kraneshares.com/etf/kgrn/)、[KSTR](https://kraneshares.com/etf/kstr/)、[SIXH](https://www.6meridianfunds.com/sixh)、[SIXL](https://www.6meridianfunds.com/sixl)                                                                                                                                                                                                                                                                                                                  |
| 日内目标、倍数及方向       | [EDC 和 EDZ](https://www.direxion.com/product/daily-msci-emerging-markets-bull-bear-3x-etfs) 分别对应正向和反向的三倍产品。另核对 [SDOW](https://www.proshares.com/our-etfs/leveraged-and-inverse/sdow)、[SMDD](https://www.proshares.com/globalassets/proshares/fact-sheet/prosharesfactsheetsmdd.pdf)、[UMDD](https://www.proshares.com/our-etfs/leveraged-and-inverse/umdd) 与 [QQQE](https://www.direxion.com/product/nasdaq-100-equal-weighted-index-etf)，不从代码推定方向                                                                                                                                                                                                                                                  |

### 封闭式基金的份额与持仓主题

在默认公开[美股版图](http://127.0.0.1:5173/#atlas-US)完成同步后，搜索 `BBN`、`HPI` 或 `HPS`。这类证券的名称可能含有 Bond 或 Preferred，指的是基金的投资方向。查看「基金或信托证券」可找到已核实的普通份额，详情显示细分、发行人 CIK 和美国证监会登记链接。同一基金另发的债券、优先股继续按各自条款核验。

2026 年 12 月 14 日香港时间 18:35 和 18:41 分别运行修改前后的公开数据源。两次均为同一 08:01 UTC 挂牌目录、12 月 8 日 SEC 证券登记及纽约 12 月 11 日交易日，均发出 23 次上游请求。用第一次取得的 1,926 项只读证券和原始匹配行离线回放，复核结果与第二次实际拉取一致。

- 核实 41 项封闭式基金。其中 10 项此前归为债务证券，14 项归为优先股及存托份额，7 项归为其他挂牌证券，另 10 项保留原基金类别并补充细分。41 项以外的目录行均未变动。
- 28 项取得同日交易参考价，5 项保留原价，8 项仍缺价。只读证券有价数从 852 项升至 880 项，美股整版 13,278 项中有价数从 11,110 项升至 11,138 项，缺价 2,140 项。参考股本仍为 4,995 项。新增报价不附普通股市值、股本、日线、分红或入账能力。
- 分类核对完整挂牌名称、原类别、稳定编号和 [SEC 交易所与发行人登记](https://www.sec.gov/files/company_tickers_exchange.json)，逐项对照[封闭式基金名册](https://www.sec.gov/data-research/sec-markets-data/closed-end-fund-information)或发行人资料。发行人核对来源包括 [BlackRock 基金资料](https://www.blackrock.com/us/individual/education/closed-end-funds/sec-filings)、[DFP 资料](https://www.preferredincome.com/wp-content/uploads/2026/03/DFP-Fact-Card_02282026.pdf)、[Cohen & Steers 基金资料](https://assets-prod.cohenandsteers.com/wp-content/uploads/2026/03/05153346/CFS45_CEF-Offerings_Q425.pdf)及 [GDL 文件](https://gabelli.com/wp-content/uploads/2026/06/06-26-div_GDL-PrE.pdf)。名册只证明登记身份，不能用来判断当日有无成交。
- 价格另核对挂牌所、币种、行情标题、主档全名及简称、上市日和 CIK。保留经[发行人登记](https://www.sec.gov/edgar/browse/?CIK=0001534880)核实的 ISD 旧简称，以及 [DMB](https://data.sec.gov/submissions/CIK0001565381.json) 和 [DSM](https://data.sec.gov/submissions/CIK0000855887.json) 的 Dreyfus 旧称。另查 [Eaton Vance 资料](https://www.morganstanley.com/content/dam/im/assets/publication/product-literature/eatonvanceclosedend/fundgeneral/6740.pdf)和 [WEA 基金页](https://www.franklintempleton.com/investments/options/closed-end-funds/products/90240/SINGLCLASS/western-asset-premier-bond-fund)。EIM 的交易所大类与细分不一致，仅更新分类。HPF、HPI、HPS 分别绑定独立登记，不能共享简称或价量。
- 附加路径只接受当日有效原始价量和前收。价格乘成交量与成交额的相对差最多 5%，有涨跌幅时与前收、价格的偏差最多 0.05 个百分点。前收仅校验。报价独立摘要沿用只读证券的期限，纽约时间 2027 年 1 月 1 日起停用。分类摘要于 2027 年 6 月 1 日停用，来源发生变化时提前停止匹配。以上核查不增加按证券查询的请求，也不会将行情打包。

### 资料来源

| 来源                                                                                                  | 覆盖和时间                                                                                                                | 如何使用                                                                                                 |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [Nasdaq Trader 代码目录](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs)                   | 美国多所交易所挂牌证券，包含 ETF、ADR、优先股及其他品种。文件末尾的美东时间为目录生成时间                                 | 美股默认目录，按[站点说明](https://www.nasdaqtrader.com/Trader.aspx?id=symbollookup)限本机个人非商用查看 |
| [CoinLore](https://www.coinlore.com/) [公开 API v2](https://www.coinlore.com/cryptocurrency-data-api) | 多交易所美元聚合快照，附供应商同步时间。美元成交额与市值分列                                                              | 加密地图自动按页拉取。需要联网，无需密钥                                                                 |
| [EODHD 公开样本](https://eodhd.com/financial-apis/live-ohlcv-stocks-api)                              | 只为 AAPL、AMZN、TSLA、VTI 请求延迟价及[未复权日线](https://eodhd.com/financial-apis/api-for-historical-data-and-volumes) | 美股无额外授权时使用服务商的 demo 令牌。数据来自真实上游，与本地模拟场景分离                             |
| [AlphaDojo 参考快照](https://huggingface.co/datasets/AlphaDojo/dojo_quote)                            | 公开挂牌股票、ETF 及可核实的优先股、权证、基金等只读证券，按美国已结束交易日核对。复权口径未明                            | 默认目录自动读取，时间标签为交易日。没有核实的品种保留目录                                               |
| [MarketParquet 免费样本](https://marketparquet.com/guides/free-historical-stock-data)                 | 最近七日内可取得的已完成交易日，股票及 ETF 拆股复权收盘，不含分红                                                         | 须主动选择试用。仅本机个人试看，不可商用或再分发                                                         |
| [GetMarketHistory](https://getmarkethistory.com/docs/quickstart)                                      | 用户点选单只证券时查询未复权日线，不发组合信息                                                                            | 随美股试用选项启用。仅访问免密钥预览接口，不调用付费查询                                                 |

### 美股身份与行业

- 读取完整的 [nasdaqtraded.txt](https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt)。按挂牌所、品种、原始代码和币种确定身份。跳过测试行。Nasdaq Traded 为 N 的其他市场挂牌证券仍可列出。目录超过 14 天、文件截断或时间明显超前时拒绝载入。
- 交易所和市场层级分别显示。证券类型及基金主题来自 ETF 标志和名称规则，可能误分。特殊证券可只读查看。没有承诺覆盖场外交易、退市历史、全部衍生品或全部交易场所。
- 股票行业按代码、交易所及发行人名称核对 [JANalytics 美国公开公司数据](https://github.com/JANalytics/us-stock-universe) 前八列。保留英文 [SEC SIC](https://www.sec.gov/search-filings/standard-industrial-classification-sic-code-list) 描述和代码，另按项目规则归入中文行业。名称冲突、重复代码和缺失信息不补造行业。该文件中的股本、联系方式、财报字段不参与报价和估值。行业或标签可能落后于公司重组，中文分组不代表官方行业指数。
- 先发布已获得的目录和价格，再按需要读取 [FinanceDatabase 的交易所分类文件](https://github.com/JerBouma/FinanceDatabase/tree/main/database)。按交易所及 MIC、美元币种、有效状态、品种、代码和规范化名称交叉匹配。名称比较只处理标点、公司法律后缀及常用证券表述，不接受仅有相同前缀或不同的显式股份类别。股票缺行业时优先补齐，ETF 额外显示资产类型和投资策略。基金名称规则属于主题提示，实际投资范围需另核。来源格式变化或分类表不符时保留原有资料，不改变价格。一次全市场查询最多检查十份股票或基金表，遵守同域请求间隔。分类结果在本机内存可复用 6 小时。FinanceDatabase 的 [MIT 许可](https://github.com/JerBouma/FinanceDatabase/blob/main/LICENSE)归原作者 Jeroen Bouma。
- 默认来源按纽约市场日历核对 [AlphaDojo 的证券主档](https://huggingface.co/datasets/AlphaDojo/dojo_stock_info)和参考价。与沪深、港股共用下载，详见[读取边界和校验](WORLD_ASIA.md)。先按挂牌地、代码、股份类别、币种、品种和公司名称匹配股票，已有同日精确时点时保留原报价。部分可核对的基金或信托类证券也有参考价，保持只读。点号类别股需转换为供应商的标准代码。仅有相似前缀不足以确认身份。
- ETF 在第二份主档核对后发布参考价。FinanceDatabase 没有对应的中文行业分类时也检查有效 ISIN。只要同代码、同挂牌所的两份识别码冲突，即使名称相同也保留目录，不发布临时价格。若两份主档的有效美国 ISIN 一致，允许挂牌名称和基金全称仅有 ETF、ETF Shares、Index Fund ETF Shares 等尾缀差异。其余名称保留发行人、策略、杠杆方向、系列和基准。仅有代码和相同 ISIN、挂牌名称却无法核实的基金仍可能缺价。
- 美股代码可能被不同产品先后使用。对照挂牌名、主档长短名、行情标题和可用的基金资料，发现 ETF 与 ETN 混用、明确杠杆倍数或方向不一致时暂停该项匹配，即使另外两份主档的 ISIN 一致也保留空价。
- 常规核验后仍缺价的股票和 ETF，可复用同一份主档的英文短名再次交叉核对。只接受最近一个已收盘交易日、已知上市日期、同一挂牌所、唯一代码、品种及美元币种相符且成交量额均有效的记录。新增结果沿用交易日参考价标签和日期，不补发行人市值或股本。查询独立日线时再次验证身份。
  - 未提供长名的普通股，挂牌名去掉普通股尾缀后的完整发行人名称须同时等于短名和行情英文名，保留公司法律后缀和标点。州代码需在挂牌名与短名中一致，表决权限定须由行情完整英文名确认。不能凭截断短名、中文别名或同名发行人确认股类和存托凭证。
  - ETF 须有完整主档长名，与挂牌名称仅差 ETF 和 Fund 或 Index Fund 的尾缀，并且短名或行情英文名必须完整重复挂牌名。此补充路径不使用杠杆、反向、显式类别或系列的近似匹配。
- 默认模式还会复用已读取的主档和交易日快照核对其他只读证券，不额外发起逐只请求。新增匹配要求最近一个已收盘美股交易日、美元币种、相同挂牌所、唯一代码、可核实的发行人或产品名称，以及通过价量校验的成交量和成交额。只读证券保留原有代码、类别与编号，不沿用发行人普通股的市值或股本，不开放日线或记账。
  - 优先股将挂牌代码中的美元符号转换为报价代码的连字符和 P，再分别核对挂牌名、证券主档和报价描述。系列或股类按文字确认，不能从代码末位推断。票息、存托比例、累积属性均有披露时不得冲突。债务证券还须有相同的非零票息和一致的未来到期年份。
  - 权证、组合单位、认购权要分别核对挂牌名与报价描述中的品种。跳过不明分批条款、已过期日期、相似发行人和错配主档。交易所交易票据必须在挂牌名和 FinanceDatabase 中题名相同，并与 AlphaDojo 的有效 ISIN 一致，仍按票据显示。

### 收盘样本边界

[网站条款](https://marketparquet.com/terms)允许下载指定免注册试用文件。[样本页末尾说明](https://marketparquet.com/guides/free-historical-stock-data)明确免费文件不含[购买档案后的使用许可](https://marketparquet.com/license)。本选项供个人试用地图，禁止商用、转发原始数据或随软件打包。不得把试用价当成实时成交、投资建议或正式账本定价依据。

- 按内置美国休市表、半日市和纽约夏令时选取最近已收盘交易日。时间标记是该日常规收市时刻，不代表逐笔成交时间。价格加载失败时保留目录。只有文件缺失（404）时尝试上一交易日，注明滞后。授权错误、限流、未知日历或格式变化不会触发逐股付费补齐。
- 按类别读取当日和前一交易日文件，经 [hyparquet](https://github.com/hyparam/hyparquet) 解码。每个文件最多 2 MiB，最多 5 万行，只允许指定日期和类别的官方签名对象重定向，不转发其他来源的密钥。校验列结构、日期、品种、成交量和价格区间。重复、零成交和无效行不参与匹配。本机最多保留每类最近两天的已解析价格与成交量，正常情况下 30 分钟内刷新可复用。涨跌幅只比较相邻两份同类样本，无比较基准则留空。
- 历史图来自另一供应商，使用未复权原始日线。不同收盘方法、拆股和行情覆盖可能造成价格差异，两个序列不得拼接。[GetMarketHistory 限额](https://getmarkethistory.com/docs/limits/)允许每地址 30 秒一次指定日期查询，最近 100 根预览最多每分钟 30 次。网关每 31 秒至多发起一次近一年查询，期间手动选择其他证券只请求最近 100 根，每次至少间隔 2.1 秒。拒绝跨证券身份、补缺行、重复日期和未收盘当日。遇到限流按 Retry-After 等待。[使用条款第 5 节](https://getmarkethistory.com/docs/terms/)涵盖免密钥接口，禁止再发布原始行情。

### 其他可选美股行情

所有凭据只在本机网关的环境配置中填写。仅在已获得相应访问、使用和显示权限时启用。优先次序为手动选择的收盘试用、东方财富、腾讯、Alpaca、EODHD。试用模式仅使用对应的样本与历史源。付费或受限源失败不自动改用其他计费路径。

| 开关或凭据                                              | 访问范围                                                                                                                                                                                                                                         |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `EASTMONEY_QUOTES=true` 或用户单独选择扩展源            | 经授权读取东方财富延迟快照，按 100 条分页，对照纳斯达克、纽交所、纽交所美国板与挂牌代码。行业与日线仅在返回有效时显示。遵守[东方财富声明](https://about.eastmoney.com/home/legal)                                                                |
| `TENCENT_QUOTES=true`                                   | 腾讯财经美股代码每批最多 50 个，只按需取快照。时间按美东解析。字段与时间约定缺少稳定的官方 API 保证，须自行具有相应许可                                                                                                                          |
| `ALPACA_API_KEY` 和 `ALPACA_API_SECRET`                 | [IEX 单场所](https://docs.alpaca.markets/us/docs/about-market-data-api)的[快照](https://docs.alpaca.markets/us/reference/stocksnapshots-1)与[日线](https://docs.alpaca.markets/us/reference/stockbars)，按需每批至多 50 个，不代表全市场合并成交 |
| 以上两个 Alpaca 凭据再加 `MARKETVERSE_ALPACA_SCAN=true` | 打开美股普通目录时按所有板块的受支持股票及 ETF 代码取一轮快照。按当前约 11,400 个代码估算，一轮约 228 次接口请求。可能消耗套餐额度                                                                                                               |
| `EODHD_API_TOKEN` 且 `EODHD_FULL_MARKET=true`           | 点选行情及单股历史可消耗授权额度。实时接口按最多 15 个代码分批，请先核实套餐计费                                                                                                                                                                 |
| 以上两个 EODHD 配置再加 `MARKETVERSE_US_EOD_BULK=true`  | 加载目录时会发出一次[美国日终批量请求](https://eodhd.com/financial-apis/bulk-api-eod-splits-dividends)，按服务商说明可消耗 100 次调用额度。只使用原始收盘，日期按 UTC 零时编码，不虚构涨跌幅                                                     |

### 一次加载各板块的授权价格

在项目根目录的本机 `.env` 写入已获许可的设置后重启，打开美股版图即可。无需逐街区点选。单独配置 EODHD 或 Alpaca 凭据不会开启整市查询。主动选择个人试用、扩展源或自备文件时，不额外调用这两种付费批量路径。网关只发送公开挂牌代码或交易所及日期。账户额度与授权由使用者自行核对。

- 东方财富采用沪深港美共用的请求间隔，至少 900 毫秒。正常分页结束后，仅为未列出的受支持代码按每批最多 100 个查缺。已出现但缺价的代码、交易所不明的证券及不支持的特殊代码不补查。整页重复、连接失败、拒绝访问或限流时停止本轮，保留已收到的数据。不尝试绕过上游页数和访问限制。收到限流时等待至少 120 秒，遵守更长的 Retry-After。
- Alpaca 扫描使用每批最多 50 个代码的快照，最小请求间隔为 500 毫秒，与手动请求共享该来源的限速。业务端按可用的额度和重置时间头停止后续请求。网关未收到页面心跳时会取消加载。普通版图缓存约 15 分钟，过期后重新打开或中断后重新进入会发起新一轮。常规账户的 IEX 覆盖限于单一交易场所，流动性不足时可能缺报或成交时间较早。
- EODHD 整市批量下载要求相应的日终套餐，免费套餐不含此服务。按[供应商更新时间说明](https://eodhd.com/financial-apis/api-for-historical-data-and-volumes)，程序在交易日常规收市三小时后才切到该交易日。考虑美东夏令时和半日市，收市至切换前仍按上一个已就绪的交易日查询。请求指定日期，不带逐股代码。返回交易日不同、币种冲突、重复、价格异常和明确零成交的行不使用。遇到未知日历时不发起请求。
- EODHD 美股和[港股](WORLD_ASIA.md)开关独立。每市场每个交易日整批请求消耗 **100 次调用额度**。同一网关进程、同一凭据与日期共用内存结果，包括并发标签页。请求一经发出，即使断线或失败也不会自动重复，也不会按只付费补查。重启网关或更换凭据会丢失复用记录，再打开市场可能再次扣额。手动查询单股和刷新本区另计。

### 加密资产标识与进度

- 采用 CoinLore 数字编号建立稳定 ID，避免同代码代币相互覆盖。本版沿用 [CoinLore v2 筛选数据和赛道词表](https://www.coinlore.com/cryptocurrency-data-api)，在本机执行归类规则（源码包内的 `packages/market-engine/src/server/world/cryptoSectors.ts`）。归类不会新增网络请求，也不改变价格、持仓标识或成交量。
- 标有「项目归类」的资产须同时匹配数字编号、区分大小写的代码和完整 `nameid`。例如 [Render](https://rendernetwork.com/) 归入智能计算，[PAXG](https://www.paxos.com/assets/paxg) 和 [USDY](https://ondo.finance/usdy) 归入链上资产。[USDf](https://docs.falcon.finance/resources/frequently-asked-questions-faq/) 和 [USDe](https://ethena.fi/) 单列合成美元。[BFUSD](https://www.binance.com/en/academy/articles/what-is-bfusd) 归入金融服务。稳定币分组参考 [EURC](https://www.circle.com/eurc)、[GHO](https://aave.com/gho)、[USDtb](https://usdtb.money/) 和 [FIDD](https://www.fidelity.com/learning-center/trading-investing/fidd-stablecoin) 等项目说明。分组只表示主题，不能据此判断当前锚定、储备或可赎回性。
- 其余资产优先读取 `sector_ids`。保留最多四个来源标签，判定赛道所用的标签排第一。教育、公益、医疗、能源等分别映射，仅有治理标签时归入社区治理。仅凭预挖或免手续费无法确定赛道。
- 只有来源明确返回空标签数组、资产名称与 `nameid` 规范化后一致，且命中单一主题完整词语时，才会出现「名称主题」和对应词语。v0.8.4 在 151 页完整回放结束时多识别了 345 项，新增识别要求全目录内名称与标识别名无冲突，分批加载的结果保持原样。此类结果适合查找线索，可能与实际用途不符。规则不按交易代码、价格或币名中的 USD 推定稳定币。名称有冲突、标签缺失或证据不足的保留为其他加密资产。
- 按服务返回的 next_start 读取所有分页，每页至多 100 个，扫描、批量价格与单币历史共用至少 1.05 秒的请求间隔。首批即发布，后续分段更新。扫描期间总数改变、排名漂移、重复编号或中断会标示不完整。本机可在 15 分钟内从未完成页恢复。重新扫描会按编号去重。
- 各页同步时间可不同，超过一天、未来时间和无效价格不参与报价。成交额为过去 24 小时的美元金额，不作原币数量。价格非逐笔，日线仅含最近 365 天已完成的 UTC 日。上游收录不等于全球所有链上发行项目，不保证可交易性、质量或流动性。

## 验证与复现

2026-12-14 香港时间在本机分别执行了独立数据源探测。以下数字仅是当次结果，不是固定名单、价格保证或未来覆盖承诺。

- Nasdaq Trader 文件创建时间为 2026-12-11 18 时 02 分（纽约）。剔除 38 个测试品种，获得 13,292 条，含 5,531 个股票类、5,834 个 ETF 类、1,927 个其他品种。通过名称、市场及代码核对 5,046 个 SIC 描述。补充其他来源和基金主题、复核发行人业务后，5,498 个普通股票类均有细分。5,578 个 ETF 类有细分。EODHD 公开快照 4 项有效，AAPL 日线 250 根。
- 默认来源合计 10,966 项有价，包括 5,036 项股票类、5,187 项 ETF 和 743 项只读证券。股票类分母按 5,498 项统计，原编号中有 33 项现按特殊证券处理。其余 2,326 项仅显示目录。AlphaDojo 提供 10,962 项，其中 5,186 项 ETF 有参考价，原有匹配中 4,244 项通过两份主档的 ISIN 复核，另有 51 项 ISIN 冲突未使用。日期均为 12 月 11 日。
- 本轮按完整名称和主档交叉核对增加 23 个股票类与 10 个 ETF 交易日参考价，不新增股本或市值。因产品类别、名称或杠杆冲突撤下 CAPE、GBUG、UGLD 和 USLV 的参考价，净增 29 项。
- v0.8.3 相比 v0.8.2 净增 530 个有价品种。新增 51 个 ETF，撤回 4 个识别码冲突的 ETF 参考价。新增只读证券 483 项，包括 220 项优先股及存托份额、84 项权证、47 项组合单位、33 项基金或信托、32 项交易所交易票据、各 16 项债务证券、认购权和合伙份额，以及 19 项其他挂牌证券。
- 主动试用 MarketParquet 后，12 月 11 日样本匹配 5,394 个股票和 5,830 个 ETF，有 11,149 项可计算相邻收盘变化。GetMarketHistory 的 AAPL 近一年数据返回 250 根。样本与历史源的收盘价存在差异。
- CoinLore 初次返回 100 项约 1 秒，151 页完成约 159 秒，BTC 历史 365 根。低流动性或零报价可保留身份。12 月 14 日另取 151 页做同一批次对照，共 15,045 个不同编号及 15,032 个正美元报价。旧规则分组 4,192 项，新规则按来源标签分组 4,184 项、按项目身份分组 103 项，另有 1,223 项标为「名称主题」。在完整目录回放中，[资料标签](CRYPTO_LABELS.md)另补 128 项，含 Amberdata ARC 88 项、CoinSpectrum 17 项、SI 15 项和 Tribulnation 8 项。四类共 5,638 项，剩余 9,407 项保留为其他加密资产。按当次市值顺序，前 100 项有 93 项来自标签或项目归类，3 项仅有名称主题。
- 有凭据的 Alpaca、EODHD 个人行情及需要许可的美股腾讯、东方财富路径仅用合成响应验证。本次没有使用私人令牌进行实际计费或订阅验证。

本机复现可先运行以下不联网的单元测试，然后从真实地图依次打开美股公开目录、个人收盘样本和加密资产。检查各来源标签、价格覆盖数、样本日期、单股历史与分页进度。无需下载数据文件写入仓库。

```powershell
pnpm.cmd exec vitest run packages/market-engine/src/server/world/us.test.ts packages/market-engine/src/server/world/usFinance.test.ts packages/market-engine/src/server/world/usSecurities.test.ts packages/market-engine/src/server/world/usExtraIdentity.test.ts packages/market-engine/src/server/world/dojoHistory.test.ts packages/market-engine/src/server/world/usSample.test.ts packages/market-engine/src/server/world/usBulk.test.ts packages/market-engine/src/server/world/crypto.test.ts apps/gateway/src/feeds.test.ts
```

## 美股、港股与沪深公开版图的独立日线

公开版图的个股图表和符合条件的缺价核对共用 [AlphaDojo 日线表](https://huggingface.co/datasets/AlphaDojo/dojo_stock_kline)。打开真实市场后，若有符合条件的异常快照，网关可以提前读取日线。其他情况下在选择已有有效价格的股票或 ETF 并点击日线时读取。发布者在[字段说明](https://huggingface.co/datasets/AlphaDojo/dojo_stock_kline/blob/main/README.md)标注 Apache-2.0。这是第三方汇编数据，复权方式和历史完整性未得到确认。项目仅在本机按需读取，不附带行情文件，数据集许可也不提供交易所授权。

**读图时请区分两个价格。** 折线使用日线表的 `1D`、`bar_time` 和 `close`，交易日编码为 UTC 零时。详情的参考价或快照保持原值。日线不接入估值、不回填缺价、不追加最新报价，也不作为复权收益依据。2026 年 12 月 11 日的 NVDA 日线末点为 127.39，另表参考价为 127.53，两者各自保留。

- 只对有 AlphaDojo 参考价的美元美股、港元港股、人民币沪深证券，以及有上交所沪深有效快照的对应证券开放。已配置的独立行情、样本及自备文件沿用各自路径。北交所和其他币种的港股柜台不纳入。
- 检查挂牌交易所、代码、币种、品种及名称，适用时核对 ISIN。所测日线文件的交易所和名称列为空，身份依据已核对的同源证券主档及报价表。日线若另有名称或交易所，遇到冲突就舍弃该日。存在首个交易日记录时，排除上市前的行。
- 截止日为主档对应的最近已收市交易日，最多允许落后一个已完成交易日。按各市场日历倒序检查最多 30 个交易日，有两个以上连续有效点才显示。要求收盘价、同日成交量和累计调整因子为正。重复、缺报、零量或无效数据均中止回溯。遇到拆合股、分红标记或累计因子变化，截取最近一段，不跨越公司行动重算。
- 若末点与该日同源参考价的相对差异超过 5%，隐藏整条曲线。上交所同日收市后的快照也进行此项比对。5% 是项目为减少不同价格口径造成的误读所选的保护阈值，不代表市场涨跌限制。实际报价始终保留。
- 只从经过核验的文件地址按范围读取文件尾和最后一个行组的三个列块。向上游请求时不携带个股代码、用户持仓或私人密钥。实测首次额外传输约 21.92 MB，日线传输上限 41 MiB。若沪深快照尚无配套证券主档，另请求约 13.88 MB 的证券及参考价资料，两部分合计上限 106 MiB。网关在同一主档下跨市场合并并发请求，精简后的日线最多缓存 15 分钟，收市日切换时失效。普通失败暂停至少一分钟，限流按上游更长的等待时间执行。

2026 年 12 月 14 日香港时间，用 12 月 11 日的本机公开版图逐项核对。下表分母是该轮已有上述来源报价的股票与 ETF 数量，实际覆盖会随市场和文件更新改变。

| 市场 | 已有报价 | 可显示日线 | 其中股票 | 其中 ETF |
| ---- | -------: | ---------: | -------: | -------: |
| 美股 |   10,230 |      9,954 |    4,969 |    4,985 |
| 港股 |    2,113 |      1,924 |    1,869 |       55 |
| 沪深 |    6,967 |      5,202 |    5,202 |        0 |

其中 17,076 个证券有至少两日连续蜡烛图，共 116,604 根。美股 9,950 个、港股 1,924 个、沪深 5,202 个。其中 70 个证券的蜡烛少于收盘点，CARK、CCII、IBGB 和 WENN 只有收盘线。以上使用实际日线文件和同一交易日的目录样本。美股登记资料使用此前本机复核过的文件，沪深使用当天开盘前仍能读到的完整上一交易日快照。行情日、证券目录、上游文件的行组划分均会影响下次读取。

可以单击、触摸或使用左右键查看交易日。Home 与 End 跳至最早和最近一天。图中上半区显示开高低收，下半区柱高按可见日期内的最大成交量缩放。颜色比较同日收盘和开盘，沿用城市的红绿设置。长序列提供 20、60、120 日及全部可用数据的显示范围。

- AlphaDojo 每根日线取同源 `open`、`high`、`low`、`close` 和 `vol`。开盘和收盘必须在日内区间内。逐个交易日与原收盘序列核对，只显示最近连续的一段。复权口径及成交量单位未注明，不据此计算成交额或换手。额外列缺失、格式不符或超过预算时，优先保留原收盘图。若行情源直接拒绝分段读取，则不绕过限制。
- EODHD 的原始开高低收价格未复权，成交量只按拆股调整，详见[来源方法](https://eodhd.com/help/methodology)。不会与另一份资料拼接。若遇非交易日、缺失的交易日、未收市、无效的量价区间或日历未知，只提供能连续核实的末段。收盘线仍使用原有数据。

表中按原证券编号统计，含 11 个保留历史的信托。合计 17,080 项有 2 至 8 个点。腾讯控股、贵州茅台、平安银行、NVDA、BRK.B 和 QQQ 各返回 7 点。没有足够数据时不绘制替代曲线。可离线复现校验规则。

```powershell
pnpm.cmd exec vitest run packages/market-engine/src/server/world/dojo.test.ts packages/market-engine/src/server/world/dojoHistory.test.ts
```

## 美股挂牌状态、非普通股与新增的交易日参考价

[纳斯达克挂牌目录](https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt)的 Financial Status 反映发行人状态。仅在完整表头、挂牌所为 Nasdaq 且证券记录唯一时，按目录生成时的纽约日期标注。根据[官方字段说明](https://www.nasdaqtrader.com/trader.aspx?id=symboldirdefs)，D 表示未满足持续上市要求，E 表示监管文件逾期，Q 表示提交破产申请。H 同时涉及 D 和 E，G 涉及 D 和 Q，J 涉及 E 和 Q，K 涉及三项。N、空白、未知代码及其他挂牌所不显示提示。状态本身不能判定交易暂停、退市或报价失效。

2026-12-11 18:02 美东时间的目录中，有 389 个证券条目带提示，含 D 347 项、E 27 项、H 15 项。其中 337 项为股票类，另有 52 项为权证、组合单位、认购权或债务证券。一个发行人可有多个条目。

原编号为股票的证券中，按完整挂牌描述再识别出 13 项基金或信托证券、8 项优先股及存托份额、7 项结构化证券。保留原编号、行情和历史查询资格，排除普通股口径的参考股本、上游申报股本及除息日历。本次 11 项已有报价的信托保留价格，撤去按普通股股本口径取得的市值。单独出现 Trust、受益份额、Series 或代码后缀不足以改变分类。该规则不涵盖全部封闭式基金。

同一交易日另有 11 个普通股标的通过身份复核。6 项按完整系列、跟踪组或表决权描述核实，3 项按州或国家限定核实，另有 2 项限于公司名中的 The 位置或 plc 法律后缀。挂牌名称与英文行情标题必须完整对应，主档发行人长名须一致，截断的短名不能单独作为依据。沿用代码、挂牌所、品种、美元、上市日、最近交易日及成交量额检查。新增匹配还要求参考价乘成交量相对成交额的偏差不超过 10%，波动较大时可能留空。此路径仅补交易日参考价，查询历史时重新核对身份，不推断股本、市值或上市公司事件。全部检查复用原有下载，不增加逐只查询。

## v0.8.7 美股剩余参考价的身份复核

v0.8.7 只在美股默认公开目录中补充已结束交易日的 AlphaDojo 参考价。保留证券原编号、顺序和已有报价。新增记录须满足交易所、代码、品种、美元币种、上市日及成交量额检查。价格乘成交量相对成交额的偏差不得超过 10%。标有挂牌风险、身份冲突或缺少必要证据的候选继续留空。此路径不推算市值和股本。

- **基金全名核对。** 复用 FinanceDatabase 的完整名称与有效美国 ISIN。没有主档长名时，要求未截断的英文短名、行情标题与挂牌全名一致。登记信托前缀须重复相同的发行人名称。市政债 ETF 的商标拼写差异须由相同 ISIN、完整到期年和产品名称共同确认。
- **发行人与证券条款。** [SEC 交易所目录](https://www.sec.gov/files/company_tickers_exchange.json)必须有唯一代码、相同挂牌所和完整发行人名称。普通股同时核对 JANalytics 的挂牌名和公司名，不接受仅凭截断短名识别的股票或有股类歧义的名称。债务证券须核对票息、债种、偿付顺位、重置条款和未到期年份。优先证券的存托份额须核对票息、存托比例、系列、明确标示的类别和累计属性冲突。这些特殊证券仍只读。
- **ETF 更名。** [2025 年和 2026 年的年度登记表](https://www.sec.gov/data-research/sec-markets-data/investment-company-series-class-information)与[当前基金目录](https://www.sec.gov/files/company_tickers_mf.json)必须具有相同的 CIK、Series ID、Class ID 和挂牌代码。两年登记实体不变，系列与份额名称在各自年度内一致，挂牌名、行情标题和独立主档分别对应可核实的新旧全名。上市日晚于较早快照、数字变化、杠杆或方向不明时不采用。当前年度组合仅用于 2026-06-01 至 2027-05-31 的交易日。SEC 提醒登记信息可能滞后，单靠登记表不能证明证券仍在交易。

先发布无需追加请求的目录。存在候选时才从 SEC 的固定公开目录读取最多 4 份文件，遵守[自动访问说明](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data)。网关用 MarketVerse 和读取用途声明身份，不发送个人联系方式、密钥、持仓、搜索词或所选证券。串行请求起始间隔至少 1.1 秒，每份限 6 秒，整组预算 14 秒。拒绝访问或限流时停止尝试，至少暂停 10 分钟并遵守更长的 Retry-After。动态文件限 14 天内更新，内存复用 6 小时，年度表复用 24 小时。任一证据不可用时保留独立核实的结果。用户已配置的其他报价源和发行人申报查询仍按各自授权路径工作。

**2026-12-11 交易日核对。** 13,292 项目录中，已有的 10,821 条报价逐字段不变。新增 71 条，共 10,892 条有价，2,400 条仅有目录。其中无需新增请求的 ETF 7 条，SEC 发行人目录核实普通股 3 条、债务证券 21 条、优先证券存托份额 11 条，跨年基金登记核实 ETF 29 条。按界面品种口径计，股票类有价 5,016 / 5,503，ETF 5,133 / 5,834，其他证券 743 / 1,955。AlphaDojo 提供 10,888 条，其余 4 条来自 EODHD 公开样本。

新增股票和 ETF 查询日线时，须保留同一批次的已核实报价和主档，重新核对证券身份与成交字段。失效后不能仅凭相同 ISIN 或代码进入图表。实测 BSMQ、APRT 分别返回 7 根，BBP 返回 8 根。PLGO、GOLY 当次未取得有效序列，AIZN 等只读证券不开放日线。

离线专测可运行 `pnpm.cmd exec vitest run usRegistry.test.ts usRegistryIdentity.test.ts usSecurities.test.ts dojoHistory.test.ts`。

## v0.8.8 美股业务复核

美股目录额外提供中文业务细分 `usBusiness.detail`。它可用于展示、搜索和建筑分组。原有英文行业与 [SEC SIC 代码](https://www.sec.gov/search-filings/standard-industrial-classification-sic-code-list)仍保存在 `industry` 中。业务分组是本项目的判断，不能证明某证券可交易或已恢复正常挂牌。

2026-12-11 的公开目录回放中，原有 5,503 项股票类里有 53 项缺大类、56 项缺细分，两者合计涉及 57 个不同标的。逐项复核后，5 项确认为基金或信托，剩下 5,498 项股票类均有行业与细分。另有 54 项已有 SIC 的证券调整了行业分组。17 个此前未归组的非普通证券只归入“其他证券”，未推断其主营业务。这些数字描述本次目录，不能保证以后新增证券都有细分。

- **发行人材料。** 例如 [GEO 的公司结构公告](https://investors.geogroup.com/news-releases/news-release-details/geo-group-announces-change-corporate-structure)及[年度报告](https://www.sec.gov/Archives/edgar/data/923796/000119312526116047/d923550dars.pdf#page=118)确认公司已停止采用 REIT 结构。挂牌名照录，业务归入工业。[TRLN 的合并公告](https://www.sec.gov/Archives/edgar/data/1162194/000119312526490415/d11490dex991.htm)用于确认肿瘤药物业务，目录原有的 D 状态仍然显示。
- **基金和信托。** 结合 [SEC 封闭式基金名册](https://www.sec.gov/data-research/sec-markets-data/closed-end-fund-information)、[BCX 基金文件](https://www.sec.gov/Archives/edgar/data/1506289/000119312526381467/d154656dncsrs.htm)、[GLU 基金页](https://gabelli.com/ticker/glu/)及 [CODI 联合申报](https://www.sec.gov/Archives/edgar/data/1345122/000134512626000067/codi-20261101.htm)，BCX、ETO、GLU、SOR 和 CODI 保留原编号，以 `usNonCommon: 'trust'` 标识。前四项是封闭式基金，CODI 为控股信托受益份额。均排除普通股股本等数据。PNNT 和 SAR 在 [SEC 业务发展公司名册](https://www.sec.gov/open/datasets-bdc.html)中独立核对，仍归金融。
- **多源业务核对。** 复用同一轮已取得的 [SEC 交易所名册](https://www.sec.gov/files/company_tickers_exchange.json)、[FinanceDatabase](https://github.com/JerBouma/FinanceDatabase/tree/main/database/equities)、[AlphaDojo](https://huggingface.co/datasets/AlphaDojo/dojo_stock_info) 和 [JANalytics](https://github.com/JANalytics/us-stock-universe)。按逐项核查过的证据组合，比对发行人名称与 CIK、交易所、股类、原始行业及相关主档。LSPD 的旧名不作依据。已有 SIC 的 54 项须四方资料与最近已收盘交易日的参考价同时相符，才可调整行业。例如医疗保障计划与宠物保险分开处理，支付业务须有独立细分印证，[MA 的 8-K](https://www.sec.gov/Archives/edgar/data/1141391/000119312526261669/d128075d8k.htm)还须能核实挂牌的 A 类。不会按 SIC 整组改写。
- **有效期与回退。** `asOf` 是本次业务复核的资料基准日。当前纽约日期及目录的纽约日期均须落在 2026-12-11 至 2027-05-31。到期须人工复核，目录不完整、证券重复或所需字段有变则沿用原始分组。为避免过期后误认普通股，已确认的 5 项基金及信托身份仍由完整挂牌名和原编号单独校验。复核清单在 `packages/market-engine/src/server/world/usBusinessEvidence.ts`，以 SHA-256 摘要的前 128 位锁定精确字段，不分发原始批量行情。仅使用既有请求，未增加网络访问，也不改变报价、持仓编号或历史取价权限。

```powershell
pnpm.cmd exec vitest run packages/market-engine/src/server/world/usBusiness.test.ts packages/market-engine/src/server/world/usRegistry.test.ts packages/market-engine/src/server/world/usRegistryIdentity.test.ts packages/market-engine/src/server/world/usFinance.test.ts packages/market-engine/src/server/world/referenceListings.test.ts
```

## v0.8.9 美股交易日参考价的补充复核

仅在美股默认公开目录完成后，检查尚无价格且没有身份冲突的股票类与 ETF。复用本轮已读取的 AlphaDojo、FinanceDatabase 和 SEC 资料，不增加请求，不逐项查询。发行人公告用于人工核对，程序运行时不会访问公告。代码和身份字段摘要保存在 `usPriceEvidence.ts`，不打包原始目录、行情、ISIN 或基金登记表。

- 股票类须同时核对 Nasdaq 挂牌全名、交易所、股类、AlphaDojo 主档与报价标题、[SEC 发行人身份](https://www.sec.gov/files/company_tickers_exchange.json)、FinanceDatabase 的独立名称、国家和有效 ISIN。有 JANalytics 原名时一并锁定。股票主档可能缺少 ISIN，不能将 FinanceDatabase 单方提供的 ISIN 视作双源匹配。本次 20 项包括 2 项已明确标为房地产投资信托的证券。
- ETF 要求 AlphaDojo 与 FinanceDatabase 提供相同的有效美国 ISIN。[两期年度登记](https://www.sec.gov/data-research/sec-markets-data/investment-company-series-class-information)的注册人必须一致，与[当前基金名册](https://www.sec.gov/files/company_tickers_mf.json)核对同一 CIK、Series ID、Class ID 和挂牌代码。仅对逐项核实的基金允许登记份额名为 `ETF Shares`。原有通用更名规则仍要求系列名与份额名一致。
- 本次 54 项 ETF 包括 [Northern Trust 的 16 项指数产品](https://www.sec.gov/Archives/edgar/data/1491978/000207184426000977/flexsharestdtf497k08072026.htm)及 [BNDC](https://www.sec.gov/Archives/edgar/data/1491978/000207184426000991/flexsharesbndc497k08072026.htm)、[State Street 的 13 项](https://www.sec.gov/Archives/edgar/data/1064642/000119312526424022/d447423d497k.htm)和 Vanguard 的 11 项（[指数基金](https://www.sec.gov/Archives/edgar/data/36405/000003640526000386/f45788d1.htm)、[Mega Cap Value](https://www.sec.gov/Archives/edgar/data/52848/000005284826000831/f45791d1.htm)、[Mega Cap Growth](https://www.sec.gov/Archives/edgar/data/52848/000005284826000832/f45811d1.htm)）。另 13 项通过完整登记核对名称重复、后缀、历史名称或基金份额的写法差异。

复核自纽约日期 2026-12-11 起生效，2027-06-01 停用，更新须重新核对目录、主档、发行人及份额资料。任何纳入摘要的字段变化、资料缺失、挂牌风险或前序校验失败都会使该项失效。只显示最近已结束交易日的原始参考价，保留原编号和已有报价，不推算市值或股本。独立日线须在同一主档上再次复核身份，并继续遵守分红、拆股、因子变化和连续性检查。

**2026-12-11 交易日离线回放。** 原有 10,892 条报价保持不变，新增 20 条股票类和 54 条 ETF 参考价。13,292 项中有价 10,966 项，其中股票类 5,036 / 5,498，ETF 5,187 / 5,834，其他证券 743 / 1,960。新增项目中 71 个通过近期日线检验，FPE、FXH 和 FXO 最新交易日出现分红和因子变化，保留参考价，暂不提供跨分红的走势图。测试可运行 `pnpm.cmd exec vitest run usPriceReview.test.ts usRegistry.test.ts usRegistryIdentity.test.ts dojoHistory.test.ts`。

## v0.8.9 加密资产的平台标签

在加密资产市场选择「平台标签」，或点击收录数字后选择「加密平台标签」。可以叠加行业、市值、24 小时成交额和名称搜索。2026 年 12 月 14 日香港时间 9 时读取完整 151 页，15,045 个不同编号中，1,030 项有标签，共 88 种拼写。86 项有多个标签，各平台结果不能相加。可在详情展开并查阅来源。多平台资料可能包括桥接项目，不能据此确定原生链、代币合约或转账网络。运行时不请求第三方标签接口。详见[来源和许可](CRYPTO_LABELS.md)。

### 在同代码项目间切换

加密市场会在整个已接收的目录中查找相同代码，忽略全半角、大小写和空白。即使当前行业、平台或报价筛选隐藏了另一个同码项目，详情也会列出它的名称与 C 编号。点击该条目会重置筛选并按完整 ID 定位。2026 年 12 月 14 日的样本中有 100 组同码项目，共 200 项。例子为 Stacks（STX · C48569）和 Stox（STX · C2827）。记录持仓时务必核对名称与编号。

24 小时美元成交额分档把来源报零与正数小额、未提供的记录分开。另有「全部正成交额」选项和成交额降序。实测 3,730 项正数、11,302 项报零、13 项无有效价格。来源报零不能说明全球无交易或交易平台停牌。报价范围可以单列已报价但未提供 24 小时涨跌幅的项目。

## v0.8.10 美股缺价原因

美股默认公开目录加载完成后，可按“缺价原因”查阅当日资料。每条提示只包含来源、最近已结束的交易日及原因。日期按美股交易日显示。AlphaDojo 是本次比对的快照来源，“代码格式暂不支持”和“当日未找到对应行”不表示来源认定该证券停牌或退市。

- 仅处理没有报价的证券。上一交易日已有可用参考价、其他来源已有价格、尚在加载、缺少有效当日样本或目录日期落后的情况均不添加原因。授权通道不走此流程。
- 复用已取得的当批资料。先检查代码格式、完整挂牌标识、重复项、活跃主档和交易所，再检查证券身份。代码相同不能证明身份。普通股需核对 SEC 发行人、行情及挂牌全称。ETF 需核对两份独立资料的有效 ISIN、名称和杠杆方向。证券条款不够明确、旧发行人短名仍有疑问或挂牌带风险时，不把同代码记录的零量和开盘异常归给该证券。
- “同日快照零成交”要求成交量和成交额都明确为零。“开盘超出高低区间”表示开盘落在该日快照最高价与最低价范围之外。两类提示都描述数据文件，不据此认定停牌、无法成交或上市状态。待核实项目可能有多处问题，每条只展示一个原因。
- 不发送未经核实的价格、成交量或金额，不根据前收、涨跌幅或独立日线补用数据。提示不影响报价、股本、日线、持仓和估值。

**2026-12-11 离线回放。** 原有 13,292 项的顺序、编号和 10,966 条报价不变。2,326 项缺价证券中，格式暂不支持 157 项、当日未找到对应行 437 项、主档未核实 208 项、同日快照零成交 114 项、开盘超出高低区间 94 项、资料冲突 134 项、身份或条款待核实 1,182 项。计数以实际能证明的证券身份为限，原始同代码记录中的异常不能直接套用。

相关离线测试可运行 `pnpm.cmd exec vitest run usGap.test.ts usSecurities.test.ts usPriceReview.test.ts dojo.test.ts dojoHistory.test.ts`。

### 美股名册中的代码切换

本机检查的 Nasdaq Trader 名册创建于美东 2026 年 12 月 13 日 20:42，两个条目将新证券名称与旧代码并列。交易所公告列出的市场切换日为 12 月 14 日。公告安排不能证明新代码已经成交或旧代码已退市。

- [NXTC 的交易所公告](https://www.nasdaqtrader.com/TraderNews.aspx?id=eca2026-933)与[发行人登记文件](https://www.sec.gov/Archives/edgar/data/1661059/000110465926136530/tm2631765d1_8a12b.htm)记载 NextCure 与 Avere 合并，3 股旧股换 1 股新股，拟用代码 AVRX。按[发行人招股书](https://www.sec.gov/Archives/edgar/data/1661059/000110465926123934/tm2623032-12_424b3.htm)核对生物制药业务。
- [RYET 的交易所公告](https://www.nasdaqtrader.com/TraderNews.aspx?id=ECA2026-925)与[发行人 6-K](https://www.sec.gov/Archives/edgar/data/1873454/000152013826000566/form6k.htm)记载 Ruanyun Edai 拟更名为 Formind Group，股份 30 合 1 并重分类，拟用代码 FMND。按[发行人披露](https://www.sec.gov/Archives/edgar/data/1873454/000152013826000566/ex99-1.htm)核对教育科技业务。

仅对交易所、完整名称和股类、旧代码、美元及稳定 ID 精确对应的组合保留只读目录，不关联旧行情、股本、分红、历史或持仓估值。自备 CSV 中这两种混合身份仍执行字段校验，保留目录行，忽略其金额。旧持仓和备份保留，不换算数量、不迁移代码、不自动创建新证券。拟用代码或将来重用旧代码的其他发行人按独立身份核验。

业务提示另要求完整公开扫描、对应板块和状态、12 月 13 日名册、12 月 11 日的同批缺价核对且无冲突。提示在美东 12 月 14 日结束后失效，混合身份仍只读。该批 13,292 项中 10,964 项有报价，2,328 项缺价，业务说明不增加报价。

### 新证券独立核对

2026 年 12 月 14 日 10:32（北京时间）对应纽约 12 月 13 日 21:32。[Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt)在这一批已列出 AVRX、FMND，先前的 NXTC、RYET 行均已消失。这是会更新的目录，记录只说明当批名称和挂牌代码，不能据此认定已有成交。两个新代码均未匹配到 12 月 11 日的自身交易记录。

- **AVRX** 对应 Nasdaq Global Market 的 Avere Therapeutics, Inc. 普通股，CIK 1661059。[交易所公告 ECA 2026-933](https://www.nasdaqtrader.com/TraderNews.aspx?id=eca2026-933)与[12 月 11 日发行人 8-A](https://www.sec.gov/Archives/edgar/data/1661059/000110465926136530/tm2631765d1_8a12b.htm)核实新代码、股类和主挂牌市场。按 [SEC 招股书](https://www.sec.gov/Archives/edgar/data/1661059/000110465926123934/tm2623032-12_424b3.htm)所述研发业务归入医疗健康，细分为生物制药与炎症性疾病药物研发。
- **FMND** 对应 Nasdaq Capital Market 的 Formind Group Inc. A 类普通股，CIK 1873454。[交易所公告 ECA 2026-925](https://www.nasdaqtrader.com/TraderNews.aspx?id=ECA2026-925)和[发行人 6-K](https://www.sec.gov/Archives/edgar/data/1873454/000152013826000566/form6k.htm)核实新代码、股类与市场生效安排。按[披露附件 99.1](https://www.sec.gov/Archives/edgar/data/1873454/000152013826000566/ex99-1.htm)所述教学系统和智能评测业务归入信息技术。

仅在不早于本次名册、早于美东 12 月 14 日 16:00 的完整公开扫描中补充上述行业。逐项核对交易所、证券 ID、代码、完整名称、美元、股类、板块和当日 D 状态，要求当批缺价核对显示 12 月 11 日无行情行。旧代码并列、发行人名册冲突、重复、已有报价、行业或股本时不启用。两个新代码独立核验，原有混合身份仍只读，不以旧代码作为价格或持仓别名。

该批共 13,278 项，10,952 项有报价、2,326 项缺价。离线回放只补了两项业务说明，未分类由 2 项降到 0 项。默认公开参考价和日线不接纳两个新身份在 12 月 14 日之前的记录，首日不跨转换日计算涨跌或引用此前股本。上述行业说明到期后，后续资料应重新核验。

## v0.8.11 美股交易日参考价的补充复核

按 2026 年 12 月 14 日 02:32 UTC 的 13,278 项目录与 12 月 11 日交易日快照离线复核。原有 2,326 项缺价中，6 项股票类与 32 项 ETF 补齐独立身份证据，均来自原“身份或条款待核实”组。回放共 10,990 项有价、2,288 项仍缺价。新增 38 项的独立日线均结束于 12 月 11 日并通过现有校验，其中 16 项末端收盘值与交易日参考价完全相同，另外 22 项存在差异，按参考价计算的最大偏差约为 0.79%。日线复权口径仍未确认，两份文件各自保留原值。以上是这一批文件的结果，后续目录、主档、登记资料和交易日期变化均可能影响覆盖。

本次只增加 38 条身份摘要，合计 112 条。沿用 v0.8.9 的最近交易日、美元、交易所、品种、挂牌及主档全名、发行人、上市日期、量额一致性和冲突检查。股票须核实 SEC 登记、公司及独立证券主档。ETF 须核对两份主档的相同美国 ISIN，以及当前登记与两期年表中完全相同的注册人、系列和份额编号。更名仅限复核过的文字组合，不假定投资策略不变。任一必要信息变化、过期、缺失或有冲突时不走本路径。仅使用该证券自身当日通过检查的原始参考价，不补市值、股本或持仓行情。摘要仍于纽约日期 2027-06-01 起停用。以下为本次人工复核出处，程序不新增网络请求。

- 股票。[CIGI](https://www.sec.gov/Archives/edgar/data/913353/000117184326000984/cigi20251231_40f.htm) 与 [GOOS](https://www.sec.gov/Archives/edgar/data/1690511/000169051126000021/cg6-kmdaq22027.htm) 仅限各自美国挂牌的从属表决权股份。[DJCO](https://www.sec.gov/Archives/edgar/data/783412/000143774926027344/djco20260630_10q.htm)、[OVLY](https://www.sec.gov/Archives/edgar/data/1431567/000143774926036119/ovly20260930c_10q.htm) 核实州别和普通股。[GNRC](https://www.sec.gov/Archives/edgar/data/1474735/000143774926034665/gnrc20260930_10q.htm) 的目录拼写和 [SBH](https://www.sec.gov/Archives/edgar/data/1368458/000136845826000020/sbh-20260930.htm) 的括号内旧称均逐项比对，不引入普遍纠错或别名。
- iShares。HYGW、IVVW、IWMW、LQDW、TLTW 见[更名及策略公告](https://www.sec.gov/Archives/edgar/data/1100663/000119312526306123/d160783d497.htm)和[基金补充材料](https://www.sec.gov/Archives/edgar/data/1100663/000119312526306116/d155509d497.htm)。DVYA、DVYE、EPP、SCJ 见[章程修订对照表](https://www.sec.gov/Archives/edgar/data/930667/000119312513283591/d564559dex99a27.htm)。[IHE](https://www.sec.gov/Archives/edgar/data/1100663/000119312526318131/0001193125-26-318131-index.htm)、[IYF、IXG](https://www.sec.gov/Archives/edgar/data/1100663/000119312526294655/0001193125-26-294655-index.htm)、[DMXF](https://www.sec.gov/Archives/edgar/data/1100663/000100472626010090/0001004726-26-010090-index.htm) 核对完整系列及份额。IVLU 比对[原名](https://www.sec.gov/Archives/edgar/data/1100663/000119312518207927/0001193125-18-207927-index.htm)与[现名](https://www.sec.gov/Archives/edgar/data/1100663/000119312526472414/0001193125-26-472414-index.htm)。
- WBI。WBIF、WBIG、WBIL 的新旧名称、代码与 CUSIP 同见[基金招募文件](https://www.sec.gov/Archives/edgar/data/1591939/000089418926029805/ck0001591939-20261027.htm)。
- New York Life。HFXI、IQSI、IQSU、MMIN、MMIT、MNA、QAI 根据[IQ 至 NYLI](https://www.sec.gov/Archives/edgar/data/1415995/000199937124007291/indexiq_497-61024.htm)、[NYLI 至 NYLIM](https://www.sec.gov/Archives/edgar/data/1426439/000199937126009657/nyliactive-497_050126.htm)及[最新份额登记](https://www.sec.gov/Archives/edgar/data/1415995/000199937126027447/0001999371-26-027447-index.htm)确认。更早旧称另核[HFXI](https://www.sec.gov/Archives/edgar/data/1415995/000110465922076061/tm2219336-4_497.htm)、[IQSU](https://www.sec.gov/Archives/edgar/data/1415995/000110465922106281/tm2226270d4_ex99-h9.htm)及[Candriam 更名记录](https://www.sec.gov/Archives/edgar/data/1415995/000110465923095581/tm2319098d1_ex99j.htm)。
- Northern Trust。[ESG](https://www.sec.gov/Archives/edgar/data/1491978/000119312526418844/0001193125-26-418844-index.htm)、[ESGG](https://www.sec.gov/Archives/edgar/data/1491978/000119312526418855/0001193125-26-418855-index.htm) 对照[Impact 至 Select 公告](https://www.sec.gov/Archives/edgar/data/1491978/000119312521174777/d181827d497.htm)。另查[QLVE](https://www.sec.gov/Archives/edgar/data/1491978/000207169126023440/0002071691-26-023440-index.htm)与[RAVI](https://www.sec.gov/Archives/edgar/data/1491978/000119312526352162/0001193125-26-352162-index.htm)及[RAVI 历次名称](https://www.sec.gov/Archives/edgar/data/1491978/000119312522302268/d403339d497.htm)。
- Vanguard。[VCR、VGT](https://www.sec.gov/Archives/edgar/data/52848/000110465926121066/0001104659-26-121066-index.htm)、[VEU](https://www.sec.gov/Archives/edgar/data/857489/000085748926000273/0000857489-26-000273-index.htm)、[VIG](https://www.sec.gov/Archives/edgar/data/734383/000073438326000298/0000734383-26-000298-index.htm) 仅限相应系列的 ETF 份额，不沿用同系列其他股类资料。

## v0.8.11 加密资产日 K 线

在公开加密版图点选项目，点击「读取日线」，可在 20、60、120 天和全部之间选择可用窗口。根据 [CoinLore v2 的每日 OHLCV 说明](https://www.coinlore.com/cryptocurrency-data-api)，柱子表示当日美元成交额。界面同时给出美元金额、日期及开高低收。时间按 UTC 自然日，和详情里的滚动 24 小时成交额分开。报零日的柱高为零。

沿用单项目的一次请求，校验项目编号、日线周期及 UTC 零时，只取最近 365 个已完成的自然日。遇到同日重复行则拒绝。日 K 线从昨天向前核对，日期中断、价量不全或高低区间矛盾时截断。有效收盘仍可单独查看折线。只有缺失或过期数据时不据此恢复现价、楼高或组合估值。实测 BTC 可逐日查看 365 根，其他项目可能没有足够的日线。

## v0.8.12 美股只读证券的交易日参考价

以 2026 年 12 月 14 日 02:32 UTC 的 13,278 项目录，配合 12 月 11 日交易日快照及本机已获取的 [SEC 发行人和交易所登记](https://www.sec.gov/files/company_tickers_exchange.json)做离线回放。2,288 个缺价项中有 42 项取得附加身份依据，包括 34 项优先证券及存托份额、3 项次级债券、4 项组合单位和 1 项合伙份额。有参考价的标的由 10,990 增至 11,032，仍有 2,246 项缺价。回放保留原报价和目录编号。新核实的 42 项仍只读，均不可查日线、导入持仓或用于估值，不附市值或股本。上一版 38 项股票类及 ETF 的独立日线复测结果不变。

资料核对以发行人报表的挂牌证券表为依据。登记代码后缀和法律系列可能不同，例如 JPM 的交易所后缀 K 对应 JJ 系列。每项按发行人、交易所、证券类别和完整标题核对，涉及票息、存托比例、系列、顺位或到期日时逐项核对。后缀相似、另一家公司使用过同一代码、系列无法区分或主档说明有冲突时不纳入。证据如下。

- 存托份额及优先证券见 [JPM](https://www.sec.gov/Archives/edgar/data/19617/000162828026069523/jpm-20260930.htm)、[BAC](https://www.sec.gov/Archives/edgar/data/70858/000007085826000548/bac-20260930.htm)、[PSA](https://www.sec.gov/Archives/edgar/data/1393311/000162828026067286/psa-20260930.htm)、[MITT](https://www.sec.gov/Archives/edgar/data/1514281/000162828026071791/mitt-20260930.htm)、[MS](https://www.sec.gov/Archives/edgar/data/895421/000089542126000293/ms-20260930.htm)、[MTB](https://www.sec.gov/Archives/edgar/data/36270/000003627026000060/mtb-20260930.htm)、[SYF](https://www.sec.gov/Archives/edgar/data/1601712/000160171226000043/syf-20260930.htm)、[WFC](https://www.sec.gov/Archives/edgar/data/72971/000007297126000327/wfc-20260930.htm)、[TDS](https://www.sec.gov/Archives/edgar/data/1051512/000105151226000078/tds-20260930.htm)、[BHFAP](https://www.sec.gov/Archives/edgar/data/1685040/000168504026000037/bhf-20260930.htm)、[FITB](https://www.sec.gov/Archives/edgar/data/35527/000003552726000243/fitb-20260930.htm)、[RILYL、RILYP](https://www.sec.gov/Archives/edgar/data/1464790/000146479026000059/rily-20260930.htm)、[RITM](https://www.sec.gov/Archives/edgar/data/1556593/000155659326000035/nrz-20260930.htm) 和 [BPYPN、BPYPO、BPYPP](https://www.sec.gov/Archives/edgar/data/1545772/000154577226000006/bpy-20251231.htm)。
- 次级债券见 [AFGC、AFGD、AFGE](https://www.sec.gov/Archives/edgar/data/1042046/000104204626000033/afg-20260930.htm)。其中两项同在 2060 年到期，但票息和月份不同。
- 组合单位见 [BTSGU](https://www.sec.gov/Archives/edgar/data/1865782/000186578226000012/btsg-20260930.htm)、[NOVTU](https://www.sec.gov/Archives/edgar/data/1076930/000119312526453802/novt-20261002.htm)、[PPLC](https://www.sec.gov/Archives/edgar/data/922224/000092222426000052/ppl-20260930.htm) 和 [SOMN](https://www.sec.gov/Archives/edgar/data/92122/000009212226000069/so-20260930.htm)。有限合伙权益份额见 [NRP](https://www.sec.gov/Archives/edgar/data/1171486/000143774926034832/nrp20260930_10q.htm)。

运行时仅复用当前公开扫描已读到的主档、行情和 SEC 登记，不增加请求。程序只保存代码和身份摘要。必须通过原有去重、最近完整交易日、美元、挂牌、成交量额和冲突检查，且登记唯一、发行人 CIK、挂牌全称、行情主档长短名与上市日期等完整组合均命中复核记录。没有有效登记、证据字段变化或来源不可用时留空。考虑组合单位结算与条款变更，纽约时间 2027 年 1 月 1 日起此附加路径停用，续期前须重新核实。

## Kraken 美元现货独立街区

RC4 的[交易对身份和用途核对](CRYPTO_REVIEW.md)单独记录。下列早期统计按原批次保留。

### Kraken 现货名称与项目分类

2026 年 12 月 14 日本机读取的 Kraken v2 交易对目录中有 667 个美元对。排除三组法币后有 664 个加密资产美元对，其中 436 个已有名称、板块和中文细分，含 48 个既有精选项目与 388 个另核项目。共 25 个板块、62 种细分。交易对状态为 online 的 618 个中有 428 个已归类。这里统计的是目录身份，实际可订阅的数量还受基础资产状态影响，不能据此推算当日成交或报价覆盖。

名称与代码以 [Kraken 支持的项目和网络](https://support.kraken.com/articles/360000678446-cryptocurrencies-available-on-kraken)、[交易所代码说明](https://support.kraken.com/articles/360001185506-how-to-interpret-asset-codes)和[上市公告](https://blog.kraken.com/category/product?subcategory=asset-listings)核实。板块、主要应用和中文短名由项目整理，仅用于检索和展示。精选部分复用本地名称和板块。不读模拟报价，不按其他交易所同代码套用，运行时不联网。未核实项目显示原美元对和“其他加密资产”。若 Kraken 迁移项目或重新分配代码，需重新核实后更新表。

- Kraken 的 LUNA 代表 Terra Classic。[BEAM](https://blog.kraken.com/product/asset-listings/trading-for-beam-beam-starts-april-11-deposit-now) 代表游戏链。S 和 [SONIC](https://blog.kraken.com/product/asset-listings/bio-sonic-swarms-and-vine-are-available-for-trading) 分别指 Sonic 与 Sonic SVM。Bittensor 子网只采用明确列出的六个代码，不根据前缀推断。
- [稳定币](https://support.kraken.com/articles/stablecoins-supported-on-kraken)的锚定币种只描述设计目标，价格仍取独立行情。另见 [AUSD](https://blog.kraken.com/product/asset-listings/ausd-is-available-for-trading)、[USD1](https://blog.kraken.com/product/asset-listings/usd1-is-available-for-trading)、[USDSUI](https://blog.kraken.com/product/asset-listings/usdsui-is-available-for-trading)、[USAT](https://blog.kraken.com/product/asset-listings/usat-is-available-for-trading)、[USDPT](https://blog.kraken.com/product/asset-listings/usdpt-is-available-for-trading)、[EURCV](https://blog.kraken.com/product/asset-listings/eurcv-is-available-for-trading) 的专项说明。合成美元和治理代币分别归类。
- 补充核对 [AI](https://blog.kraken.com/product/asset-listings/ai-is-available-for-trading)、[0G](https://blog.kraken.com/product/asset-listings/0g-is-available-for-trading)、[XU3O8](https://blog.kraken.com/product/asset-listings/xu3o8-is-available-for-trading)、[BFI](https://blog.kraken.com/product/asset-listings/bfi-is-available-for-trading)、[INFI](https://blog.kraken.com/product/asset-listings/infi-is-available-for-trading)、[ANTS](https://blog.kraken.com/product/asset-listings/ants-is-available-for-trading)、[STRN](https://blog.kraken.com/product/asset-listings/strn-is-available-for-trading)、[VERONA](https://blog.kraken.com/product/asset-listings/verona-is-available-for-trading) 的官方说明。例如 STRN 是 Saturn 的协议治理代币，不将其用作稳定币。

### Kraken 美元现货的 UTC 已完成日线

仅为当前 Kraken 现货目录中交易对处于正常交易、基础资产可用的美元对查询。未取得近 24 小时成交并不排除有历史记录。身份核对包括来源、市场、品种、美元、稳定编号与精确交易对。不查询私人持仓、法币对、衍生品或其他交易所。

按需访问 [Kraken 公开 OHLC 接口](https://docs.kraken.com/api-reference/market-data/get-ohlc-data)，每次一份响应，使用 1,440 分钟周期与 `assetVersion=1`。请求和返回都使用 `BTC/USD` 这样的显示代码，拒收旧内部键、其他资产、多个结果或游标异常。运行时不需要额外查询资产名册。源站队列中请求起始间隔至少 1.1 秒，限流时暂停并遵守更长的等待提示，不自动重试。见 [Kraken 公共接口限速说明](https://support.kraken.com/ca/articles/206548367-what-are-the-api-rate-limits-)。

- 以 UTC 零时为日界，最后一行是未完结的当日记录，整个排除。保留连续至 UTC 昨日的 2 到 365 根日线。缺日、量价异常会截断更早的时段，重复、逆序、时间错位或过期响应会被拒绝。
- 开收盘与有成交时的成交均价必须落在当日最低、最高价之间。成交量单位为基础资产数量，例如 BTC/USD 以 BTC 计。详见 [Kraken 对日线字段的说明](https://support.kraken.com/in/articles/360047124832-downloadable-historical-ohlcvt-open-high-low-close-volume-trades-data)。
- 按 OHLC 官方规则，零成交日须有来源明确给出的零笔数、零均价、零数量和四价相同，且四价等于上一连续有效日的收盘。为此在显示区间前最多多取一天。不会填补缺失日期、用实时价格覆盖收盘或把零成交改为非零。

**2026 年 12 月 14 日抽查。** 使用官方实际响应核对 BTC/USD 和 DOGE/USD 各 365 根，KOR/USD 40 根，SFI/USD 52 根，均结束于 12 月 13 日 UTC。逐根比对时间、开盘、最高、最低、收盘与基础资产成交量，已显示字段均与来源相同。四个实表样本未含零成交日，零成交分支以合成测试覆盖。不同上市日期、市场状态及上游响应会影响覆盖。

## RC2 美股优先证券的交易日参考价

以 2026 年 12 月 14 日 02:32 UTC 的 [Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs)、12 月 11 日的 [AlphaDojo 交易日快照](https://huggingface.co/datasets/AlphaDojo/dojo_quote)与[证券主档](https://huggingface.co/datasets/AlphaDojo/dojo_stock_info)、此前取得的 12 月 8 日 [SEC 发行人和交易所登记](https://www.sec.gov/files/company_tickers_exchange.json)作本机全表回放。新增 58 个发行人的 78 项优先证券参考价，纽约证券交易所 55 项、Nasdaq 22 项、TXSE 1 项。生产路径复用原有扫描资料，不增加网络请求。

| 范围                 |   目录 | 原有参考价 | 复核后有参考价 | 仍缺价 |
| -------------------- | -----: | ---------: | -------------: | -----: |
| 美股合计             | 13,278 |     11,032 |         11,110 |  2,168 |
| 其中优先股及存托份额 |    486 |        265 |            343 |    143 |

缺价分为股票类 480 项、ETF 614 项和其他证券 1,074 项，后者含上表 143 项。新增均来自「证券条款待核实」组。原有报价、目录顺序和编号保持不变。新增项只读，仅展示对应标的当日原始成交资料，不补股本、市值或日线，不参与持仓和估值。不同日期、无成交、开盘越界、主档缺失或冲突的记录仍保留缺价。

### 身份与复核边界

- 对照目录、主档和 SEC 的唯一登记，复核发行人完整名称、CIK、挂牌所、上市日期、报价代码和币种。逐项查阅证券名称中能区分品种的发行系列、存托比例、名义利率与股份类型。证券名称含历史票息或利率机制时仅用于辨识证券，不推断当期派息或收益。程序只保存代码与身份摘要。完整字段变更、登记不唯一、存在上市风险标记或证据不可用即停用该项。
- 对同一发行人的相似系列额外核对监管文件。例如 [Bank of America 报告](https://www.sec.gov/Archives/edgar/data/70858/000007085826000548/bac-20260930.htm)中 BML 的 G、H、J、L 后缀对应 1、2、4、5 系列。[Huntington 报告](https://www.sec.gov/Archives/edgar/data/49196/000004919626000090/hban-20260930.htm)中 HBANL、HBANM、HBANZ 分属 J、I、L 系列。[Aspen 公告](https://www.sec.gov/Archives/edgar/data/1267395/000126739526000037/a6-kxprefsharedividendsxde.htm)区分同一名义利率下的优先股与千分之一存托份额。[Alphabet 登记](https://www.sec.gov/Archives/edgar/data/1652044/000119312526475973/R1.htm)中的 GOOGM 和 GOOGN 即便存托比例相同也属于不同系列。
- 交叉核查的其他多系列实例包括 [CHS](https://www.sec.gov/Archives/edgar/data/823277/000082327726000039/chscp-20260831.htm)、[Bread Financial](https://www.sec.gov/Archives/edgar/data/1101215/000110121526000092/bfh-20260930.htm)、[Capital One](https://www.sec.gov/Archives/edgar/data/927628/000092762826000152/cof-20260930.htm)、[M&T](https://www.sec.gov/Archives/edgar/data/36270/000003627026000060/mtb-20260930.htm)、[Old National](https://www.sec.gov/Archives/edgar/data/707179/000070717926000067/onb-20260930.htm)、[Annaly](https://www.sec.gov/Archives/edgar/data/1043219/000104321926000083/nly-20260930.htm)、[PennyMac](https://www.sec.gov/Archives/edgar/data/1464423/000119312526445330/pmt-20260930.htm)、[Cherry Hill](https://www.sec.gov/Archives/edgar/data/1571776/000114036126031932/R1.htm) 与 [GasLog Partners](https://www.sec.gov/Archives/edgar/data/1598655/000110465926031782/glop-20251231x20f.htm)。
- 附加核验只采用最近一个已完成交易日的美元资料。需有有效前收、正整数成交量和正成交额，成交价乘成交量与成交额偏差不得超过成交额的 5%。有涨跌幅时与前收、报价计算结果的偏差不得超过 0.05 个百分点。前收和涨幅都不能用来补价。`AGM$E`、`SPG$J` 的名义利率表述不符，`MS$I` 的系列数字和字母有歧义，`FHN$H` 的报价名称含待发行标识，本批均未采用。
- 登记日期不能晚于纽约核对日，与报价交易日相距最多 14 天。此附加路径沿用只读证券的复核窗口，仅接纳 2026 年 12 月 11 日起的合规交易日，纽约时间 2027 年 1 月 1 日起自动停止，续期前需要重新复核。

## RC3 美股普通股的市值口径参考股本

2026 年 12 月 14 日香港时间 18:00 读取一轮默认公开美股资料，挂牌目录时间为 08:01 UTC，最近已结束交易日为纽约 12 月 11 日。按原有股票类口径排除旧编号保留的非普通证券后，全表回放的 5,498 项中有参考股本的从 4,976 项增加至 4,995 项。新增 19 项全部已有当日核实的价格，纽约证券交易所 12 项、Nasdaq 7 项。其中 15 项可连续对照三个交易日，3 项有连续两日，1 项只有当天记录。美股整版仍有 13,278 项、其中有价 11,110 项。没有改动任一项报价或市值。

本次只复用 [Nasdaq Trader 挂牌目录](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs)、[AlphaDojo 证券主档](https://huggingface.co/datasets/AlphaDojo/dojo_stock_info)及[同日行情](https://huggingface.co/datasets/AlphaDojo/dojo_quote)、[SEC 发行人与挂牌所登记](https://www.sec.gov/files/company_tickers_exchange.json)、[JANalytics 挂牌与发行人资料](https://github.com/JANalytics/us-stock-universe)和 [FinanceDatabase](https://github.com/JerBouma/FinanceDatabase) 已读的整表。不会因该步骤增加请求，不发送用户资料，不分发原始文件。当前的证券身份摘要截至纽约日期 2027 年 6 月 1 日失效，过期、缺表、不完整的批次不走本次补充。

- 已由原有完整挂牌全名或多源身份摘要核实行情的美国普通股，另核对 Common Stock 证券名称、独立挂牌名称、SEC 发行人及交易所、唯一有效 CIK、美国发行人资料及校验通过的美国 ISIN。独立 ISIN 不公开，也不用于新增报价。SEC 名册本次修改日为 12 月 8 日，最长采用 14 天内的名册。上市日期须有效，且不晚于行情日和该名册日期。早于 1970 年的真实挂牌日仍有效。
- 仅在同一代主档和最近已结束交易日匹配，要求正成交量额、币种及价量逐项对应原报价。股本须为正整数，股数乘收盘与来源市值的相对偏差小于 0.2%。保留来源股数，不推算换手率、流通股数、财报股数或新市值。没有连续历史则截止。
- 原来不符合普通股财报资格的项目、状态异常、股类或发行人有歧义、境外、存托凭证、上市基金、信托、优先股及其他只读证券均不补。保留原有财报和分红资格校验。符合条件的普通股有了同源参考股本后可按原规则核对日历，不能据此认定发生分红或到账。

### 尚缺资料

股票类 503 项缺参考股本，其中 45 项有价但未满足额外股本条件，另 458 项仍缺价格。按界面每只证券只给一项提示的口径，身份或条款未核实 257 项、主档未核实 84 项、已核实身份但开盘越界 80 项、缺对应快照行 35 项、无成交 1 项、来源冲突 1 项。

旧批次原始快照仅用于内部排查。在同代码资料中，254 项开盘价落在原始高低价区间之外，其中 170 项身份或条款仍有疑点，4 项主档仍有疑点，只有 80 项可安全归为对应证券的开盘异常。不能用该异常快照的收盘数、跨日文件、倒算市值或发行人层面的 SEC 财报值填补。进一步补价需要出处、币种、挂牌身份与日线成交都可独立核实的同日来源。
