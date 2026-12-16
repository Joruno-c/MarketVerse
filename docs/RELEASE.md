# MarketVerse 发布预检

本说明用于核对 `2.0.0-rc.9` 候选版。普通用户请先看[下载与启动](START.md)。工作流配置本身不能证明平台兼容。发布前应逐项记录实际结果、提交号、运行器版本与验证日期。没有运行记录的项目应标为待验证。是否上传、签名、开放社区或宣布正式发布，由项目所有者单独决定。

当前平台的本机试验和未验证项见[验证记录](VERIFICATION.md)。在仓库根目录运行 `pnpm package:source`，得到只含源码和文档的归档。解压后以包含 `package.json` 的 `MarketVerse` 目录为仓库根目录。安装文件、校验清单和整份 ZIP 应与源码分开管理。项目默认不连接公网社区。

## 固定输入

1. 使用同一提交的干净工作副本，记录 `git rev-parse HEAD` 和 `git status --short` 的结果。不要把本机 `.env`、账户资料、行情文件、缓存、浏览器配置或历史发行目录带入构建环境。
2. 对齐 `package.json`、`tools/launcher.mjs` 与网关 `/api/health` 的版本。保留预发布后缀，不能把候选包改名当作正式版。
3. 使用 Node.js `24.24.0`、`package.json` 指定的 `pnpm@11.25.0` 和仓库内的 `pnpm-lock.yaml`。核对 `node --version`、`pnpm --version`。浏览器自动化版本也以锁文件为准。
4. `tools/pack.mjs` 和 `tools/unix/runtime.mjs` 对内置运行时的官方归档与可执行文件做 SHA-256 校验。更新时核对 [Node.js 发行清单](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt)、许可及 `tools/windows/build.mjs` 中的相应固定值。首次获取依赖、浏览器和运行时需要联网，无需行情密钥或社区地址。
5. 使用新检出的源码制包。[换行规则](../.gitattributes)为 Windows 命令脚本保留 CRLF，其他文本使用 LF。旧目录中的文件可能沿用原有换行。若两次构建的 ZIP 校验值不同，可用 `git ls-files --eol` 检查打包的文档、示例、网页入口和启动器。无需改变电脑的全局 Git 设置。

## 持续集成范围

[工作流](../.github/workflows/ci.yml) 在拉取请求、`main` 或 `master` 的推送以及手动选择时执行验证。同一事件和引用的新运行会取消旧运行。所有任务仅申请 `contents: read`，检出后不保留 Git 凭据，不配置仓库秘密、自动发布、部署或制品上传。

| [托管运行器](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) | 原生包与安装检查                                                | 浏览器检查                           |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------ |
| `ubuntu-24.04`，x64                                                                      | 验证并解压 Linux 包，启动便携服务，临时安装、轻量启动、卸载     | 完整 Playwright 测试集               |
| `windows-2025`，x64                                                                      | 隔离安装专项，精简包与完整包启动，普通和轻量参数、离线配置检查、候选目录与校验清单 | 离线单页、轻量启动、多标签页账本冲突、本机社区 |
| `macos-15`，Apple 芯片                                                                   | 验证并解压 ARM64 包，以应用入口启动，临时安装、轻量启动、卸载   | 同 Windows                           |
| `macos-15-intel`，Intel                                                                  | 仅手动选择 `macos_intel` 后执行，验证 x64 原生包                | 同 Windows                           |

各桌面包验证时会用 `--status` 检查行情工具能离线启动且不会写入 `.env`。三项常规任务都执行类型检查、静态检查、单元与集成测试、生产构建和本机启动检查。每项浏览器验证使用临时浏览器上下文，测试服务运行在 `127.0.0.1:5176`。浏览器用例应使用演示数据、测试响应和本机社区，避免接入真实市场和外部社区。不要将失败追踪、截图或含撤回密钥的响应作为公开制品。

