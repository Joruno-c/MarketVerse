# 构建、启动与打包

以下命令都从仓库根目录执行。先按[启动说明](../README.md)安装依赖。桌面包需要先执行 `pnpm build`，打包结果位于本机 `artifacts/`。

| 要做什么 | 命令 | 入口 |
| --- | --- | --- |
| 构建网页和本机服务 | `pnpm build` | [服务端构建](build.mjs) |
| 检查本机配置或按需联网验证 | `pnpm setup:feeds` | [行情配置与验收](../apps/gateway/src/verifyFeeds.ts) |
| 打开完整应用 | `pnpm start` | [启动器](launcher.mjs) |
| 生成可单独打开的模拟城市 HTML | `pnpm package:demo` | [离线试玩](preview.mjs) |
| 核对文件清单并生成源码 ZIP | `pnpm package:source` | [源码打包](source.mjs) |
| 生成精简包和含 Node.js 的 Windows 便携包 | `pnpm package:win` | [便携打包](pack.mjs) |
| 在 Windows x64 验证启动与整理四个候选文件 | `pnpm package:release` | [本地交付](release.mjs) |
| 离线复核候选目录、文件内容和 SHA-256 | `pnpm verify:release` | [候选文件测试](release.test.mjs) |
| 将 Windows 便携包封装为安装程序 | `pnpm installer:win` | [Windows 安装程序](windows/build.mjs) |
| 生成 Linux 和 macOS 包 | `pnpm package:unix` | [Unix 构建](unix/build.mjs) |

制作候选文件前，先完成构建、离线单页与 Windows 便携包，确保 5173 端口空闲。首次制作桌面包可能需要下载运行时。源码与安装包各自使用独立的文件清单。新增文档时请检查[源码清单测试](source.test.mjs)，避免将个人配置、账本或缓存打入归档。详见[发布检查](../docs/RELEASE.md)。
