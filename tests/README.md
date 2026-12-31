# 浏览器回归与性能测试

在仓库根目录安装依赖后，选择需要验证的操作。Playwright 默认在 `127.0.0.1:5176` 启动测试服务，回归和性能测试请分开运行。

GitHub 在四台独立的 Linux 标准运行器上分组运行完整浏览器测试。要复现某一组，可运行 `pnpm test:e2e --shard=1/4`，把分子换成 1 到 4。每组都用同一个测试端口，在本机请逐组运行。普通的 `pnpm test:e2e` 会一次执行所有用例。

| 验证目标                                       | 命令                                              |
| ---------------------------------------------- | ------------------------------------------------- |
| 三地 500 家公司、按挂牌查看与榜首榜尾对比      | `pnpm test:e2e tests/capitals.spec.ts`            |
| 方向键、WASD、平移、旋转与输入焦点             | `pnpm test:e2e tests/navigation.spec.ts`          |
| 全部浏览器操作                                 | `pnpm test:e2e`                                   |
| 收盘估值、A 股跨年提醒与两种画质的撤楼过程     | `pnpm test:e2e tests/consistency.spec.ts`         |
| 初次订阅、完整分钟、历史可比量与日频活动       | `pnpm test:e2e tests/activity.spec.ts`            |
| 长期楼高、切换尺度、版图记忆与跨日拆股核对     | `pnpm test:e2e tests/long-growth.spec.ts`         |
| 快照过期、重试和港股来源隔离                   | `pnpm test:e2e tests/quotes.spec.ts`              |
| 跨页管理长期观察、移除前的版本核对             | `pnpm test:e2e tests/observation-manager.spec.ts` |
| 无 WebGL 时的轻量模式                          | `pnpm test:e2e tests/light.spec.ts`               |
| 个人城市的时间轴                               | `pnpm test:e2e tests/replay.spec.ts`              |
| 两个标签页记账和调整布局时防止旧数据覆盖新流水 | `pnpm test:e2e tests/concurrency.spec.ts`         |
| 市场与持仓的建筑图鉴、窄屏                     | `pnpm test:e2e tests/landmarks.spec.ts`           |
| 独立公网展馆的临时副本与跨浏览器撤回           | `pnpm test:e2e tests/exhibit.spec.ts`             |
| 社区发布、访问和撤回                           | `pnpm test:e2e tests/community.spec.ts`           |
| 断网打开单文件试玩                             | `pnpm test:e2e tests/preview.spec.ts`             |
| 三地行情表按相同合成报价检查固定排序与搜索耗时 | `pnpm benchmark tests/stock-search.bench.ts`       |
| 当前市场页面价格与楼高更新延迟，使用合成收件 | `pnpm benchmark tests/feed-cadence.bench.ts` |
| 测量街区拖动、缩放和绘制速度                   | `pnpm benchmark`                                  |

单独测量行情表时，在当前终端把环境变量 `MARKETVERSE_LOOKUP_BENCH` 设为 `1`。每次更新六行，先校验全量排序和新路径的挂牌、报价以及来源统计，再交替运行两种算法。计时仅包含本机筛选、排序和来源汇总，使用合成数据，不含网络、浏览器绘制和首次输入。默认不执行这组计时。

浏览器场景使用 [Playwright 配置](../playwright.config.ts) 匹配 `*.spec.ts`。性能测试通过[独立配置](../playwright.bench.ts)匹配 `*.bench.ts`，对比结果时请记录浏览器、渲染器和分辨率，详见[性能记录](../docs/PERFORMANCE.md)。

`pnpm test` 单独执行应用和共享包里的 Vitest 测试，以及打包工具的 Node.js 测试。
