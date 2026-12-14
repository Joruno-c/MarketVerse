# 本机数据 CSV 模板

先把需要的模板复制到仓库外的个人目录，再填入有权使用的数据。保留原始表头、列顺序和 UTF-8 编码。

| 文件 | 包含的内容 | 在本机 `.env` 中设置 |
| --- | --- | --- |
| [quotes.example.csv](quotes.example.csv) | 只有行情表头。按行填写市场、资产编号、代码、价格、时间和来源等字段 | `WORLD_QUOTES_FILE` |
| [corporate.example.csv](corporate.example.csv) | 虚构的 MVDEMO 股本和分红各一行。用 `capital` 或 `dividend` 区分记录 | `CORPORATE_FILE` |

1. 初次配置时，在仓库根目录将 [环境变量模板](../.env.example) 复制为 `.env`。已有配置时直接修改对应项。
2. 将所需变量设为本机 CSV 文件路径。要让两份资料指向同一项资产，须保持 `assetId` 一致。
3. 重启 MarketVerse，在全市场版图选择「本机行情」。请按[行情格式](../docs/WORLD.md)和[公司资料格式](../docs/CORPORATE.md)核对文件。

这两个模板用于查阅资料。读取分红不会自动记入现金。个人城市的备份与恢复请看[存档说明](../docs/BACKUPS.md)。打包工具会核对两份模板的内容，请勿直接填入个人数据。
