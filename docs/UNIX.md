# 在 macOS 和 Linux 使用 MarketVerse

MarketVerse 2.1.2 免费使用。每个压缩包都自带对应处理器的 Node.js 和金融城市。模拟行情、Dottie 操作向导和内置社区可离线使用。查询真实行情、下载本机模型、打开外部资料或使用外部社区需要网络。行情数据商可能另行收费。网页在本机默认浏览器中打开。主程序只监听 `127.0.0.1:5173`。

## 下载和解压

在 [GitHub Releases](https://github.com/Joruno-c/MarketVerse/releases) 按操作系统和处理器选择一个包，在下载目录核对来自可信渠道的 `SHA256SUMS-v2.1.2.txt`。本次桌面包未签名，摘要只能用来核对文件内容。如果不一致，请停止使用。核对后完整解压到新目录。无需另装 Node.js、包管理器或管理员权限。

| 文件名                                | 运行环境                                         | 标准启动               | 轻量启动             |
| ------------------------------------- | ------------------------------------------------ | ---------------------- | -------------------- |
| `MarketVerse-v2.1.2-macos-arm64.zip`  | macOS 13.5 及以上，Apple 芯片                    | 双击 `MarketVerse.app` | 双击 `Light.command` |
| `MarketVerse-v2.1.2-macos-x64.zip`    | macOS 13.5 及以上，Intel                         | 双击 `MarketVerse.app` | 双击 `Light.command` |
| `MarketVerse-v2.1.2-linux-x64.tar.gz` | GNU/Linux x86-64，内核至少 4.18，glibc 至少 2.28 | `MarketVerse.sh`       | `Light.sh`           |

macOS 可用 `shasum -a 256 文件名.zip` 核对，Linux 可用 `sha256sum 文件名.tar.gz` 核对。系统最低要求来自 [Node.js 24 平台说明](https://github.com/nodejs/node/blob/v24.x/BUILDING.md#platform-list)，请使用仍在维护的系统和浏览器。Linux 包需要 glibc 和 libstdc++ 6.0.25 或更高版本（`GLIBCXX_3.4.25`）。Alpine 原生 musl、Linux ARM 和 32 位设备不在本次范围内。

### macOS

使用系统归档实用工具解压。双击应用后会打开终端。也可以在解压后的 `MarketVerse` 目录执行 `./MarketVerse.command` 或 `./Light.command`。保留整个目录，以便使用安装、轻量和卸载入口。

此构建没有 Apple 开发者签名和公证。系统可能阻止启动。请先确认文件来源、哈希和设备安全要求，参见 [Apple 对下载应用的说明](https://support.apple.com/zh-cn/102445)。不要关闭系统防护。

### Linux

用 `tar -xzf 文件名.tar.gz` 解压。若文件管理器支持运行可执行脚本，可双击选择在终端中运行。也可以直接在终端输入以下命令。

```sh
cd MarketVerse
./MarketVerse.sh
```

轻量版用 `./Light.sh`。图形桌面若不支持双击脚本，请直接从终端启动。自动打开浏览器需要 `xdg-open`，缺少时将终端显示的地址复制到同一台电脑的浏览器即可。

### 退出与重开

保留启动服务的终端，结束时回到该终端按 **Ctrl+C**。关闭浏览器标签不会停止服务。重复启动会复用已运行的同版本服务。若 5173 端口被其他程序或旧版本占用，请先核对并关闭相应程序。标准脚本也接受 `--light` 和 `--no-open`，后者只打印地址，不自动打开浏览器。

## 查股票和开启 Dottie

启动后先用模拟行情试一遍。选中一只股票，点「专业 K 线」或「分时」。从「行情分析」可以打开市场热力图、行业资金流向、多股对比和自选监控。切换到真实行情后请核对数据来源和报价时间。分时样本不足时无法连线，行业资金需要有权使用的主动买卖额 CSV。

点图表右上角的机器人即可打开 Dottie。问路可直接用「操作向导」。需要解读图表时，进入 **AI 解读**，核对来源和空间后点 **一键安装**。保持 MarketVerse 运行即可关闭面板。可取消并尝试续传。完成后可离线提问，按需勾选「结合组合」才会加入当前城市的汇总数据。

安装器会自动选择模型。请在用户主目录所在磁盘预留空间。

- **Mac 全新安装** 使用 [Qwen3 0.6B Q8_0](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF)，首次约下载 660 MB，建议至少预留 2 GB。支持沿用兼容的原模型，也可[安装轻量模型](DOTTIE.md#mac-如何切换到轻量模型)后重启。
- **所有受支持的 Linux 电脑** 使用 [Qwen3 8B Q4_K_M](https://huggingface.co/Qwen/Qwen3-8B-GGUF)，首次约下载 5.1 GB，建议至少预留 6 GB。

也可以在解压或安装后的 `MarketVerse` 目录使用下列工具，按提示输入 `y` 开始安装。macOS 可双击 `Dottie.command`。完成后在应用的「AI 解读」里点「重新检查」。

| 系统 | 备用安装入口 | 检查引擎文件和模型摘要 |
| --- | --- | --- |
| macOS，Apple 芯片或 Intel | `./Dottie.command` | `./Dottie.command --check` |
| Linux x64 | `./Dottie.sh` | `./Dottie.sh --check` |

检查命令不下载文件，也不执行推理。请在模拟行情中实际提问以确认本机可运行模型。模型需要额外的内存和系统库，Linux 使用 Ubuntu x64 引擎，要求可能高于桌面包本身。主程序升级或卸载会保留当前用户的 `~/.marketverse/dottie/`。下载来源、检查与移除说明见 Linux 包内的 `docs/DOTTIE.md` 或 Mac 包内的 `MarketVerse.app/Contents/Resources/docs/DOTTIE.md`。

## 配置与检查行情

模拟城市无需配置。需要使用个人行情授权时，请进入**实际启动程序的那份目录**。解压版和安装版各自使用随包提供的 Node.js 和本地配置。

| 系统  | 打开配置菜单      | 只读查看本机状态           | 配置文件相对位置                          |
| ----- | ----------------- | -------------------------- | ----------------------------------------- |
| macOS | `./Feeds.command` | `./Feeds.command --status` | `MarketVerse.app/Contents/Resources/.env` |
| Linux | `./Feeds.sh`      | `./Feeds.sh --status`      | `.env`                                    |

macOS 也可以双击 `Feeds.command`。Linux 若没有自动弹出终端，请在终端运行脚本。打开菜单只读取本机状态。选择 Finnhub、EODHD 或 Tushare 后，按提示输入对应数据商的 API 密钥，输入时不会回显。请勿输入邮箱或账户密码，也不要把密钥放在命令行。确认保存后，请停止并重启主程序。

**`--status` 可供自动化环境使用。** 它只报告本机配置和当前来源，不联网、不启动城市、不创建或修改 `.env`。显示“本机已配置”仍需实测权限。在菜单里选择检查项目并确认联网后，工具才会请求相应服务，可能消耗个人额度。单项成功只说明本次检查的项目通过。详细覆盖范围见程序根目录的 `docs/DATA_PROVIDERS.md`。

**`.env` 是本机明文文件。** 已设置的同名环境变量优先，工具不会覆盖由环境变量控制的设置。安装时不会把解压目录里的个人配置复制过去，卸载时也会保留安装后新增的 `.env`。更新前请单独备份配置，检查旧目录中的保留文件。分享程序请使用原始发行压缩包，勿重新压缩已配置的目录或 macOS 应用包。

## 可选安装与卸载

| 系统  | 在解压目录中安装    | 当前用户安装位置             | 卸载入口              |
| ----- | ------------------- | ---------------------------- | --------------------- |
| macOS | `./Install.command` | `~/Applications/MarketVerse` | `./Uninstall.command` |
| Linux | `./Install.sh`      | `~/.local/share/MarketVerse` | `./Uninstall.sh`      |

Linux 还会在 `~/.local/share/applications` 创建两个应用菜单入口。自定义桌面数据目录的系统可能需要直接使用已安装的脚本。安装只复制发行清单中的文件，遇到重名目录、菜单文件或路径中的链接会拒绝覆盖。旧版本需先退出并使用该版本的卸载入口。请勿使用 sudo。

升级前先从「我的帝国」导出私人备份，另存本机配置。安装和卸载脚本按版本、处理器和原始文件清单核对安装记录。请从旧版安装目录卸载，不要用新包的卸载脚本清理旧版。确认旧目录中保留的个人文件已妥善备份后，将残留目录移到别处，再从新包安装。使用解压版时另选新目录，勿覆盖原目录。

卸载前先停止服务，进入已安装目录运行卸载脚本，输入 `y` 确认。自动化环境可传 `--yes`。程序只删除内容与安装清单一致的文件，保留其他文件和经过修改的文件。若有残留目录，请自行检查和备份后再安装。直接解压运行无需卸载，备份个人文件之后即可移走解压目录。

账本和自选保存在当前浏览器的本机站点存储。更换浏览器、设备或清理站点数据前，请在应用内导出备份。卸载不会主动清理浏览器数据。可选供应商凭据和自备文件请妥善保管，不要把个人配置放进要分享的目录。

## 本机社区和个人设置

默认社区仅在本机运行。已发布的城市保存在 `~/.marketverse/community-local`，卸载不会删除社区数据，也不会从任何社区撤回城市。需要撤回时请在清理浏览器数据前使用原浏览器和对应社区。

个人文件路径、自选社区等其他设置可在启动程序的终端通过环境变量指定。随包提供的空白模板是 `.env.example`，不要用它保存凭据。Linux 的程序根目录与 `MarketVerse.sh` 同级，macOS 的程序根目录是 `MarketVerse.app/Contents/Resources`。可在对应程序根目录找到 `docs/COMMUNITY.md`、`docs/COMMUNITY_SERVER.md` 和行情配置说明。

若需另行测试独立社区服务，在程序根目录运行 `./runtime/node dist/Community.mjs serve`。该服务只在本机 `127.0.0.1:8790` 监听，使用单独的数据目录，按 **Ctrl+C** 停止。日常浏览城市无需启动这一进程。

## 从源码构建和核验

在配置好项目依赖和 Node.js 24 的源码目录运行 `pnpm build`，再执行 `pnpm package:unix` 或 `node tools/unix/build.mjs`。首次构建按需下载 [官方 Node.js v24.24.0 发行文件](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt)，核对归档、可执行程序和许可证的 SHA-256。只提取运行时和许可，缓存位于 `artifacts/node`，新包输出到 `artifacts`。

```sh
node tools/unix/build.mjs --target linux-x64
node tools/unix/build.mjs --verify --target linux-x64
node --test tools/unix/build.test.mjs
```

可选目标为 `linux-x64`、`macos-arm64` 和 `macos-x64`。省略 `--target` 会处理全部三个目标。`--verify` 使用本机同一份源码、构建结果和运行时缓存离线重建归档，核对文件、目录和执行权限，并逐字节比较整个包。结构检查不会执行其他平台的二进制程序。在匹配架构的系统上运行 `node tools/ci-smoke.mjs` 可在临时用户目录中测试安装、拒绝重复安装、轻量启动和卸载。仍需另行确认目标机器上的下载隔离、双击启动和图形表现。
