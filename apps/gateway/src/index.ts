import { startGateway } from './server'

startGateway()
  .on('listening', () => console.info('本机模拟行情网关已启动 http://127.0.0.1:8787/v1/demo/US'))
  .on('error', (error: NodeJS.ErrnoException) => {
    console.error('本机网关启动失败', error.code)
    process.exitCode = 1
  })
