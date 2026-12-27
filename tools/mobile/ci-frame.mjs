import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { log } from 'node:console'
import { root, sha256 } from './web.mjs'

export function checkFrame(frame) {
  if (frame.length < 50000 || frame.toString('hex', 0, 8) !== '89504e470d0a1a0a') return false
  const result = spawnSync(
    'java',
    ['-Djava.awt.headless=true', join(root, 'tools/mobile/CheckFrame.java')],
    {
      input: frame,
      timeout: 25000,
      windowsHide: true,
      encoding: 'utf8',
    },
  )
  if (result.status !== 0 || result.error)
    throw Error('系统截图解析失败 ' + (result.error?.message || result.stderr.slice(0, 320)))
  const data = JSON.parse(result.stdout)
  log('系统截图 · 城市区域', JSON.stringify(data), frame.length, sha256(frame))
  return data.visible === true
}
