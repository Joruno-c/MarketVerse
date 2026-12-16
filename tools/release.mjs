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
import { windowsZip } from './pack.mjs'
import { buildDemo } from './preview.mjs'
import { sha } from './unix/archives.mjs'

const root = realpathSync(join(import.meta.dirname, '..'))
const base = 'MarketVerse-v' + version
const windows = base + '-win-x64.zip'
const demo = base + '-demo.html'
const guide = base + '-START.txt'
const sums = 'SHA256SUMS-v' + version + '.txt'

function firstRun() {
  return Buffer.from(
    `\uFEFFMarketVerse v${version} · 首次打开

先核对下载
从 https://github.com/Joruno-c/MarketVerse/releases 选择同一版本的附件。
在下载目录的 PowerShell 中输入 Get-FileHash -Algorithm SHA256 -LiteralPath .\\${windows}
核对 ${sums} 中同名文件的 64 位摘要。检查其他文件时替换文件名。
不一致请停止使用。校验值只能核对文件内容，不能代替开发者签名。

想先试一试？
用浏览器打开 ${demo}。选一栋楼、拖动模拟价格、切换天气，再点「预览分享外观」。
此单页只演示模拟城市。不会读取账本、联网或保存修改，重新打开即可还原。

想建立个人城市？
在 Windows x64 上右键 ${windows}，选择「全部解压」。
进入 MarketVerse 文件夹，双击「启动 MarketVerse.cmd」，保留窗口。画面不流畅可双击「启动轻量版.cmd」。
浏览器未自动打开时，访问 http://127.0.0.1:5173/ 。换电脑时需重新解压并在那台电脑启动。
第一次先用模拟行情查看楼高，再进入「我的帝国」。真实行情需联网，可能有延迟、缺价或需要个人授权。
如需个人行情，可双击「配置与检查行情.cmd」。默认只看本机状态，选择联网检查后才请求对应来源。
请只填写供应商的 API 密钥。不要输入邮箱密码，也不要分享配置后的文件夹。
个人城市保存在当前浏览器中。换电脑或清理浏览器数据前请导出私人备份，妥善保管。
社区默认在本机，分享外观需要主动确认。按 Ctrl+C 停止服务。详见解压后的 docs/START.md。

验证范围
制包时在 Windows x64 校验完整包和内置 Node.js，以普通和轻量参数启动本机服务，核对版本与首页。
此检查不覆盖双击关联、浏览器自动唤起、真实显卡或行情供应商。完整包无需安装，未提供开发者签名。
遇到系统安全警告时请保留防护，先核实来源。其他系统的使用者可先试离线单页。
`.replaceAll('\n', '\r\n'),
  )
}

function assertFolder(path) {
  if (!lstatSync(path).isDirectory() || realpathSync(path) !== path)
    throw Error('请使用工作区内的普通目录。')
}

function matchFile(folder, name, bytes) {
  const path = join(folder, name)
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.nlink !== 1 || realpathSync(path) !== path)
    throw Error('拒绝链接或非常规文件。' + name)
  if (stat.size !== bytes.length || !readFileSync(path).equals(bytes))
    throw Error('文件与本次构建不一致。' + name)
}

// Compare against rebuilt bytes even if someone rewrites the checksum list.
// Only these four names can be staged. Never copy the entire artifacts folder.
export function releaseSet(out, zip, html, verifyOnly) {
  assertFolder(out)
  const folder = join(out, base)
  const files = new Map([
    [windows, zip],
    [demo, Buffer.from(html)],
    [guide, firstRun()],
  ])
  const lines = [...files].map(([name, bytes]) => sha(bytes) + '  ' + name + '\n')
  files.set(sums, Buffer.from(lines.join('')))
  if (!verifyOnly) {
    for (const name of [windows, demo]) matchFile(out, name, files.get(name))
    // The creation must be exclusive. A prior candidate is never overwritten.
    mkdirSync(folder)
    for (const [name, data] of files) writeFileSync(join(folder, name), data, { flag: 'wx' })
  }
  assertFolder(folder)
  const contents = readdirSync(folder)
  if (contents.length !== files.size || contents.some((name) => !files.has(name)))
    throw Error('候选目录内只能包含本次交付的四个文件。')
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
    throw Error('请在 Windows x64 上启动并验证完整包后再生成本机候选目录。')
  const out = join(root, 'artifacts')
  assertFolder(out)
  if (!verifyOnly && lstatSync(join(out, base), { throwIfNoEntry: false }))
    throw Error('已有同名候选目录，已保留原件。可用 pnpm verify:release 复核。')

  const html = await buildDemo()
  const zip = verifyOnly ? windowsZip(root) : await smoke()
  const folder = releaseSet(out, zip, html, verifyOnly)
  log('本机候选文件与 SHA-256 清单一致', folder)
  log(readFileSync(join(folder, sums), 'utf8').trim())
}
