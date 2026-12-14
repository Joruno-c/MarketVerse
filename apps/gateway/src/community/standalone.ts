import { postId } from '@marketverse/shared'
import { serverDirectory, startCommunity } from './server'
import { CityStore, pageSize } from './store'

const usage = [
  '本机社区服务',
  '  node dist/Community.mjs serve [--port 8790] [--capacity 4096] [--posts-per-minute 30] [--pause-publishing]',
  '  node dist/Community.mjs list [--before 上页最后一个编号]',
  '  node dist/Community.mjs remove 城市编号',
  '各命令均可加 --directory 目录。默认使用当前用户主目录的 .marketverse/community-server。',
].join('\n')

function option(args: string[], key: string) {
  const index = args.indexOf(key)
  if (index < 0) return
  const value = args[index + 1]
  if (!value?.trim() || value.startsWith('--')) throw new Error()
  args.splice(index, 2)
  return value
}

function number(args: string[], key: string) {
  const raw = option(args, key)
  if (raw === undefined) return
  if (!/^[1-9]\d{0,4}$/.test(raw)) throw new Error()
  return Number(raw)
}

async function main(args: string[]) {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage)
    return
  }
  const directory = option(args, '--directory') ?? serverDirectory()
  const command = args[0] && !args[0].startsWith('--') ? args.shift() : 'serve'
  if (command === 'serve') {
    const port = number(args, '--port') ?? 8790
    const capacity = number(args, '--capacity')
    const postsPerMinute = number(args, '--posts-per-minute')
    const pausePublishing = args.length === 1 && args[0] === '--pause-publishing'
    if (port > 65535 || (!pausePublishing && args.length)) throw new Error()
    const server = startCommunity({ directory, port, capacity, postsPerMinute, pausePublishing })
    server.once('listening', () =>
      console.log('社区服务仅监听本机 http://127.0.0.1:' + port + '/api/community/cities'),
    )
    server.on('error', () => {
      console.error('无法启动社区监听，请检查端口。')
      process.exitCode = 1
    })
    const stop = () => server.close()
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
    return
  }
  const before = option(args, '--before')
  if (
    !(command === 'list' && !args.length && (before === undefined || postId.test(before))) &&
    !(command === 'remove' && before === undefined && args.length === 1 && postId.test(args[0]))
  )
    throw new Error()
  // Operator commands only open an existing, independently owned database.
  const store = await CityStore.open(directory, false)
  try {
    if (command === 'list') {
      const result = store.list(pageSize, before)
      if (!result) throw new Error()
      console.log(JSON.stringify(result, null, 2))
    } else if (store.removeAsOperator(args[0])) console.log('已下架该城市。')
    else {
      console.error('未找到该城市。')
      process.exitCode = 1
    }
  } finally {
    store.close()
  }
}

void main(process.argv.slice(2)).catch(() => {
  console.error('操作失败，请检查参数、社区数据库及本地访问权限。使用 --help 查看用法。')
  process.exitCode = 1
})
