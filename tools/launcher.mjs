import { spawn } from 'node:child_process'
import { error, log } from 'node:console'
import { existsSync } from 'node:fs'
import { get } from 'node:http'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { clearTimeout, setTimeout } from 'node:timers'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath, URL } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const port = 5173
export const version = '2.2.0'
export function launchAddress(args) {
  const root = `http://127.0.0.1:${port}/`
  return args.includes('--light') ? root + '?renderer=cpu' : root
}

// No redirects, no system proxy, a short deadline, and only a small JSON response.
function probe(localPort, timeoutMs = 2000) {
  return new Promise((finish) => {
    const req = get(
      { host: '127.0.0.1', port: localPort, path: '/api/health', agent: false },
      (res) => {
        if (res.statusCode !== 200) {
          finish('other')
          res.destroy()
          return
        }
        let body = ''
        res.setEncoding('utf8')
        res.on('error', () => finish('other'))
        res.on('data', (chunk) => {
          body += chunk
          if (body.length > 4096) {
            finish('other')
            res.destroy()
          }
        })
        res.on('end', () => {
          try {
            const info = JSON.parse(body)
            finish(info.app === 'MarketVerse' && info.version === version ? 'ready' : 'other')
          } catch {
            finish('other')
          }
        })
      },
    )
    req.on('error', (err) => finish(err.code === 'ECONNREFUSED' ? 'free' : 'other'))
    const deadline = setTimeout(() => {
      finish('timeout')
      req.destroy()
    }, timeoutMs)
    req.on('close', () => clearTimeout(deadline))
  })
}

export async function ensureServer(localPort, start) {
  const before = await probe(localPort)
  if (before === 'ready') return 'reused'
  if (before !== 'free') throw new Error('occupied')
  await start()
  // Only a timeout after our own start is eligible for another probe.
  // Never launch a second server or accept a mismatched health response.
  let timeouts = 0
  for (let attempt = 0; attempt < 25; attempt++) {
    const state = await probe(localPort, timeouts ? 4000 : 2000)
    if (state === 'ready') return 'started'
    if (state === 'other') break
    if (state === 'timeout' && ++timeouts >= 3) break
    await wait(120)
  }
  throw new Error('unavailable')
}

function openBrowser(address) {
  // Keep provider credentials in the local server. Pass only desktop session
  // variables to the OS handler, never a URL from a response or the command line.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      /^(Path|SystemRoot|WINDIR|COMSPEC|TEMP|TMP|HOMEPATH|HOMEDRIVE|USERPROFILE|APPDATA|LOCALAPPDATA|ProgramFiles|HOME|USER|LANG|DISPLAY|WAYLAND_DISPLAY|XAUTHORITY|DBUS_SESSION_BUS_ADDRESS|XDG_RUNTIME_DIR|XDG_CURRENT_DESKTOP)$/i.test(
        key,
      ),
    ),
  )
  const [program, args] =
    process.platform === 'win32'
      ? [
          join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'rundll32.exe'),
          ['url.dll,FileProtocolHandler', address],
        ]
      : [process.platform === 'darwin' ? '/usr/bin/open' : 'xdg-open', [address]]
  const child = spawn(program, args, { env, windowsHide: true, stdio: 'ignore' })
  const fallback = () => error('请将上面的网址复制到浏览器中打开。')
  child.once('error', fallback)
  child.once('exit', (code) => {
    if (code) fallback()
  })
  child.unref()
}

async function main() {
  process.chdir(root)
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('node')
  const result = await ensureServer(port, async () => {
    if (!existsSync('dist/MarketVerse.mjs') || !existsSync('dist/web/index.html')) {
      throw new Error('missing')
    }
    await import('../dist/MarketVerse.mjs')
  })
  log(
    result === 'started'
      ? 'MarketVerse 已启动。保留此窗口，按 Ctrl+C 可停止服务。'
      : 'MarketVerse 已在运行。',
  )
  log('默认显示模拟行情。选美股、港股或 A 股，点「真实行情」打开「全部股票」，查看报价来源和时间。')
  const address = launchAddress(process.argv.slice(2))
  log(address)
  if (!process.argv.includes('--no-open')) openBrowser(address)
}

if (
  import.meta.main ??
  (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
) {
  main().catch((err) => {
    if (err.message === 'occupied' || err.code === 'EADDRINUSE') {
      error('端口 5173 已被其他服务或不同版本占用，请关闭冲突的服务后重试。')
    } else if (err.message === 'missing') {
      error('找不到完整程序。请先解压整个便携包，或在源码目录依次执行 pnpm install 和 pnpm build。')
    } else if (err.message === 'node') {
      error('请安装 Node.js 24 后重试。')
    } else {
      error('本机服务启动检查失败。请检查 Node.js 版本和解压目录是否完整。')
    }
    error('启动说明见 docs/START.md。')
    process.exit(1)
  })
}
