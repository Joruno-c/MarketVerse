import { Buffer } from 'node:buffer'
import { log } from 'node:console'
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { smoke } from './ci-smoke.mjs'
import { version } from './launcher.mjs'
import { currentBundle, windowsZip } from './pack.mjs'
import { buildDemo } from './preview.mjs'
import { sha } from './unix/archives.mjs'
import { unixArchive, unixName } from './unix/build.mjs'
import { targets } from './unix/runtime.mjs'
import { buildWindows, installerRecord } from './windows/build.mjs'

const root = realpathSync(join(import.meta.dirname, '..'))
const base = 'MarketVerse-v' + version
const setup = base + '-setup-win-x64.exe'
const buildRecord = setup + '.build.json'
const windows = base + '-win-x64.zip'
const demo = base + '-demo.html'
const guide = base + '-START.txt'
const sums = 'SHA256SUMS-v' + version + '.txt'
const unixNames = targets.map((target) => unixName(target, version))

function firstRun() {
  return Buffer.from(
    `\uFEFFMarketVerse v${version} · 三维股票行情

免费使用，选一种方式即可
查股票行情，请按操作系统选择下方的桌面包。已内置 Node.js，无需另装开发工具。
离线体验可用浏览器打开 ${demo}。选择市场和股票，拖动滑块看模拟价格与楼高一起变化。
离线单页不联网、不读账本，重新打开即重置。

先核对下载
在可信来源 https://github.com/Joruno-c/MarketVerse/releases 核对版本和 ${sums}。
Windows PowerShell 输入 Get-FileHash -Algorithm SHA256 -LiteralPath .\\${setup}
macOS 终端输入 shasum -a 256 文件名，Linux 输入 sha256sum 文件名。请替换为实际下载的文件名。
将输出与清单中同名文件的 64 位摘要逐位比较。不一致请停止。摘要只能核对内容，不能代替签名。
此版未签名，Mac 应用未经 Apple 公证。若系统阻止打开，请保留安全防护，核实来源或先用离线单页。

Windows 10 / 11 x64
安装版  ${setup}
双击安装，按提示为当前用户安装，点击「打开城市」或「轻量模式」。用「停止并退出」结束服务。
卸载时到 Windows「设置 → 应用」选择对应版本。无需管理员权限。安装版需要 .NET Framework 4.8。
便携版  ${windows}
右键选择「全部解压」，进入 MarketVerse，双击「启动 MarketVerse.cmd」或「启动轻量版.cmd」。

macOS 13.5 及以上
Apple 芯片  ${unixName('macos-arm64', version)}
Intel 芯片  ${unixName('macos-x64', version)}
完整解压，打开 MarketVerse.app 或 Light.command。可选安装用 Install.command，卸载用 Uninstall.command。

Linux x64（glibc 2.28 及以上）
${unixName('linux-x64', version)}
用 tar -xzf 文件名 解压。在 MarketVerse 目录执行 ./MarketVerse.sh 或 ./Light.sh。
需要应用菜单时运行 ./Install.sh，卸载用 ./Uninstall.sh。请用当前用户操作。

第一次查股票
桌面包用默认浏览器打开本机 http://127.0.0.1:5173/ 。保留启动窗口，使用终端时按 Ctrl+C 结束服务。
这个地址只在运行程序的电脑上有效。换电脑时，请在那台电脑上下载并启动对应版本。
默认显示模拟行情。选美股、港股或 A 股，点「真实行情」打开「全部股票」。等待同步，再按代码或公司名搜索。
先看有报价、日线参考和缺价的数量，再核对每行的来源和时间。日线参考只对应标注的交易日。
点有报价的股票代码查看建筑。选中一栋楼时，周围楼体以 50% 透明度显示。按 Esc 恢复原貌。
城市一次最多绘制 48 栋，优先展示所选股票和自选。查看整个股票目录时请打开「全部股票」。
如未查到价格，切到「缺价」看原因，或点「查报价」单独核验。目录可能仍在同步，数据源也可能延迟或暂缺。
可在「全市场版图」按行业浏览更多证券。「市值 500」使用固定日期的榜单，切换行情不会更新排名。
部分数据商要求个人授权。查报价、切换市场或读取历史可能消耗额度。
个人行情设置入口为「配置与检查行情.cmd」、Feeds.command 或 Feeds.sh。请勿分享配置后的程序目录。

读懂眼前的行情
选中证券，在「专业 K 线」里定位一根蜡烛，再打开 Dottie。操作向导无需模型。
安装路径为 Dottie → AI 解读 → 一键安装。请先核对下载来源和磁盘空间，点击后即开始下载。
Mac 和 Linux x64 新装使用 Qwen3 0.6B，下载约 660 MB，建议预留至少 2 GB。Windows x64 使用 Qwen3 8B，下载约 5.1 GB，建议预留至少 6 GB。模型单独下载，保存在用户目录。
已有兼容模型可继续使用。想换轻量模型时，退出 MarketVerse，在程序目录运行 ./Dottie.command --fast（Mac）或 ./Dottie.sh --fast（Linux）。确认安装后重启，旧文件保留。
备用入口在解压或安装目录中，Windows 双击「安装 Dottie.cmd」，Mac 双击 Dottie.command，Linux 运行 ./Dottie.sh。
Windows 安装版目录为 %LOCALAPPDATA%\\Programs\\MarketVerse\\${version}。
提问前先看「将核对」列出的重点，回答后展开「查看依据」核对每一项。默认不读取组合，勾选「结合组合」才加入本机组合摘要。
模型可能解释错误，结论不能作为交易依据。安装、核验和移除方法见包内 docs/DOTTIE.md。Mac 的 docs 目录位于 MarketVerse.app/Contents/Resources/。

个人账本与更新
账本保存在原浏览器的本机站点中。换电脑、切换浏览器、清理数据或升级前，请先在「我的帝国」导出私人备份，并另存本机设置。
先退出旧版。请勿覆盖旧目录。Mac 和 Linux 的安装版先用旧版卸载脚本，再检查保留的个人文件。
安装和卸载详见包内 docs/WINDOWS.md 或 README.md。卸载程序不会清理浏览器账本。

可选的城市分享
社区默认仅在本机。从「我的帝国」选择「分享城市外观」，选「公网展馆」并确认后可把作品链接发给朋友。
请单独保存撤回码。公网展馆 https://marketverse-cities.perfectcube2.chatgpt.site/

验证范围
安装器自检会核对内嵌文件。各平台的桌面包验收分别检查标准和轻量启动、选楼恢复、500 栋模拟楼旋转性能。
查看本次实测范围与结果，请打开版本发布说明。自动化环境无法覆盖每台电脑的系统防护、显卡和行情授权。
`.replaceAll('\n', '\r\n'),
  )
}

