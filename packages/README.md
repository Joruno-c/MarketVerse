# 共享包

[网页和网关](../apps/README.md)使用以下五个包。计算持仓盈亏时从账本入手，调整外观时从渲染引擎入手。

| 包 | 负责什么 | 继续阅读 |
| --- | --- | --- |
| [city-engine](city-engine/src/) | 生成行业建筑、街景和光影，处理相机与楼体点选 | [建筑图鉴](../docs/BUILDINGS.md) · [性能记录](../docs/PERFORMANCE.md) |
| [market-engine](market-engine/src/) | 提供模拟行情，读取并统一各市场的报价、股本与分红资料 | [行情来源](../docs/DATA_PROVIDERS.md) · [股本和分红](../docs/CORPORATE.md) |
| [portfolio-engine](portfolio-engine/src/) | 用十进制金额计算持仓、现金和收益，区分外部资金流与盈亏 | [记账规则](../docs/ACCOUNTING.md) |
| [shared](shared/src/) | 维护资产标识、行情和各模块共用的数据类型 | [架构说明](../docs/ARCHITECTURE.md) |
| [storage](storage/src/) | 将账本和快照保存在浏览器本地，校验备份并迁移旧存档 | [备份与恢复](../docs/BACKUPS.md) |

在仓库根目录运行 `pnpm typecheck` 核对各包接口。若只需验证账本，可运行 `pnpm exec vitest run packages/portfolio-engine`。
