# MarketVerse 发布预检

这份清单用于在本机制备和核对 `2.3.0` 的八个交付文件。普通用户请先看[下载与启动](START.md)。MarketVerse 免费使用，本次构建没有开发者签名或 Apple 公证。第三方行情可能需要付费授权。发布前应逐项记录实际结果、提交号、运行器版本与验证日期。没有运行记录的项目应标为待验证。是否上传、签名、开放社区或宣布发布，由项目所有者单独决定。

打包时，会按源码包里的实际清单检查 Markdown 正文的本地链接、图片和引用定义。相对路径按文档所在目录处理，文件名大小写必须一致。未收录的文档需单独审阅并列入清单，不会根据链接自动打包文件。这个检查不访问外部链接，也不验证页内的小标题锚点。

当前平台的本机试验和未验证项见[验证记录](VERIFICATION.md)。在仓库根目录运行 `pnpm package:source`，得到只含源码和文档的归档。解压后以包含 `package.json` 的 `MarketVerse` 目录为仓库根目录。安装文件、校验清单和整份 ZIP 应与源码分开管理。清单检查会核对 package.json 中的脚本入口和工具的本地导入，包括 Dottie 原生测试入口、模拟器选择程序和手机性能检查。不会因出现一个新引用就自动加入未审核文件。项目默认不连接公网社区。

## 固定输入

1. 使用同一提交的干净工作副本，记录 `git rev-parse HEAD` 和 `git status --short` 的结果。不要把本机 `.env`、账户资料、行情文件、缓存、浏览器配置或历史发行目录带入构建环境。
2. 对齐 `package.json`、`tools/launcher.mjs` 与网关 `/api/health` 的版本。保留预发布后缀，不能把候选包改名当作正式版。
3. 使用 Node.js `24.24.0`、`package.json` 指定的 `pnpm@11.25.0` 和仓库内的 `pnpm-lock.yaml`。核对 `node --version`、`pnpm --version`。浏览器自动化版本也以锁文件为准。
4. `tools/pack.mjs` 和 `tools/unix/runtime.mjs` 对内置运行时的官方归档与可执行文件做 SHA-256 校验。更新时核对 [Node.js 发行清单](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt)、许可及 `tools/windows/build.mjs` 中的相应固定值。首次获取依赖、浏览器和运行时需要联网，无需行情密钥或社区地址。下载内置 Node.js 遇到暂时断流、超时或 408、429、500、502、503、504 时，只从原地址重新下载，最多共三次，Windows 共用 120 秒，macOS 和 Linux 共用 180 秒。等待时间从 0.6 秒增至 1.2 秒，服务端要求更长时按其要求等待，超过 15 秒或无法解析就结束本次构建。证书、跳转、体积或摘要异常直接失败，校验成功后才写入缓存。
5. 使用新检出的源码制包。[换行规则](../.gitattributes)为 Windows 命令脚本保留 CRLF，其他文本使用 LF。旧目录中的文件可能沿用原有换行。若两次构建的 ZIP 校验值不同，可用 `git ls-files --eol` 检查打包的文档、示例、网页入口和启动器。无需改变电脑的全局 Git 设置。
6. 桌面包只收录[清单](../tools/pack.mjs)中的文件和从网页入口递归引用的构建资源。检查普通文件、路径、本机凭据、截图格式、两份原始 CSV 和空白 `.env.example`。更改模板时，须先复核用途和内容，再按 LF 换行更新对应 SHA-256。不要在示例或注释中填写自己的设置。

## 持续集成范围

[工作流](../.github/workflows/ci.yml) 在拉取请求、`main` 或 `master` 的推送以及手动选择时执行验证。同一事件和引用的新运行会取消旧运行。所有任务仅申请 `contents: read`，检出后不保留 Git 凭据，不配置仓库秘密、自动发布、部署或制品上传。