工作流按 [GitHub 安全建议](https://docs.github.com/en/actions/reference/security/secure-use) 固定完整提交。更新时逐项核对维护仓库的发布记录和对应提交。当前选用 [actions/checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1)、[actions/setup-node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0) 和 [pnpm/action-setup v6.1.1](https://github.com/pnpm/action-setup/releases/tag/v6.1.1)。运行器镜像、系统浏览器、系统编译器和签名时间仍会变化。固定依赖不能保证两次构建逐字节相同。

## 本机复核

在项目根目录执行。任一步失败先查明原因，再继续处理同一版本。使用新的临时系统用户或隔离测试机，确保 5173 和 5176 端口空闲，不要停止其他人的服务。

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm package:demo
```

浏览器测试使用 [Playwright 无头 Chromium](https://playwright.dev/docs/browsers)。Windows 优先使用测试配置中指定位置的 Chrome 或 Edge，缺少这些浏览器时才需下载无头浏览器。Linux 应先确认机器具备 Chromium 所需的系统库和中文字体。

```sh
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

### Windows x64

需要系统 .NET Framework 的 64 位 C# 编译器和 WinForms。安装专项只运行仓库提供的隔离脚本，用临时文件模拟快捷方式和注册表，验证安装、完整性、篡改拒绝、重复安装、个人文件保留与卸载。该专项不能证明真实开始菜单、注册表或桌面快捷方式已经实机验证。

```powershell
pnpm package:win
node tools/windows/test.mjs
pnpm package:release
pnpm verify:release
```

在同一个工作副本中保留上一步的 `dist/`、`artifacts/node/` 和单页文件。[`pnpm package:release`](../tools/release.mjs) 只在 Windows x64 生成本地候选目录。内部调用 [启动检查](../tools/ci-smoke.mjs)，精简包用当前 Node.js，完整包用解压出的 `runtime/node.exe` 分别以普通和轻量参数启动。三个进程都必须返回本版的健康信息与首页。脚本不会运行安装程序、打开浏览器、创建标签或上传文件。

候选目录为 `artifacts/MarketVerse-v2.0.0-rc.9/`。脚本会保留已有的同名目录并停止，避免覆盖已验证的文件。需要重新制包时，在新的干净工作副本完成全套操作。交付范围限于下表四个文件。

| 文件 | 复核内容 |
| --- | --- |
| `MarketVerse-v2.0.0-rc.9-win-x64.zip` | 以当前构建的许可清单、文档、网页及本机服务重新生成 ZIP，核对固定摘要的 Node.js 和许可证，整个归档逐字节比对 |
| `MarketVerse-v2.0.0-rc.9-demo.html` | 从当前源码重建单页后逐字节比对。另用 [Playwright](../tests/preview.spec.ts) 断网打开，核对无额外请求、四个市场、模拟价格与分享预览 |
| `MarketVerse-v2.0.0-rc.9-START.txt` | 核对版本、启动方式、模拟与联网边界、个人备份、验证范围及未签名提醒 |
| `SHA256SUMS-v2.0.0-rc.9.txt` | 发放前三项文件的 SHA-256。每行用两个空格分隔摘要和文件名，清单不包含自身 |

`pnpm verify:release` 离线复核以上四项。保留同一份构建、依赖和运行时缓存即可，不重新启动服务。脚本拒绝额外文件、缺件、链接、内容差异以及与本次构建不符的重写清单。校验清单只用于核对下载内容，不能替代签名。请勿把整个 `artifacts/`、本机缓存或调试截图上传为附件。

如项目所有者决定制作正式安装候选，可再运行 `pnpm installer:win`。独立构建会核对本版完整 ZIP 并校验生成的安装程序。真实安装和卸载会改变系统状态，详见 [Windows 安装说明](WINDOWS.md)。CI 不执行真实安装。

### Linux 与 macOS

只选择与当前机器匹配的一条打包命令，再执行启动检查。跨平台生成归档不能替代原生启动记录。

```sh
pnpm package:unix --target linux-x64
pnpm package:unix --target macos-arm64
pnpm package:unix --target macos-x64
```

```sh
node tools/ci-smoke.mjs
```

脚本先以 `--verify` 离线比对归档和原生执行位，再使用系统解压工具与临时 `HOME` 验证安装流程。需保留构建时校验过的 `artifacts/node` 运行时缓存。平台要求和实际安装位置见 [macOS 与 Linux 说明](UNIX.md)。

### 启动与人工验收

- [行情源自检](DATA_PROVIDERS.md)独立于打包和 CI。`pnpm verify:feeds` 联网检查公开源。仅当本人已有账户授权并接受额度消耗时，才在本机运行 `pnpm verify:feeds --personal`。不要把密钥传入命令行、写进版本库或附在报告中。公开源通过无法证明个人订阅可用。合并验收只测试当前选定的港股来源，记录供应商名称。可用 `pnpm verify:feeds --status` 在本机确认选择。
- [启动检查](../tools/ci-smoke.mjs) 只使用临时目录和 `--no-open`，要求新进程返回匹配当前版本的 `/api/health` 和应用首页，拒绝复用占用 5173 的服务。它不会替代默认浏览器唤起、桌面关联、下载隔离或签名验证。
- 发布前另行记录真实系统的首次启动、轻量入口、中文路径、旧版账本备份与恢复、退出与重新启动。软件渲染验证不能替代对真实显卡、低配设备和移动设备的检查。
- 使用合成账本验证社区的发布前预览、主动同意、不同浏览器访问、撤回、撤回密钥丢失时的人工下架。检查离线导出不含真实金额或资产名称。外部 HTTPS 服务需要独立审核，见[社区服务说明](COMMUNITY_SERVER.md)。

## 交付前核对

1. 如需源码包，运行 `pnpm package:source`，核对清单并在干净目录重新安装、测试和构建。检查所有候选包中的许可、第三方声明、运行时许可和示例 CSV。所有实际凭据、个人账本、访问记录、原始行情、截图中的私人内容和安装测试目录都应排除。
2. 分别记录每项包的准确文件名、提交、操作系统、架构、文件大小、验证状态与已知限制。区分便携 ZIP、含运行时的 Windows ZIP、Windows 安装程序以及各 Unix 目标。签名和公证须有独立证据。不能要求用户关闭平台安全防护。
3. 对最终文件重新计算 SHA-256。Windows 可用 `Get-FileHash -Algorithm SHA256 -LiteralPath 文件路径`，Linux 用 `sha256sum 文件路径`，macOS 用 `shasum -a 256 文件路径`。如签名或文件内容发生变更，重新验证并重新计算。校验值只对应这次实际文件。
4. 将确认后的本地候选包、校验清单、平台验证记录和未验证项目交由项目所有者审阅。不要自动创建标签、上传附件或向外部发送任何内容。
