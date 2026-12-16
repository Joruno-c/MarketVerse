import { verifyFeeds } from './acceptance'
import { config } from './feeds'

const args = process.argv.slice(2)
if (args.length && (args.length !== 1 || args[0] !== '--personal')) {
  console.error('用法为 pnpm verify:feeds [--personal]。请只在本机 .env 中配置密钥。')
  process.exitCode = 2
} else {
  const personal = args.length === 1
  console.log(
    personal ? '检查公开及个人授权样本，会使用账户额度。' : '仅检查公开行情，不读取个人授权。',
  )
  console.log('等待重连和完整分钟，约需两分钟。时间差包含休市及上游延迟。')
  try {
    const results = await verifyFeeds(personal ? config() : undefined, undefined, (row) => {
      console.log([row.at, row.ok ? '通过' : '未通过', row.name, row.evidence].join(' · '))
    })
    if (results.some((r) => !r.ok)) process.exitCode = 1
  } catch {
    console.error('验收未完成，请检查本机配置及运行环境。')
    process.exitCode = 1
  }
}
