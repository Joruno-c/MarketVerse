import { fileURLToPath } from 'node:url'
import { manageFeeds, parseFlags, runCheck } from './feedConsole'

const dir = fileURLToPath(
  new URL(import.meta.url.endsWith('/Feeds.mjs') ? '../' : '../../../', import.meta.url),
)
const out = (line: string) => console.log(line)

function ask(prompt: string, hidden = false) {
  const { stdin, stdout } = process
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('需要本机终端。')
  return new Promise<string>((resolve, reject) => {
    const wasRaw = Boolean(stdin.isRaw)
    let input = ''
    const finish = (cancelled: boolean) => {
      stdin.off('data', read)
      stdin.off('end', abort)
      stdin.off('error', abort)
      stdin.pause()
      stdin.setRawMode(wasRaw)
      stdout.write('\n')
      if (cancelled) reject(new Error('已取消。'))
      else resolve(input)
    }
    const abort = () => finish(true)
    const read = (bytes: Buffer) => {
      for (const code of bytes) {
        if (code === 3 || code === 4 || code === 27) return abort()
        if (code === 10 || code === 13) return finish(false)
        if (code === 127 || code === 8) {
          if (input && !hidden) stdout.write('\b \b')
          input = input.slice(0, -1)
        } else {
          if (code < 32 || code > 126 || input.length >= (hidden ? 512 : 1)) return abort()
          input += String.fromCharCode(code)
          if (!hidden) stdout.write(String.fromCharCode(code))
        }
      }
    }
    stdin.setRawMode(true)
    stdin.on('data', read)
    stdin.once('end', abort)
    stdin.once('error', abort)
    stdout.write(prompt + '  > ')
    stdin.resume()
  })
}

const flags = parseFlags(process.argv.slice(2))
try {
  if (!flags) {
    console.error(
      '用法为 pnpm verify:feeds [--status | --setup | --personal | --only=finnhub|tushare|eodhd-us|eodhd-cn|eodhd-hk|hk-live]。请勿把密钥放在命令行。',
    )
    process.exitCode = 2
  } else if (flags.mode === 'setup' || flags.mode === 'status') {
    if (flags.mode === 'setup' && (!process.stdin.isTTY || !process.stdout.isTTY)) {
      console.error('请在本机交互终端运行配置工具，不接受重定向输入。')
      process.exitCode = 2
    } else await manageFeeds(dir, { out, ask }, flags.mode === 'setup')
  } else {
    process.exitCode = await runCheck(dir, out, flags.mode === 'single' ? flags.only : flags.mode)
  }
} catch {
  console.error('操作已中止。请核对本机 .env 的文件格式、读写权限和终端环境。未显示配置内容。')
  process.exitCode = 1
}