function assertFolder(path) {
  if (!lstatSync(path).isDirectory() || realpathSync(path) !== path)
    throw Error('请使用工作区内的普通目录。')
}

function readArtifact(folder, name, limit = 192 << 20) {
  const path = join(folder, name)
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.nlink !== 1 || realpathSync(path) !== path)
    throw Error('拒绝链接或非常规文件。' + name)
  if (!stat.size || stat.size > limit) throw Error('文件与本次构建不一致。' + name)
  return readFileSync(path)
}

function matchFile(folder, name, bytes) {
  if (!readArtifact(folder, name, bytes.length).equals(bytes))
    throw Error('文件与本次构建不一致。' + name)
}

// Only the compiled original is trusted as a build input. The copy inside
// the release folder is always treated as data, never executed for verification.
export function releaseSet(out, { zip, html, unix, installer }, verifyOnly) {
  assertFolder(out)
  const folder = join(out, base)
  const exe = verifyOnly ? readArtifact(out, setup) : installer.setup
  const record = installerRecord(version, zip, exe)
  if (verifyOnly) matchFile(out, buildRecord, record)
  else if (!record.equals(installer.record)) throw Error('安装程序与编译记录不符。')
  const files = new Map([
    [setup, exe],
    [windows, zip],
    ...unixNames.map((name) => [name, unix.get(name)]),
    [demo, Buffer.from(html)],
  ])
  if (unix.size !== unixNames.length || unixNames.some((name) => !unix.get(name)?.length))
    throw Error('需要完整的 macOS 和 Linux 归档。')
  if (!verifyOnly) {
    for (const [name, bytes] of files) matchFile(out, name, bytes)
    // The creation must be exclusive. Never overwrite an existing release.
    mkdirSync(folder)
    writeFileSync(join(out, buildRecord), record, { flag: 'wx' })
  }
  files.set(guide, firstRun())
  const lines = [...files].map(([name, bytes]) => sha(bytes) + '  ' + name + '\n')
  files.set(sums, Buffer.from(lines.join('')))
  if (!verifyOnly) {
    for (const [name, data] of files) writeFileSync(join(folder, name), data, { flag: 'wx' })
  }
  assertFolder(folder)
  const contents = readdirSync(folder)
  if (contents.length !== files.size || contents.some((name) => !files.has(name)))
    throw Error('交付目录内只能包含本次交付的八个文件。')
  for (const [name, bytes] of files) matchFile(folder, name, bytes)
  return folder
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const verifyOnly = args.length === 1 && args[0] === '--verify'
  if (args.length && !verifyOnly) throw Error('仅支持可选参数 --verify。')
  if (
    !/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version) ||
    version !== JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
  )
    throw Error('请核对启动器与应用的版本。')
  if (!verifyOnly && (process.platform !== 'win32' || process.arch !== 'x64'))
    throw Error('请在 Windows x64 上启动并验证完整包后再生成交付目录。')
  const out = join(root, 'artifacts')
  assertFolder(out)
  if (
    !verifyOnly &&
    [base, buildRecord].some((name) => lstatSync(join(out, name), { throwIfNoEntry: false }))
  )
    throw Error('已有同名交付目录或编译记录，已保留原件。可用 pnpm verify:release 复核。')

  const html = await buildDemo()
  const bundle = currentBundle(root)
  const unix = new Map()
  for (const target of targets) {
    const name = unixName(target, version)
    const bytes = await unixArchive(bundle, version, target)
    if (!verifyOnly) matchFile(out, name, bytes)
    unix.set(name, bytes)
  }
  const zip = verifyOnly ? windowsZip(root) : await smoke()
  const installer = verifyOnly ? undefined : buildWindows({ version, verifiedZip: zip })
  const folder = releaseSet(out, { zip, html, unix, installer }, verifyOnly)
  log('交付文件与 SHA-256 清单一致', folder)
  log(readFileSync(join(folder, sums), 'utf8').trim())
}