| [托管运行器](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) | 原生包与安装检查                                                                   | 浏览器检查                                     |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------- |
| `ubuntu-24.04`，x64                                                                      | 验证并解压 Linux 包，启动便携服务，临时安装、轻量启动、卸载                        | 完整 Playwright 测试集                         |
| `windows-2025`，x64                                                                      | Windows 隔离安装与卸载、精简包与完整包启动、EXE 自检、三个 Unix 归档和八项交付复核 | 离线单页、股票目录、轻量启动、多标签页、本机社区 |
| `macos-15`，Apple 芯片                                                                   | 验证并解压 ARM64 包，以应用入口启动，临时安装、轻量启动、卸载                      | 同 Windows                                     |
| `macos-15-intel`，Intel                                                                  | 仅手动选择 `macos_intel` 后执行，验证 x64 原生包                                   | 同 Windows                                     |

各桌面包验证时会用 `--status` 检查行情工具能离线启动且不会写入 `.env`。三项常规任务都执行类型检查、静态检查、单元与集成测试、生产构建和本机启动检查。浏览器使用临时上下文，源码端到端用例运行在 `127.0.0.1:5176`，桌面包使用自己的 `127.0.0.1:5173`。浏览器用例使用模拟行情、测试响应和本机社区，避免接入真实市场和外部社区。不要将失败追踪、截图或含撤回密钥的响应作为公开制品。

所有原生任务均执行[桌面性能验证](../tools/ci-performance.mjs)。Windows 使用已核对的完整便携 ZIP，Mac 和 Linux 使用临时安装后的程序。每台机器都分别用软件 WebGL 和纯 CPU 轻量模式加载模拟行情。确认选楼时周围楼体透明度从 0% 变为 50%，按 Esc 后恢复原样，并核对实际重绘。再以 1280 × 720 视口旋转 500 栋模拟建筑，只统计绘制后机位发生变化的帧。预热 2 秒，采样至少 6 秒且至少 20 帧。

