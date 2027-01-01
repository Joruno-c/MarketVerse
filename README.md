<p align="center"><img src="apps/web/public/mark.svg" width="60" alt=""></p>
<h1 align="center">MarketVerse</h1>
<p align="center"><strong>Build Your Financial Empire · 建造你的金融帝国</strong></p>
<p align="center">
  <a href="#从源码开发">从源码运行</a> ·
  <a href="#下载体验">下载桌面版</a> ·
  <a href="docs/MOBILE.md">手机预览</a> ·
  <a href="#从一座城看懂一只股票">六种看盘工具</a> ·
  <a href="docs/README.md">使用指南</a> ·
  <a href="https://github.com/Joruno-c/MarketVerse/actions/workflows/ci.yml">跨平台验证</a>
</p>

> **v2.3 候选版正在验收。** 在行情表选中一家公司，进入「建筑」就能核对楼高、装修和成交活动。回到「我的帝国」，对照两张快照，看看市值的变化有多少来自股价、汇率和加仓。查看[验证记录](docs/VERIFICATION.md)或[下载上个正式版](#下载体验)。

**如果你能走进自己的投资组合，第一眼会看见什么？**

屏幕上，一家公司可以缩成四个字母和一个不断跳动的数字。屏幕外，晶圆厂还在轮班，码头的吊机正把货物装上船。金融看起来是虚拟的，可数字背后的生意是真的，你为攒下这笔钱花去的时间也是真的。

MarketVerse 可以让这些数字有个看得见的形状。

![选中英伟达后，周围楼体淡至 50%，右侧同步显示模拟报价和分时走势](docs/screenshots/city-focus.png)

在美股、港股和 A 股的街区里，一家公司有一栋楼。你可以从整座城的涨跌看起，也可以点亮一块楼牌，查它的价格、成交量和走势。切到「我的帝国」，记下第一笔持仓，你的城市就有了第一块地基。几年后的某一天，沿着时间轴往回走，你还能找到当初那栋不起眼的小楼。

**可风雨来的时候，最高的那栋楼撑得住吗？**

假如它倒了，你的天际线还剩多少？在账本里，仓位集中可能只是一个百分比。在这座城里，它可能是遮住半边天空的一栋楼。打开压力测试，看看价格下跌会怎样改变整座城，再回到账本核对每一笔投入和损益。

> 楼高用来呈现变化。市场城看价格相对基准的涨跌，个人城市看持仓估值。回撤会让楼变矮，“倒塌”是一个关于风险的问题，程序不会预测公司破产或替你交易。本文界面示例使用模拟数据。

## 一只股票，一条来路

先在自己的电脑上启动桌面版，再选[美股](http://127.0.0.1:5173/#stocks-US)、[港股](http://127.0.0.1:5173/#stocks-HK)或 [A 股](http://127.0.0.1:5173/#stocks-CN)。从首页进入时，点 **真实行情 → 全部股票**。试着查找一家你熟悉、却没出现在天际线里的公司。

- 在表里按公司、代码、行业或 ISIN 搜索，点有报价的代码，镜头会移到它的大楼。每个街区同时展示最多 48 栋，名单和搜索仍覆盖整个已载入市场。
- 看价格旁边的来源和交易日。推送、延迟快照与交易日参考价有不同的时效。点「查报价」可请求指定柜台，点「缺价」查看无成交、身份待核或报价异常等原因。
- [查看三地实测范围与缺口](docs/WORLD.md)。公开目录可能滞后，股价空白不代表跌到零。停牌或资料不一致时，MarketVerse 不会借用模拟值或另一币种的报价。

**一栋没亮起的大楼，到底发生了什么？** 先点「缺价」。可能是今天无人成交，也可能是证券更了名，旧代码和新公司还对不上。v2.2.2 补回了 61 个美股和 40 个港股报价。港股的「历史成交」只告诉你上一次交易发生在何时。收市时的名义参考价有时会越过当日成交区间，表里会单独说明，图表也不会据此画出虚构的蜡烛。

想跟踪某家公司，可以在行情表输入完整代码，再打开**扩展快照**。有相应使用权限时可核查腾讯财经延迟快照。配置个人行情后，输入美股代码可以订阅 Finnhub 逐笔成交，港元柜台可以单查 EODHD 延迟快照。看一眼来源和时间，就能知道一栋楼反映的是刚发生的成交，还是上个交易日的收盘。查看[美股核验](docs/WORLD_US.md)、[港股核验](docs/WORLD_ASIA.md)和[查询权限](docs/DATA_PROVIDERS.md)。

[Dottie](docs/DOTTIE.md) 在 Mac 和 Linux 上改为一边读取下一段模型，一边校验手中的数据。首次提问仍会完整核验权重，已有模型可继续使用。

## 从一座城看懂一只股票

[**v2.2.2 桌面版**](#下载体验)把「行情分析」和本机助手 [Dottie](docs/DOTTIE.md) 放在了同一座城里。下载后先用模拟行情走一遍这六个面板，不用注册或配置密钥。切到真实行情时，请先看报价来源和更新时间。

| 先找变化最大的街区                                                                                                        | 再走近一家公司                                                                                                     |
| :------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------- |
| [![市场热力图，面积按市值分配，颜色表达涨跌](docs/screenshots/analysis-heat.png)](docs/COMPARE.md)                        | [![专业日 K、均线和成交量，支持十字线读数](docs/screenshots/analysis-kline.png)](docs/CHARTS.md)                   |
| **[市场热力图](docs/COMPARE.md)**　切换市值和等权，看看一个板块的颜色是由少数大公司决定，还是许多股票一起涨跌。           | **[专业 K 线](docs/CHARTS.md)**　切换日、周、月，缩放或逐根读数。可叠加 MA、BOLL，查看成交量、MACD 和 RSI。        |
| [![行业主动买卖额的模拟净流向排行](docs/screenshots/analysis-flow.png)](docs/FLOWS.md)                                    | [![分时走势和逐点均价](docs/screenshots/analysis-minute.png)](docs/CHARTS.md)                                      |
| **[行业资金流向](docs/FLOWS.md)**　按净额或净占比排次序，点进行业看成分股。真实模式需在本机导入有权使用的主动买卖额 CSV。 | **[分时走势](docs/CHARTS.md)**　追踪本次收到的同日价格。只有一个样本时显示读数，缺少盘中成交时不会用日线拼出分时。 |
| [![三只股票对齐到同一价格起点后的走势](docs/screenshots/analysis-compare.png)](docs/COMPARE.md)                           | [![自选股监控，可按原币价格和涨跌幅设置提醒](docs/screenshots/analysis-watch.png)](docs/WATCH.md)                  |
| **[多股对比](docs/COMPARE.md)**　选同一市场的 2 至 5 只证券，从第一个共同时间点的 0% 出发，比较同一段时间的表现。         | **[自选股监控](docs/WATCH.md)**　点亮星标，设置上穿、下穿或涨跌幅提醒。只在本页收到新报价时检查，关闭程序后停止。  |

### 和 Dottie 一起看盘

<img align="right" src="docs/screenshots/analysis-guide.png" width="265" alt="Dottie 引导查看专业图表">

初次打开 v2.3 候选版，点 **跟 Dottie 三步上手**。先从英伟达、腾讯控股、贵州茅台或比特币中选一栋楼，也可以在行情表自己找。用四个价位读懂一根日 K，再回到街上找它的屋顶和入口。之后随时打开 **Dottie → 操作索引** 查功能，也可以直接问她。在行情城市按 `/` 搜股票，按 `Ctrl + /`（Mac 用 `⌘ + /`）打开索引。试试输入 `NVDA`，核对「美股 · NVDA · 英伟达」，再选「查看 K 线」或「看大楼原型」。切到操作索引查用法时，写了一半的问题会留在当前向导里。关掉对话或切换功能后清空。

- **“苹果的 K 线怎么看？”** 在美股已加载 AAPL 时，点她给出的按钮直达图表。
- **“为什么分时没线？”** 她会根据行情来源，解释可能是等待新报价、快照过期，还是只有日终数据。
- **“这栋楼的高度为什么会变？”** 在市场里点开当前股票的[楼高对照图](docs/DOTTIE.md)。看当日涨跌和相对起点的价格变化，就能明白为什么今天下跌，楼却仍高于起点。
- **“怎么回看第一栋楼？”** 问她如何回放建造过程，然后去「我的帝国」打开城市回放。

**操作向导**离线可用。她能带你找到入口，不会替你切换行情源、改账或交易。

**想马上核对数字？** 在图表里点「询问 Dottie」，选「本机核对」。不装模型也能核对前后两根 K 线和分时首尾。想让本地模型帮你选重点，再打开桌面版的「AI 解读」。切换页签会清空问题，结合个人持仓需要重新勾选。

想把这座城带在身边，可以试用[手机预览](docs/MOBILE.md)。Android 安装 APK 后可从桌面启动。iPhone 需借助 Mac 上的 Xcode 个人签名。手机支持精选股票日线、加密行情与本机核对。搜不到某家公司时，可以点 **扩大搜索** 读取所在市场的公开目录，选一只股票查看日 K。在操作索引里搜“扩大搜索”，Dottie 会告诉你怎么查。扩展结果单独显示，不会改变你的持仓。全市场分析和本地大模型请使用桌面版。

<br clear="right">

**如果一栋楼今天长高了，成交量也在增加吗？** 把光标停在想看的 K 线上，点图表右上角的 Dottie 头像，再选 **AI 解读**。Dottie 会带上这只证券的报价、图表周期和定位点。点开回答下方的「查看依据」，就能回到当时那组数字。即使下一笔行情来了，旧回答也保留提问时的快照。

**最后一段在涨，为什么分时首尾却在跌？** 在这张模拟苹果分时图上，价格从 246.6619 走到 243.85，比第一个观测点低了 1.14%。可前一个点只有 243.574，最后一段反而涨了 0.11%。点「分时涨跌」，Dottie 会把两个起点的价格和时间分开列出。

[![Dottie 解读苹果模拟分时，分别核对首尾和相邻观测点，涨跌方向相反](docs/screenshots/dottie-intraday.png)](docs/DOTTIE.md)

**一句话里改了主意，Dottie 会看哪几项？** 在 v2.1.3 里试着问「别拿昨收来比，我想知道分时最后两个点差多少，再看看末点在均价上方还是下方」。先看输入框旁的「将核对」，确认她抓住了相邻两点和分时均价。只说了不想看什么时，她会请你补充问题。[查看改口后的实际回答](docs/screenshots/dottie-correction.png)。

周 K 也有两个容易混淆的起点。周涨幅从上周收盘算起，十字线可以停在更早的一周。点开两条依据，就能看清它们各自的日期。

[![Dottie 在本机解读苹果模拟周 K，分别标出光标、末点、上一周的收盘和周线合并依据](docs/screenshots/analysis-dottie.png)](docs/DOTTIE.md)

想知道这栋楼在你的天际线中占了多少？先去「我的帝国」选一座城，再勾选 **结合组合**。示例组合里，英伟达占总资产的 19.4%，却占持仓市值的 21.39%。差别就在现金。Dottie 会把[两种占比的依据](docs/screenshots/dottie-portfolio.png)分别列出来。账本、成本和持仓数量不进入模型，问答留在本机，关闭面板后清空。

**第一次用 AI 解读**　打开 **Dottie → AI 解读 → 一键安装**。Mac 和 Linux x64 新装使用 Qwen3 0.6B，约下载 660 MB，建议预留 2 GB。老用户可以沿用原模型，也可[切换到轻量模型](docs/UNIX.md#查股票和开启-dottie)。Windows x64 使用 Qwen3 8B，约下载 5.1 GB，建议预留 6 GB。只看行情或问路可以跳过下载。

<details>
<summary>查看一键安装界面与模型说明</summary>

[![Dottie 首次安装界面，列出下载来源、大小和磁盘空间](docs/screenshots/dottie-install.png)](docs/DOTTIE.md)

模型来自 Hugging Face，llama.cpp 引擎来自 GitHub。安装后，Qwen3 在你的电脑上运行，无需购买 API 额度。回答可能出错，请展开引用并核对图表和组合报告。[安装、隐私与常见问题](docs/DOTTIE.md)

需要模型选取依据时，展开「本机用时」可查看文件校验和问答分别花了多久。Linux 还会单列本次启动推理服务的时间。明确匹配单项时，Dottie 会标注「直接核对 · 未调用模型」。

上一版七道原生推理题的分段用时见 [v2.1.3 发布记录](https://github.com/Joruno-c/MarketVerse/releases/tag/v2.1.3)。作为参考，旧版 v2.1.2 的 Linux x64 使用 8B，在 GitHub 托管机器上[首次回答模拟日 K 问题用时 17.5 秒](https://github.com/Joruno-c/MarketVerse/actions/runs/50493800421/job/155802046023)。这是一次测量，含校验与加载，不含下载，实际用时随硬件和负载变化。

</details>

## 看一座城市从零建起

![模拟个人城市的建造回放与交易时间轴](docs/screenshots/replay.png)

服务启动后，也可直接打开[只读回放示例](http://127.0.0.1:5173/#replay)。示例不打开个人城市库。

1. 进入「我的帝国」→「城市回放」。默认停在最后一笔。点底部中央的播放键从空城开始，或在时间轴上拖动。打开「跟随」，镜头会对准当前地块。
2. 「建造流水」按记账日期排列。楼高对应当时的持仓成本和现金。灰色地基代表已规划的空地，黄色塔吊标出新建或增高的楼宇。清仓后重新买入会回到原来的地块。
3. 回到当前城市，点相机图标「保存快照」。在「估值快照」里可以重看保存时的行情、汇率、布局和楼高。模拟和真实行情分开保存。已存快照可以离线查看，未保存时段不推算历史市价。
4. 首次使用会生成有 11 笔虚构流水、4 张模拟快照的示例城市。升级前已存在的城市保持原账本，可直接回放已有流水。升级与迁移见[存档说明](docs/BACKUPS.md)，详细操作见[城市回放](docs/HISTORY.md)。

<details>
<summary><strong>个人城市操作、持仓备份和可选的外观分享</strong></summary>

## 探索城市和管理持仓

打开源码版，从「专业看盘」出发。鼠标停在一栋楼上，可以先看一眼分时走势。点楼体或楼牌，其他股票大楼会变为 **50% 不透明度**。选中楼和它的标识保持清晰。点空地、按 Esc 或点「恢复全城」，就能看回整片街区。

- 想看数据，在个股面板切换「概览」和「图表」。拉远看行业，靠近看价格和标识。想静静逛一逛，切换到「城市漫游」收起行情条，原来的镜头和筛选会保留。
- 想看造型，打开「建筑 → 独立观察」，在[轮廓测试](docs/screenshots/city-silhouettes.png)里试着认出苹果、英伟达、腾讯和贵州茅台。切换到「量价实验」，试试股价跌了 12%、成交量却达到平时 5 倍的场景。
- 想看时间怎样改变一栋楼，打开[建筑历史](docs/BUILDINGS.md#沿着收盘价回看一栋楼)。想回顾自己的城市，在「我的帝国」打开[年度报告与里程碑](docs/HISTORY.md#年度报告与里程碑)，核对估值，按需生成本机海报。

手机底栏保留市场、自选、分析、帝国和更多。Dottie、行情表、市值 500 和帮助等入口在「更多」里。[先前版本的看盘画面](docs/screenshots/analysis-home.png)可用于对照。

- 方向键、WASD 或鼠标拖动平移，按住 Shift 拖动旋转，滚轮缩放。触屏支持单指旋转和双指操作。底部工具可复位、显示标签、切换日景和全景。按 Esc 退出全景。「显示设置」可切换涨跌配色、画质和减少动效。
- 打开「我的帝国」查看示例城市，点击「新建城市」创建独立账本。用「添加持仓」录入已有资产的数量和成本，用「记录交易」登记买入、卖出、入金、出金、股息和费用。程序只记账，不向券商发单。
- 真实模式下，先打开持仓所在的各个市场，再查看组合。只要有一项未平仓资产缺少报价或所需汇率，组合就会暂停估值并列出缺项。模拟报价不会补入真实估值。
- 切换到手动布局，将楼体拖到空地即可保存。切回自动布局会保留手动位置。可以修改八个建筑等级的起始门槛，或在压力测试中观察价格变动对城市的影响。
- 在「组合报告与流水」中核对配置、资金流和损益。初始现金和持仓成本计入本金。详见[估值与记账](docs/ACCOUNTING.md)。
- 右侧面板可导出本地 JSON，导入会新建副本。也可预览并追加 CSV 流水。备份是明文，建议放在仓库外。详见[存档说明与 CSV 示例](docs/BACKUPS.md)。

[查看持仓价值变化](docs/screenshots/holding-value.png) · [拆股预览](docs/screenshots/split.png)

![个人投资城市与资产配置](docs/screenshots/empire.png)

### 可选的城市外观分享

从[我的帝国](http://127.0.0.1:5173/#portfolio)点「分享城市外观」，[预览公开字段](docs/screenshots/community-preview-2.png)，选择是否隐藏楼数和高度分布。默认保存在本机。要发给朋友，请选择[公网展馆](https://marketverse-cities.perfectcube2.chatgpt.site)并确认发布，单独保管撤回码。展馆只展示城市外观，不提供股票行情。私人账本和行情配置保留在本机。

[本机社区](http://127.0.0.1:5173/#community) · [本机示例](docs/screenshots/community-2.png) · [公网示例](docs/screenshots/v2-hall.png) · [手机布局](docs/screenshots/community-mobile-2.png) · [隐私与撤回](docs/COMMUNITY.md) · [搭建社区](docs/COMMUNITY_SERVER.md)

</details>

## 从源码开发

安装 Node.js 24 和 pnpm 11.25.0。首次安装依赖需要联网，离线模拟不需要行情密钥。下载并解压源码后，在含有 `package.json` 的目录执行以下命令。也可以先用 `git clone https://github.com/Joruno-c/MarketVerse.git` 克隆仓库并进入 `MarketVerse` 目录。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

启动后在当前电脑打开[首页](http://127.0.0.1:5173/)、[轻量模式](http://127.0.0.1:5173/?renderer=cpu)或[全市场版图](http://127.0.0.1:5173/#atlas)。文档中的 `127.0.0.1` 都指向正在使用的设备。另一台电脑需要单独启动应用。每个行业街区默认 25 栋，可在 9 至 500 栋间调整。

开发时可用 `pnpm dev` 热更新。只需离线单页时，安装依赖后执行 `pnpm package:demo`，将 `artifacts/MarketVerse-v2.3.0-demo.html` 复制到目标电脑即可。

[文件索引](#仓库文件索引) · [数据覆盖](docs/WORLD.md) · [社区与隐私](docs/COMMUNITY.md) · [GitHub 跨平台检查](https://github.com/Joruno-c/MarketVerse/actions/workflows/ci.yml) · [贡献指南](CONTRIBUTING.md)

## 下载体验

查行情请选择对应系统的完整桌面包。下列文件均来自 [v2.2.2 正式发布页](https://github.com/Joruno-c/MarketVerse/releases/tag/v2.2.2)。GitHub 自动生成的 Source code 和 Download ZIP 需要自行构建。

| 平台               | 下载                                                                                                                                                                                                                                   | 如何打开                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Windows x64        | [安装程序 EXE](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/MarketVerse-v2.2.2-setup-win-x64.exe) 或 [便携包 ZIP](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/MarketVerse-v2.2.2-win-x64.zip) | 安装后从开始菜单启动，或完整解压后双击 **启动 MarketVerse.cmd** |
| macOS · Apple 芯片 | [ARM64 应用包](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/MarketVerse-v2.2.2-macos-arm64.zip)                                                                                                                    | 完整解压后打开 **MarketVerse.app**                              |
| macOS · Intel      | [x64 应用包](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/MarketVerse-v2.2.2-macos-x64.zip)                                                                                                                        | 完整解压后打开 **MarketVerse.app**                              |
| GNU/Linux x64      | [桌面包 tar.gz](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/MarketVerse-v2.2.2-linux-x64.tar.gz)                                                                                                                  | 解压后进入 MarketVerse 目录，运行 `./MarketVerse.sh`            |
| 离线试玩           | [单个 HTML 文件](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/MarketVerse-v2.2.2-demo.html)                                                                                                                        | 仅模拟价格变化，不连接行情或读取账本。关闭后重置                |

请同时下载[中文启动指南](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/MarketVerse-v2.2.2-START.txt)和[SHA-256 清单](https://github.com/Joruno-c/MarketVerse/releases/download/v2.2.2/SHA256SUMS-v2.2.2.txt)，按[说明核对文件](docs/START.md)。桌面包未签名，macOS 未公证，系统可能拦截。请保留安全防护。完整包自带运行环境，启动后请保留服务窗口。单独发送 `127.0.0.1` 网址无法访问另一台电脑的程序。

<details>
<summary>v2.3.0 候选包发布核对清单（发布前链接不可用）</summary>

以下链接供维护者在[正式发布页](https://github.com/Joruno-c/MarketVerse/releases/tag/v2.3.0)上线后核对八个文件。发布前请使用上方的 v2.2.2。

- [Windows 安装程序](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/MarketVerse-v2.3.0-setup-win-x64.exe) · [Windows 便携包](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/MarketVerse-v2.3.0-win-x64.zip)
- [macOS Apple 芯片](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/MarketVerse-v2.3.0-macos-arm64.zip) · [macOS Intel](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/MarketVerse-v2.3.0-macos-x64.zip) · [Linux x64](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/MarketVerse-v2.3.0-linux-x64.tar.gz)
- [离线演示](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/MarketVerse-v2.3.0-demo.html) · [启动说明](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/MarketVerse-v2.3.0-START.txt) · [校验清单](https://github.com/Joruno-c/MarketVerse/releases/download/v2.3.0/SHA256SUMS-v2.3.0.txt)

</details>

<details>
<summary><strong>安装、升级、轻量模式和本机地址打不开时的处理</strong></summary>

## 桌面安装与升级

桌面端使用系统默认浏览器，在本机运行服务。模拟模式不需要联网和密钥。安装、升级和卸载详见 [Windows](docs/WINDOWS.md) 和 [macOS、Linux](docs/UNIX.md)。构建步骤与测试范围见[发布预检](docs/RELEASE.md)和[验证记录](docs/VERIFICATION.md)。

## 打开本机预览

**Windows x64 便携版**　将 `MarketVerse-v2.2.2-win-x64.zip` 全部解压，双击 **启动 MarketVerse.cmd**，保留启动窗口。这个版本自带运行环境。使用自行构建的精简包 `MarketVerse-v2.2.2-portable.zip` 时，请先安装 Node.js 24。

**源码版**　未安装 pnpm 时可先执行 `npm install -g pnpm@11.25.0`，再按[源码启动步骤](#从源码开发)构建并运行。

浏览器未自动打开时，手动访问 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。这个地址只指向当前电脑。请在同一台电脑启动程序并打开页面，直接双击 `index.html` 无法启动行情服务。

- 遇到「拒绝连接」时，重新运行启动文件。若 5173 端口被占用，先关闭占用它的旧服务。可用 [本机健康检查](http://127.0.0.1:5173/api/health) 确认服务版本。
- 使用支持 Canvas 2D 和 IndexedDB 的现代浏览器。硬件 WebGL 2 可提供更精细的画面。更换浏览器配置文件、端口或主机名会切换存储空间，迁移前请导出城市备份。
- 按 Ctrl+C 停止服务。更新源码后重新构建。更多启动、打包和故障排查见[本地启动指南](docs/START.md)。

</details>

## 查股票行情

| 想做什么         | 从哪里进入                                                 | 可以看到什么                                                                                                    |
| ---------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 找到一家公司     | 「全市场版图」选择美股、港股或 A 股，按 `/` 搜索代码或名称 | 公开目录无需个人密钥。按「仅有报价」筛选，点收录数字核对报价日期和缺价原因。部分证券只有交易日参考价或暂时缺价  |
| 看走势和行业表现 | 在版图打开「热力图」，点选个股                             | 有日线时可点「读取近期日线」或「读取日线」，对照开高低收与成交量。数据不全时可能只有收盘走势                    |
| 跟踪常看的股票   | 首页点「真实行情」，切到对应市场，点详情中的星标           | 用「自选列表」查看已加载的自选股，也可以比较涨跌幅。精选行情的覆盖取决于[数据源和个人权限](#精选行情与实时推送) |
| 比较公司规模     | 从侧栏打开「市值 500」                                     | 三地各 500 家公司的[固定日期市值快照](docs/TOP500.md)，刷新行情不会改变榜单                                     |

首页搜索只查当前已加载的资产。查不到某只股票时，打开[全市场版图](docs/WORLD.md)选择挂牌市场，清除之前的行业或品种筛选再搜索。例如在港股查 `0700.HK`，在 A 股查 `600519`。**收录数量与有报价的数量分开统计**，报价可能延迟，缺失时不会填入模拟价。

**行情表**　选好市场和行业，点侧栏「行情表」。在表里搜索公司、切换「仅自选」，或点列名按代码、价格、涨跌幅、成交量和市值排序。点一行即可定位到对应大楼。手机上可以横向滑动查看更多列，点个股详情的「展开行情」查看大图。

点城名旁的涨跌分布，可直接打开「涨幅优先」或「跌幅优先」。分布和排行按所选行业内有涨跌幅的报价统计。「仅看上涨」或「仅看下跌」筛选画面里的楼，不改变统计范围。有价格但缺少涨跌幅的股票仍能在「全部行情」中找到。过期报价退出行情表，旧楼只作参考。

查看模拟界面截图　[原版首页](docs/screenshots/quotes-home.png) · [市场入口](docs/screenshots/atlas.png) · [行情表](docs/screenshots/quotes-table.png) · [手机展开走势](docs/screenshots/quotes-mobile.png) · [日线图示例](docs/screenshots/candles-089.png) · [腾讯双塔](docs/screenshots/v2-hk.png) · [苹果环园](docs/screenshots/v2-apple.png) · [茅台酒坊](docs/screenshots/v2-cn.png) · [手机持仓图鉴](docs/screenshots/v2-empire-mobile.png) · [单文件离线试玩](docs/screenshots/rc5-demo.png)

## 精选行情与实时推送

「真实行情」同时读取所选市场的公开股票目录和精选报价。下表列出精选来源，完整股票目录见[全市场版图](docs/WORLD.md)。开启真实行情后会保留正在查看的市场。点「行情与外汇」核对来源、覆盖数量和汇率日期，点「返回模拟」继续离线查看示例。

| 市场     | 不填个人密钥                                     | 配置个人授权后                                  |
| -------- | ------------------------------------------------ | ----------------------------------------------- |
| 美股     | EODHD 延迟样本 AAPL、AMZN、TSLA、VTI             | EODHD 延迟快照，或 Finnhub 六只股票实时成交推送 |
| 港股     | 精选列表需要授权                                 | Tushare 日终或 EODHD 延迟快照，均为六只港股     |
| A 股     | 精选列表需要授权                                 | EODHD 沪深股票及 ETF 延迟快照                   |
| 加密资产 | Kraken 实时成交推送，订阅 48 个美元现货交易对    | 无需密钥                                        |
| 外汇     | 欧洲央行每日参考汇率，支持港币、人民币与美元折算 | 无需密钥                                        |

**配置个人行情**　Windows 完整包双击 **配置与检查行情.cmd**，源码版运行 `pnpm setup:feeds`。按[本机配置说明](docs/DATA_PROVIDERS.md#本机配置工具)设置密钥，重启应用。使用 EODHD 港股还需选择「切换港股来源」。切勿分享含 `.env` 的文件夹。

EODHD 和 Tushare 的股票快照缓存 15 分钟，过期后请在「行情与外汇」手动刷新。配置 `FINNHUB_API_KEY` 后，美股精选列表只使用 Finnhub 的初始报价和成交推送，可以查看会话分时，未接入历史日线。此前以个人账户验证了 Finnhub 美股和 EODHD 美股、港股、A 股。港股默认仍选 Tushare 日终，此前未验证该授权。详见[行情与授权](docs/DATA_PROVIDERS.md)及[报价与成交活动面板示例](docs/screenshots/rc9-city.png)。

<details>
<summary><strong>建筑的高度、颜色和街景如何反映行情</strong></summary>

## 建筑如何表示行情

![美股之城的默认视角](docs/screenshots/market.png)

| 城市     | 高度                                                                                   | 占地与造型                                               | 颜色                                                             |
| -------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------- |
| 全球市场 | 基准市值确定起点，可比价格相对基准的变化决定高度。缺市值以 6.50 起步，模拟可选当前市值 | 市值视图按市值分五档调整占地与装饰，价格视图保留原有地块 | 涨跌决定楼体颜色，相对价格控制装饰，分钟 RVOL 控制窗灯和人车密度 |
| 我的帝国 | 数量 × 原币单价 × 美元折算率，再按本城的固定门槛映射高度                               | 行业建筑、ETF 双塔、加密科技塔、现金金库                 | 当日涨跌或持仓损益，现金使用独立外观                             |

价格变化不会重排地块。楼高经过压缩，不能直接用于比较市值比例。楼体上的图形和简称帮助辨认资产，蓝灰色背景建筑仅作环境装饰。详见[行业建筑](docs/BUILDINGS.md)、[街道和工地](docs/STREETS.md)和[标识来源及许可](docs/MARKS.md)。

## 成交量和价格变化

- **读懂成交活动**　点选建筑，查看[成交活动](docs/ACTIVITY.md)卡片。它区分分钟相对量、单分钟成交量、日成交数据和中性背景。首次使用不把日成交量当作分钟放量。开发者可按[数据源说明](docs/DATA_PROVIDERS.md)单独测试已授权账户。
- **持续观察楼高**　市场视图的[长期成长](docs/GROWTH.md)保留原有基准，缩小大幅涨跌的显示比例。在[全市场版图](docs/WORLD.md)开启「长期观察」，可在本机保留已访问资产的起始报价。个人城市仍按持仓价值建楼。
- **收盘与跨日**　收到可用收盘价后，个人估值和楼高同步更新。遇到交易日历缺失、报价过期或拆股待核对时，按[验证记录](docs/VERIFICATION.md)中的不同情况处理。

## 市值与公司建筑

- **市值 500**　在左侧打开[市值街区](http://127.0.0.1:5173/#landmarks-US)。美股、A 股、港股各有 500 家公司，默认按公司排名，可改按挂牌。输入 `#500` 跳至榜尾，或选「跨排名对比」把 25 栋不同体量的楼放在一起。离线榜单固定在 2026 年 12 月 15 日美股、16 日 A 股和港股的参考快照。详见[数据和局限](docs/TOP500.md)。
- **按建筑找股票**　只记得楼名？问 Dottie「六角大楼是哪家公司？」她会把比亚迪的 A 股和港股分别列出来。也可以在港股街区点 **建筑图册**，搜 `干诺道中 50`，打开农业银行的「干诺石廊」。看过基座和立面后，点「查看真实行情」即可在行情表核对 `1288.HK`。图册统一楼高，实际规模和报价要回到市场看。
- **公司建筑**　在市场详情、全市场目录或个人持仓展开「建筑图鉴」。旋转模型，切换昼夜，看看苹果的环形内院、腾讯的空中连廊和茅台的酒坊屋脊。可以沿着[建筑路线](docs/BUILDINGS.md)看三座楼。先在上海看浦发银行的石柱和铜绿色穹顶，再到中环看交易广场的采光顶，最后切到夜景，看看诺华展馆亮起的菱形光幕。三地快照按公司和挂牌分别取前 50 名，共 152 个挂牌都有专属外墙、屋顶或门厅细节。共 1,592 条挂牌有独立造型。美股、A 股和港股各自的前 500 名均有实景取材说明，加上备选共 1,590 条。部分资料只确认办公地点或业务，建筑外形由项目原创设计。想把图鉴里的建筑带到自己的城市，可以在「显示设置」勾选「街区优先实景取材」。试试切换比亚迪的两种造型，再点「俯看」找六角内院。楼牌优先展示本地品牌图形和网站图标，缺图时在榜单中使用 67 种行业图形。详见[建筑设计](docs/BUILDINGS.md)。

![美股街区跨排名对比，按同一尺度展示 25 家公司的楼高和占地](docs/screenshots/v2-capitals.png)

</details>

<details>
<summary><strong>全市场版图、公司资料与其他品种</strong></summary>

## 查行情、日线与公司资料

- **找公司**　选市场后按 `/`，输入代码、名称或完整资产编号。用「前往建筑」定位，或从[行业卡片](docs/screenshots/atlas-sectors.png)进入街区。顶部可切换目录和热力图。
- **核对交易日**　本轮补充了 42 项美股只读证券参考价和 8 项港元 ETF 价格。港股有 292 项缺价证券可以回看较早的成交。北交所 358 项可对照四日行情，六只沪股已核对除息前后的未复权日线。
- **查行情**　点市场顶部的收录数字可按来源、报价日期和缺价名单查看。2026 年 12 月 14 日香港时间 20:16 起实测，四个市场共收录 39,819 项，其中 36,871 项有报价或参考价。含基金、延迟行情与交易日数据，未覆盖全部资产或提供全市场实时推送。见[覆盖实测与本机 CSV](docs/WORLD.md)、[美股和加密资产](docs/WORLD_US.md)、[港股和 A 股](docs/WORLD_ASIA.md)。
- **查看 K 线**　打开有日线的证券，点击「读取近期日线」。鼠标、触摸和左右键均可逐日核对开高低收和成交量。点击「收盘走势」切换为折线。见[模拟示例](docs/screenshots/candles-089.png)及[口径说明](docs/WORLD_US.md)。
- **查缺价原因**　美股展开「美股缺价原因」，可分别查身份、条款、零成交等七类记录。沪深按当批时间和交易阶段解释部分缺价。港股目录可单独筛选零成交和价格异常。选「缺价 · 有历史成交」查看此前最多六个交易日中的可核对记录，历史参考价不计入当前估值。港股临时柜台只供查阅。
- **看自己的分红日历**　进入「我的帝国」，点「持仓分红日历」并主动读取。按派发日、近期除息或历史记录查找持仓，点「定位」返回对应建筑。整市下载后在浏览器匹配，不传出持仓清单，不自动记账。见[查阅方法](docs/PORTFOLIO_WORLD.md)和[模拟示例](docs/screenshots/diary-089.png)。
- **找近期分红**　点任一股票市场顶部收录数字，选「开启整批分红日历」，打开[模拟目录](docs/screenshots/events-087.png)。可查近 30 天除息的股票，或按未来 30 天的派发日排序。只有已除息、能核实日期的项目才会出现。希望每次进版图都加载，可以勾选「自动读取三地分红日历」。还可筛选[派现同时送股或转增](docs/screenshots/rc2-cn-event.png)和[有原币每股金额](docs/screenshots/rc2-us-event.png)，两图均用模拟资料。见[分红日历](docs/CORPORATE.md)。
- **核对股数**　点[美股版图](http://127.0.0.1:5173/#atlas-US)顶部收录数字，选「开启财报股本」，再点「财报两数不同」。[查看模拟对照表](docs/screenshots/filings-085.png)。本次有 2,326 家发行人的同一份财报同时提供已发行和发行在外股数。勾选「自动读取美股财报股本」后，再次进入公开美股版图即可自动查阅。另可在三地股票目录筛选近三日内参考股数有变化的条目。见[口径与来源](docs/CORPORATE.md)。
- **建造自己的城市**　部分股票可直接展开「参考股本」核对来源、单位与日期，有连续记录时最多对照三个交易日。沪深、港股和美股部分股票支持手动开启近两年除息日历。主动点选证券时，程序另查可用的[股本、基金份额与现金分红](docs/CORPORATE.md)。点「记入帝国」，核对成本后保存。到账股息需按结算单确认，公告不会自动增加现金。见[登记持仓与估值](docs/PORTFOLIO_WORLD.md)。

### 其他品种和分类

- **看交易所现货**　[Kraken 美元现货](http://127.0.0.1:5173/#atlas-kraken-CRYPTO)有独立报价和 UTC 日线，不重复计入全球项目数。
- **查加密资产**　把[项目特征](docs/screenshots/crypto-topics-0811.png)、平台和成交额叠加筛选，点进一栋楼可对照[美元成交额和日线](docs/screenshots/crypto-bars-0811.png)。实测可以查到 101 种特征，覆盖 4,552 个项目。
- **查分类**　加密资产还可以用「平台标签」和行业组合筛选，单独看有正成交额的项目。同一代码对应多个项目时可在详情里对照编号。点击收录数字进入「按分类依据查看目录」。可单独查找待分类、按主营业务整理或有项目资料标签的条目。A 股先选 ETF 或 LOF，再按「基金名称主题」细分，查看 13 组不同的[基金双塔](docs/screenshots/themes-088.png)。主题取自扩展简称，不能证明持仓构成。
- **浏览债券**　A 股版图加入 B 股和债券。打开[沪市债券目录](http://127.0.0.1:5173/#atlas-bonds-CN)，选「仅有报价」再进入[可转债街区](docs/screenshots/bonds.png)。[深市现券目录](http://127.0.0.1:5173/#atlas-szbonds-CN)另含 20,267 个日表条目。合并两份独立目录和主版图，去重后共 82,609 项，其中 36,599 项有报价或参考价。

### 从目录定位公司建筑

- **查看单栋模型**　在详情中展开[建筑图鉴](docs/screenshots/book-0810.png)，按 45 度旋转，换日景或夜景，查看楼体标识。图鉴用统一高度方便对照。可看[塔吊与压机](docs/screenshots/crane-0810.png)、[医药与零售](docs/screenshots/stores-0810.png)和[楼影](docs/screenshots/light-0810.png)。
- **逛不同街区**　两种渲染模式共用 [91 种建筑设计](docs/BUILDINGS.md)。查看[商业银行、半导体与电子仪器夜景](docs/screenshots/tech-085.png)、[轻量模式下的同一视角](docs/screenshots/tech-085-light.png)或[生物制品街区](docs/screenshots/bio-085.png)。拉远镜头，可看到[街区外围的低层建筑](docs/screenshots/blocks-087.png)。放大路口，可以看到[店面灯光与导向标线](docs/screenshots/street-086.png)和[轻量版公园夜景](docs/screenshots/park-086-light.png)。也可对照[芯片、医药和黄金双塔](docs/screenshots/funds-088.png)与[轻量画面](docs/screenshots/funds-088-light.png)。进入 A 股版图，筛选「REIT」和「房地产」，按名称主题查看[九种建筑外观](docs/screenshots/reit-themes.png)。这些主题仅来自名称，不能据此确认底层资产。
- **无需独立显卡**　系统会在硬件 WebGL 和轻量城市间自动选择。也可直接[打开轻量模式](http://127.0.0.1:5173/?renderer=cpu#atlas)。两种方式共用行业建筑、标签、空中视角、模拟天气和拍照功能。详见[实测](docs/PERFORMANCE.md)。

![单一行业的模拟街区](docs/screenshots/atlas-city.png)

</details>

<details>
<summary><strong>金融图层、分红动画、量价变化和城市摄影</strong></summary>

## 在一栋楼上读懂三个指标

[启动本机服务](docs/START.md)后，打开[金融图层实验室](http://127.0.0.1:5173/#insights)。初始选中特斯拉，首次运行的模拟现价为 84 美元。如果改过价格，可先用面板右上角的重置按钮恢复示例。依次拖动三个滑杆，可以看到各自的变化。

- 紫色光环表示历史波动率。调高数值，光环变宽、变亮。点击「计算口径」查看采样频率和样本数。
- 金色环线表示成交量加权均价（VWAP）对应的高度。把「现价相对 VWAP 偏离」从 −7% 调到 +5%，参考价会从约 90.32 美元降到 80 美元，金线从楼顶上方移到下方。股价、楼高和街道活动保持原值。
- 青色外圈表示换手率。模拟股票采用上个交易日的总股本。真实股票在单位和同期股本可核对时可自动计算，部分来源也可手动补充。加密资产不显示股本换手率。

![特斯拉楼下的波动率光环、外圈换手率和金色 VWAP 参考线](docs/screenshots/insights.png)

进入全球市场，选择一栋楼，点击「俯看光环」调整视角。数据不足时点击「金融图层」查看原因。个人城市按持仓价值建楼，资产详情仍显示可用的 VWAP 数值。查看[指标来源与公式](docs/INDICATORS.md)、[市场俯视图](docs/screenshots/inspect.png)和[小屏画面](docs/screenshots/insights-mobile.png)。

## 让股息从持仓楼飞到现金楼

打开[只读分红示例](http://127.0.0.1:5173/#dividend)，点「播放分红」，跟随金色轨迹看一笔 42.50 美元的模拟股息到账。回退一步再前进，可以核对这笔现金变化。重复播放不会重复入账。

在自己的城市，展开股票或 ETF 持仓，选择「记录股息」。在[组合报告与流水](docs/ACCOUNTING.md)中可定位有来源的分红。股息由用户登记或导入，程序不会自动查询券商。含全市场扩展资产的备份采用第 5 版，保留旧版记录，详见[存档与迁移](docs/BACKUPS.md)。

![英伟达的模拟股息到账](docs/screenshots/dividend.png)

## 看懂一栋正在收缩的繁忙大楼

启动服务后打开[成长实验室](http://127.0.0.1:5173/#growth)。四栋楼用同一个起始市值对比量价组合。选择英伟达，点「放量下跌」，看楼体降下、屋顶装饰退回。再点「缩量下跌」，同一高度的街区逐渐安静。点「数据与状态」可模拟拆股、停牌、断线和缺报。调试数据和真实行情、个人账本相互隔离。

![四种量价组合的模拟楼宇](docs/screenshots/growth.png)

[放量下跌与历史高点](docs/screenshots/decline.png) · [50 栋街景](docs/screenshots/street-growth.png) · [小屏操作](docs/screenshots/mobile-growth.png)

从 4 栋切换到 [50 栋](docs/screenshots/fifty.png) 或 500 栋，可选楼、定位和摄影。查看[成长规则与验收步骤](docs/GROWTH.md)、[完整分钟相对成交量](docs/ACTIVITY.md)和[实测记录](docs/VERIFICATION.md)。真实模式计算分钟相对量至少要积累 5 个可比日同一分钟的有效样本，历史均量还要大于零。历史不足时，可查看上一个完整分钟的成交量。日成交数据只供查阅。

## 俯瞰城市与摄影

方向键、WASD 或鼠标拖动平移，按住 Shift 拖动旋转，滚轮缩放。通过天气菜单切换本机模拟的晴、多云、雨、雪或雾，可随时定格车流和行人。点相机选择横幅、竖幅或方形构图，预览后保存到本机。照片不含操作界面，建筑和标识可能透露持仓。详见[视角与摄影](docs/EXPLORATION.md)、[模拟天气](docs/WEATHER.md)、[建筑构造](docs/BUILDINGS.md)和[街道细节](docs/STREETS.md)。

![无需 WebGL 的轻量城市模拟夜景](docs/screenshots/light.png)

![个人城市建造回放，已完成六笔流水](docs/screenshots/replay.png)

</details>

<details>
<summary><strong>过往版本导览</strong></summary>

## 过往版本导览

- 打开[美股版图](http://127.0.0.1:5173/#atlas-US)，点「收录」并开启整批分红日历。选择[未来 30 天除息](docs/CORPORATE.md)，按日期查阅预计安排。进入「我的帝国 → 持仓分红日历 → 将除息」可在浏览器里匹配当前持仓。本批共有 298 条预计安排，均未计入收益。
- [加密主目录](http://127.0.0.1:5173/#atlas-CRYPTO)可按项目编号查[流动性与交易对](docs/CRYPTO_LABELS.md)。不同场所的价格各自标明时间，不参与个人估值。
- 查看[云计算机房](docs/screenshots/cloud-campus.png)的机柜、玻璃通道和屋顶风机。轻量城市复用天空渐变，在 500 栋模拟街区做了[禁用 GPU 的对照测试](docs/PERFORMANCE.md)。

- 在[全球版图](http://127.0.0.1:5173/#atlas)按市场和行业进入街区。12 月 14 日的四个主目录包含 39,819 项，其中 36,871 项有延迟报价或交易日参考价。本批新增 26 只港元 ETF 参考价，为 773 项美股只读证券补上发行人行业，仍有 2,948 项缺价。详见[分市场统计](docs/WORLD.md)。
- 在[加密资产](http://127.0.0.1:5173/#atlas-CRYPTO)点「收录」再选「多周期涨跌」，可比较同一快照的 1 小时、24 小时和 7 天涨跌。点「更多加密项目」可主动加载[个人查阅目录](docs/CRYPTO_LABELS.md)。[Powered by CoinPaprika](https://coinpaprika.com/) 提供的项目与其他来源可能重叠，单独展示，不写入持仓。
- 在[美股版图](http://127.0.0.1:5173/#atlas-US)搜索 ADBE，查看[软件园区日夜图鉴](docs/screenshots/rc6-software.png)。两翼由架空玻璃连廊连接，侧面灯墙模拟代码行。图鉴使用固定高度，楼体颜色不表示实时涨跌。
- 在[Kraken 美元现货](http://127.0.0.1:5173/#atlas-kraken-CRYPTO)选择「链上数据 → 域名服务」，点选 ENS 或 FIDA，在图鉴里查看[域名解析塔](docs/screenshots/kraken-domain.png)。另可在全球聚合目录点顶部收录数字，按[加密项目身份](docs/CRYPTO_REVIEW.md)筛选。

- [加密资产](http://127.0.0.1:5173/#atlas-CRYPTO)可按流通量、总量和上限查阅。打开「代币供应」，按原生数量和来源日期核对。本次 15,045 个项目中，14,135 项有可用资料。[查看口径](docs/CRYPTO_LABELS.md)。
- [分红筛选](docs/CORPORATE.md)可以单独查看特别股息和可选以股代息。同一天出现普通股息和特别股息时，详情分列两笔金额。
- 三地公开目录共核对 13,053 项参考股本。进入 [A 股版图](http://127.0.0.1:5173/#atlas-CN)，点「收录」再选「北交所股本」，可看 359 家公司的总股本、流通股本和占比。开启整批分红日历可查看原币、每股税前现金及每 10 股送转比例。个人城市只在浏览器中匹配持仓。数据会随来源更新，详见[样本和口径](docs/CORPORATE.md)。
- 遇到北交所日线尚未更新，可在缺价清单查看[上个交易日的历史成交示例](docs/screenshots/rc2-bj-history.png)。示例使用模拟资料，历史值不进入持仓估值。
- [航运公司的龙门架和悬空货箱](docs/screenshots/rc3-shipping.png)在轻量图鉴和 WebGL 中均可查看。港股街区的路口增加了黄格标线。对照[白天街景](docs/screenshots/rc2-hk-road.png)和[轻量夜景](docs/screenshots/rc2-hk-road-night.png)。轻量城市复用地面纹理，减少首次缩放的等待时间，详见[性能实测](docs/PERFORMANCE.md)。

</details>

<details>
<summary><strong>开发与验证命令</strong></summary>

## 开发与验证

| 命令                                          | 用途                                                                                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm setup:dottie`                           | 安装本机模型与引擎。加 `--check` 只检查文件，Mac 和 Linux x64 可单独加 `--fast` 安装轻量模型                                        |
| `pnpm dev`                                    | 在 127.0.0.1 的 5173 端口启动 Vite 与本机行情接口，支持热更新                                                                       |
| `pnpm typecheck`、`pnpm lint`                 | TypeScript 严格检查与 ESLint                                                                                                        |
| `pnpm test`                                   | 运行 Vitest 测试及 Node 启动器、归档与发行文件测试                                                                                  |
| `pnpm build`                                  | 在 `dist/` 构建网页 `web/`、本机服务 `MarketVerse.mjs`、行情工具 `Feeds.mjs`、社区 `Community.mjs` 和声明 `THIRD_PARTY_NOTICES.txt` |
| `pnpm start`、`pnpm preview`                  | 启动已构建的本机服务，后者不自动打开浏览器                                                                                          |
| `node tools/pack.mjs`、`pnpm package:win`     | 构建完成后生成精简包，后者还生成自带运行环境的 Windows x64 包，输出到 `artifacts/`                                                  |
| `pnpm installer:win`                          | 在 Windows 上用上一步的完整 ZIP 创建安装程序                                                                                        |
| `pnpm package:unix`                           | 构建 Linux x64 和两种 Mac 包                                                                                                        |
| `pnpm package:source`                         | 按源码清单生成不含本机数据的开源 ZIP                                                                                                |
| `pnpm package:demo`                           | 生成一个离线模拟城市 HTML 文件                                                                                                      |
| `pnpm package:release`、`pnpm verify:release` | [本机制包与复核](docs/RELEASE.md)，整理 Windows 安装版和便携版、两种 Mac 包、Linux 包、单页、指南与校验清单                         |
| `pnpm setup:feeds`                            | 在本机配置个人授权和港股来源。`pnpm verify:feeds --status` 只看配置状态，不联网                                                     |
| `pnpm verify:feeds`                           | [行情源自检](docs/DATA_PROVIDERS.md)会联网。默认仅查公开源，已有个人授权时可在本机追加 `--personal`                                 |
| `pnpm build:exhibit`、`pnpm preview:exhibit`  | 构建公网展馆，或在 5188 端口预览临时副本，退出后清空展品                                                                            |
| `pnpm community`                              | 启动独立的本机社区进程，默认使用 8790 端口                                                                                          |
| `pnpm exec playwright install chromium`       | 没有受支持的浏览器时安装测试浏览器                                                                                                  |
| `pnpm test:e2e`                               | 在 5176 端口验证城市交互、存储、账本和导入导出                                                                                      |
| `pnpm benchmark`                              | 测量 500 栋旋转、动态量价轮播与晴雨两种街景的 WebGL 和纯 CPU 帧率                                                                   |
| `pnpm gateway`                                | 单独运行 8787 端口的旧版模拟接口，正常使用无需此命令                                                                                |

开发服务与构建后的预览共用 5173 端口，请选用其中一个。Windows 浏览器测试优先使用 Chrome 或 Edge，其余环境使用 Playwright Chromium。集成测试与基准测试需串行运行。默认浏览器自动选择轻量模式，WebGL 专项基准显式使用 SwiftShader。Windows 下在 PowerShell 设置 `$env:MARKETVERSE_GPU='1'` 后运行 `pnpm benchmark`，可请求 Direct3D 11 硬件加速，实际渲染设备以报告为准。设置 `MARKETVERSE_CAPTURE=1` 再运行集成测试可刷新文档截图。

</details>

<details>
<summary><strong>仓库文件索引与配置说明</strong></summary>

## 仓库文件索引

### 主要目录

| 目录                                          | 能找到什么                                         |
| --------------------------------------------- | -------------------------------------------------- |
| [apps](apps/README.md)                        | 网页入口、市场街区、组合管理、社区界面和本机网关   |
| [packages](packages/README.md)                | 三维渲染、行情适配、账本计算、数据类型和浏览器存储 |
| [docs](docs/README.md)                        | 按任务查找启动、行情、记账、隐私与验证文档         |
| [examples](examples/README.md)                | 本机行情表头、公司股本和分红示例                   |
| [tests](tests/README.md)                      | 浏览器操作场景、轻量模式和性能测试                 |
| [tools](tools/README.md)                      | 启动器、离线试玩生成器、源码归档和桌面打包脚本     |
| [.github/workflows](.github/workflows/ci.yml) | Windows、macOS、Linux 的自动化检查流程             |

### 启动与开发配置

| 文件                                           | 用途                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| [启动 MarketVerse.cmd](启动%20MarketVerse.cmd) | Windows 默认入口。源码版要先构建，便携版要先完整解压               |
| [启动轻量版.cmd](启动轻量版.cmd)               | 打开同一个服务的 CPU 渲染视图                                      |
| [配置与检查行情.cmd](配置与检查行情.cmd)       | 离线查看配置、设置本机密钥和港股来源，可按需联网验证               |
| [.env.example](.env.example)                   | 可选行情密钥、本机 CSV 路径和社区地址的空白模板                    |
| [package.json](package.json)                   | 版本、开发依赖和可用的 pnpm 命令                                   |
| [pnpm-workspace.yaml](pnpm-workspace.yaml)     | 声明应用、共享包和允许执行构建脚本的依赖                           |
| [pnpm-lock.yaml](pnpm-lock.yaml)               | 固定实际安装的依赖版本，便于复现构建                               |
| [tsconfig.json](tsconfig.json)                 | 指定 TypeScript 严格检查的范围和规则                               |
| [eslint.config.js](eslint.config.js)           | 检查 JavaScript、TypeScript 和 React Hooks 用法                    |
| [.prettierrc.json](.prettierrc.json)           | 统一引号、分号和建议行宽                                           |
| [vitest.config.ts](vitest.config.ts)           | 在应用和共享包中查找单元测试                                       |
| [playwright.config.ts](playwright.config.ts)   | 选择测试浏览器、渲染方式和失败截图策略                             |
| [playwright.bench.ts](playwright.bench.ts)     | 单独指定性能测试的视口和服务地址                                   |
| [.gitattributes](.gitattributes)               | Windows 命令脚本使用 CRLF，其他文本使用 LF，避免检出设置改变便携包 |
| [.gitignore](.gitignore)                       | 阻止未跟踪的本机配置、私人数据和构建产物被常规提交收录             |

本页 [README.md](README.md) 提供项目介绍和启动步骤。参与开发前请看[贡献流程](CONTRIBUTING.md)和[自动化助手协作约定](AGENTS.md)。代码的使用与分发条件见 [MIT 许可证](LICENSE)。

</details>

## 边界与后续路线

持仓、交易和成本保留在本机。没有账户同步、云备份、遥测或交易下单。社区只接收经用户确认的匿名外观，楼群的轮廓仍有可能被人认出。可录入内置目录中的股票、ETF 和加密资产。现金以美元结算，可手动登记股票和 ETF 正向拆股。当前没有自动公司行动源，暂不处理并股、税务和多币种现金账户。移动端以触屏浏览为主，精细规划建议使用桌面。

后续重点是股票行情覆盖、价格时效和行业对比。详见[架构](docs/ARCHITECTURE.md)、[开发路线](docs/ROADMAP.md)、[贡献指南](CONTRIBUTING.md)和[验证记录](docs/VERIFICATION.md)。

## 许可

原创代码采用 [MIT](LICENSE) 许可。字体、图表和标识保留各自许可。TradingView Lightweight Charts™ © 2026 [TradingView, Inc.](https://www.tradingview.com/) 使用 Apache 2.0 许可。城市建筑和街道由代码生成。第三方素材、商标和行情数据的使用及再分发需要单独核实授权。
