# 构建、启动与打包

以下命令都从仓库根目录执行。先按[启动说明](../README.md)安装依赖。桌面包需要先执行 `pnpm build`，打包结果位于本机 `artifacts/`。

使用本机 Chrome 运行 `node tools/city-review.mjs`，在 `artifacts/city-review/` 查看真实 WebGL 截图、遮挡像素检查、500 栋楼体测试和离线对照页。可传入旧版源码根目录作为第一个参数，使用同一台机器、机位、模拟输入和依赖对比。只对可信的本地源码运行此命令。完整城市交互性能另用 `pnpm benchmark` 测量。

| 要做什么                                          | 命令                          | 入口                                                 |
| ------------------------------------------------- | ----------------------------- | ---------------------------------------------------- |
| 构建网页和本机服务                                | `pnpm build`                  | [服务端构建](build.mjs)                              |
| 检查本机配置或按需联网验证                        | `pnpm setup:feeds`            | [行情配置与验收](../apps/gateway/src/verifyFeeds.ts) |
| 安装或检查本机模型（仅检查时附加 `--check`）      | `pnpm setup:dottie`           | [Dottie 安装器](dottie.mjs)                          |
| 打开完整应用                                      | `pnpm start`                  | [启动器](launcher.mjs)                               |
| 生成可单独打开的模拟城市 HTML                     | `pnpm package:demo`           | [离线试玩](preview.mjs)                              |
| 核对文件清单并生成源码 ZIP                        | `pnpm package:source`         | [源码打包](source.mjs)                               |
| 生成精简包和含 Node.js 的 Windows 便携包          | `pnpm package:win`            | [便携打包](pack.mjs)                                 |
| 生成 Linux 和 macOS 包                            | `pnpm package:unix`           | [Unix 构建](unix/build.mjs)                          |
| 在 Windows x64 隔离测试安装和卸载                 | `node tools/windows/test.mjs` | [安装测试](windows/test.mjs)                         |
| 单独将 Windows 便携包封装为安装程序               | `pnpm installer:win`          | [Windows 安装程序](windows/build.mjs)                |
| 在 Windows x64 验证启动、编译安装器并整理八个文件 | `pnpm package:release`        | [本地交付](release.mjs)                              |
| 离线复核交付目录、编译记录和 SHA-256              | `pnpm verify:release`         | [交付文件测试](release.test.mjs)                     |

制作完整交付目录时，确保 5173 端口空闲。首次制作桌面包可能需要下载运行时。在 Windows x64 依次执行以下命令。

```powershell
pnpm build
pnpm package:demo
pnpm package:win
pnpm package:unix
node tools/windows/test.mjs
pnpm package:release
pnpm verify:release
```

交付目录只含 Windows 安装器与便携 ZIP、两种 Mac 应用包、Linux 包、单页演示、首次指南和校验清单。请在本机另存运行时缓存、Windows 安装器原件及同名的 `.exe.build.json` 编译记录，供离线复核。即使重新计算了清单，交付副本仍须与本次构建逐项吻合。

源码与安装包各自使用独立的文件清单。新增文档时请检查[源码清单测试](source.test.mjs)，避免将个人配置、账本或缓存打入归档。各目标平台的原生测试与已知限制见[发布检查](../docs/RELEASE.md)。