发布前核对每个目标的两条 `DESKTOP_PERFORMANCE_PASS` 和对应的 `DESKTOP_TIMING`，并查看工作流摘要。核对版本、架构、归档 SHA-256、本机服务就绪时间、首页就绪时间、选楼耗时、帧率与帧间隔 P95。若摘要与待发归档不符，应先核实输入差异。软件渲染的结果只反映该运行器的表现。Windows 可另测[本机显卡](WINDOWS.md#在完整便携包上测量性能)。

常规检查中，Dottie 的 `--check` 只核对文件，不下载模型。在手动流程中勾选 `macos_intel` 会同时启用两种 Mac 与 Linux 的[真实推理验证](../tools/ci-dottie.mjs)。每台机器通过临时安装包的同源接口下载约 660 MB，不使用个人账户或真实投资组合。核对全新状态、完整下载和校验、引擎版本、模拟日 K 均线、周 K 比较基准、分时的两种方向及单独授权的示例组合，再用包内工具复查文件并卸载。正式发布前核对同一提交下三个原生任务的 `DOTTIE_NATIVE_PASS`、`DOTTIE_FOLLOWUP_PASS`、`DOTTIE_INTRADAY_PASS`、`DOTTIE_PORTFOLIO_PASS` 和 `DOTTIE_RANKING_PASS` 记录、引用和整个作业结果。开放排序题要选中第三项均价。再核对 `DOTTIE_STEP_MEAN_PASS` 和 `DOTTIE_CONCENTRATION_SECTOR_PASS` 的复合问题，七次均须调用模型。每题核对 `DOTTIE_TIMING`，Linux 后续问题的校验与加载用时应为零。另验现金直接核对和仅排除时的澄清，两者不计入模型推理。首次请求与 v2.1.0 至 v2.1.2 使用同一题，第二次请求换成周 K 并带上上一问。时长从发出请求计至完整响应，不含安装下载。Windows 另在本机验证安装、WebGL 和真实问答。

macOS 无头 Chromium 的软件渲染有时使离线单页整例超过 90 秒。Mac 的 `tests/preview.spec.ts` 总时限为 180 秒。Intel Mac 的调价、复位和旋转可等待最多 45 秒确认画面更新。操作后仍须核对显示的百分比、实际楼高增幅及复位高度，保留断网和错误检查。其他用例沿用原时限。Linux 浏览器用例由 Playwright 按文件分为四组，在独立的标准运行器上完成。

工作流按 [GitHub 安全建议](https://docs.github.com/en/actions/reference/security/secure-use) 固定完整提交。更新时逐项核对维护仓库的发布记录和对应提交。当前选用 [actions/checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1)、[actions/setup-node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0) 和 [pnpm/action-setup v6.1.1](https://github.com/pnpm/action-setup/releases/tag/v6.1.1)。运行器镜像、系统浏览器、系统编译器和签名时间仍会变化。固定依赖不能保证两次构建逐字节相同。

## Mac 和 Linux 的首次回答与对照

手动选择 Intel Mac 的完整原生验收同时覆盖 Apple 芯片和 Linux。在三台机器上分别用实际安装包完成首次回答，核对七道题和澄清分支。随后在同机以 ABBA、BAAB 顺序交错启动两个版本的推理策略，各四次，每次重做权重摘要，验证模型选择与引用。记录 `DOTTIE_NATIVE_PASS` 的首次 API 用时，再分别检查 `DOTTIE_MAC_MEDIAN` 和 `DOTTIE_LINUX_MEDIAN`。对照时操作系统可能已经缓存文件，不将中位数当作首次等待时间。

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

### 在 Windows x64 制备全部交付文件

需要系统 .NET Framework 的 64 位 C# 编译器和 WinForms。安装专项只运行仓库提供的隔离脚本，用临时文件模拟快捷方式和注册表，验证安装、完整性、篡改拒绝、重复安装、个人文件保留与卸载。该专项不能证明真实开始菜单、注册表或桌面快捷方式已经实机验证。

```powershell
pnpm package:win
pnpm package:unix
node tools/windows/test.mjs
pnpm package:release
pnpm verify:release
node tools/ci-performance.mjs
```

保留上一步的 `dist/`、`artifacts/node/` 和单页文件。`pnpm package:unix` 不加目标参数，生成以下三个 Unix 包。[`pnpm package:release`](../tools/release.mjs) 先比对归档，再调用[启动检查](../tools/ci-smoke.mjs)。精简包用当前 Node.js，完整包用解压出的 `runtime/node.exe` 分别以普通和轻量参数启动。三个进程都必须返回本版的健康信息与首页。接着从核验过的完整 ZIP 编译正式 Windows 安装程序，仅执行本次新生成的 EXE 的 `--verify --quiet`。这一步不会安装程序、打开浏览器、创建标签或上传文件。

交付目录为 `artifacts/MarketVerse-v2.3.0/`。脚本遇到已有的同名目录或编译记录会保留原件并停止。需要重新制包时，在新的干净工作副本完成全套操作。交付范围限于下表八个文件。

| 文件                                   | 复核内容                                                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `MarketVerse-v2.3.0-setup-win-x64.exe` | 对照本次编译原件、源码和编译记录，核对内嵌完整 ZIP                                                                             |
| `MarketVerse-v2.3.0-win-x64.zip`       | 从清单、文档、网页及本机服务重新生成，核对 Node.js 和许可证，整个归档逐字节比对                                                |
| `MarketVerse-v2.3.0-linux-x64.tar.gz`  | 重建 Linux 归档，核对精确内容、运行时、脚本、菜单图标和执行权限                                                                |
| `MarketVerse-v2.3.0-macos-arm64.zip`   | 重建 Apple 芯片归档，核对应用目录、运行时、安装卸载脚本、图标和执行权限                                                        |
| `MarketVerse-v2.3.0-macos-x64.zip`     | 使用独立的 Intel 运行时重建归档并执行同样的核对                                                                                |
| `MarketVerse-v2.3.0-demo.html`         | 从当前源码重建后逐字节比对。另用 [Playwright](../tests/preview.spec.ts) 断网打开，核对无额外请求、四个市场、模拟价格与分享预览 |
| `MarketVerse-v2.3.0-START.txt`         | 核对版本、选包、安装与卸载、模拟与联网边界、私人备份、验证范围及未签名提醒                                                     |
| `SHA256SUMS-v2.3.0.txt`                | 前七项文件的 SHA-256。每行用两个空格分隔摘要和文件名，清单不包含自身                                                           |

### 离线复核与原始编译记录

`pnpm verify:release` 复核以上八项，不运行待验 EXE、启动服务或下载文件。保留同一份源码、依赖、构建和四个运行时缓存，还须保留以下两个**交付目录外**的可信文件。

- `artifacts/MarketVerse-v2.3.0-setup-win-x64.exe` 是经过自检的编译原件。
- `artifacts/MarketVerse-v2.3.0-setup-win-x64.exe.build.json` 记录版本、安装器相关源码、内嵌 ZIP 和原件的 SHA-256。编译器每次写入的时间与模块标识可能不同，因此保留原件比对，无须修改编译产物。

脚本拒绝额外文件、缺件、链接、内容差异以及与本次构建不符的重写清单。原件、编译记录和同一工作副本需由制包者妥善保管。这套核验只能发现与可信本地输入之间的差异，不能替代签名。请勿把编译记录、整个 `artifacts/`、缓存或调试截图当作附件。

单独制作安装器时可以在生成交付目录前执行 `pnpm installer:win`。真实安装和卸载会改变系统状态，详见 [Windows 安装说明](WINDOWS.md)。Windows CI 仅用隔离版本模拟系统集成。

### Linux 与 macOS

只选择与当前机器匹配的一条打包命令，再执行启动检查。跨平台生成归档不能替代原生启动记录。

```sh
pnpm package:unix --target linux-x64
pnpm package:unix --target macos-arm64
pnpm package:unix --target macos-x64
```

```sh
node tools/ci-smoke.mjs
node tools/ci-performance.mjs
```

脚本先以 `--verify` 离线比对归档和原生执行位，再使用系统解压工具与临时 `HOME` 验证安装、拒绝重复安装、轻量启动与卸载。macOS 还会核对 `Info.plist`，Linux 检查应用菜单的生成与删除。需保留构建时校验过的 `artifacts/node` 运行时缓存。平台要求和实际安装位置见 [macOS 与 Linux 说明](UNIX.md)。

### 启动与人工验收

- [行情源自检](DATA_PROVIDERS.md)独立于打包和 CI。`pnpm verify:feeds` 联网检查公开源。仅当本人已有账户授权并接受额度消耗时，才在本机运行 `pnpm verify:feeds --personal`。不要把密钥传入命令行、写进版本库或附在报告中。公开源通过无法证明个人订阅可用。合并验收只测试当前选定的港股来源，记录供应商名称。可用 `pnpm verify:feeds --status` 在本机确认选择。
- [启动检查](../tools/ci-smoke.mjs) 只使用临时目录和 `--no-open`，要求新进程返回匹配当前版本的 `/api/health` 和应用首页，拒绝复用占用 5173 的服务。它不会替代默认浏览器唤起、桌面关联、下载隔离或签名验证。
- 发布前另行记录真实系统的首次启动、轻量入口、中文路径、旧版账本备份与恢复、退出与重新启动。软件渲染验证不能替代对真实显卡、低配设备和移动设备的检查。
- 使用合成账本验证社区的发布前预览、主动同意、不同浏览器访问、撤回、撤回密钥丢失时的人工下架。检查离线导出不含真实金额或资产名称。外部 HTTPS 服务需要独立审核，见[社区服务说明](COMMUNITY_SERVER.md)。

## 交付前核对

1. 如需源码包，运行 `pnpm package:source`，核对清单并在干净目录重新安装、测试和构建。检查各桌面包中的许可、第三方声明、运行时许可和示例 CSV。所有实际凭据、个人账本、访问记录、原始行情、截图中的私人内容和安装测试目录都应排除。
2. 分别记录每项包的准确文件名、提交、操作系统、架构、文件大小、验证状态与已知限制。区分便携 ZIP、含运行时的 Windows ZIP、Windows 安装程序以及各 Unix 目标。签名和公证须有独立证据。不能要求用户关闭平台安全防护。
3. 对最终文件重新计算 SHA-256。Windows 可用 `Get-FileHash -Algorithm SHA256 -LiteralPath 文件路径`，Linux 用 `sha256sum 文件路径`，macOS 用 `shasum -a 256 文件路径`。如签名或文件内容发生变更，重新验证并重新计算。校验值只对应这次实际文件。
4. 将确认后的本地交付包、校验清单、平台验证记录和未验证项目交由项目所有者审阅。不要自动创建标签、上传附件或向外部发送任何内容。
