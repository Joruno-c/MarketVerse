import { spawnSync } from 'node:child_process'
import { mkdtempSync, realpathSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { log } from 'node:console'
import process from 'node:process'
import { root, sha256 } from './web.mjs'

// Compile before the emulator's cold start. Launching a fresh compiler for
// every frame made the screenshot test contend with the WebView for memory.
export function prepareFrameCheck() {
  const folder = mkdtempSync(join(realpathSync(tmpdir()), 'mv-frame-'))
  process.once('exit', () => {
    if (realpathSync(folder) !== folder) return
    try {
      unlinkSync(join(folder, 'CheckFrame.class'))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    rmdirSync(folder)
  })
  const compiler = spawnSync(
    'javac',
    ['-encoding', 'UTF-8', '-proc:none', '-d', folder, join(root, 'tools/mobile/CheckFrame.java')],
    { timeout: 60000, windowsHide: true, encoding: 'utf8' },
  )
  if (compiler.status !== 0 || compiler.error)
    throw Error(
      '系统截图检查工具编译失败 ' + (compiler.error?.message || compiler.stderr.slice(0, 320)),
    )
  return (frame) => {
    if (frame.length < 50000 || frame.toString('hex', 0, 8) !== '89504e470d0a1a0a') return false
    const start = Date.now()
    const result = spawnSync(
      'java',
      [
        '-Djava.awt.headless=true',
        '-Xmx128m',
        '-XX:+UseSerialGC',
        '-XX:TieredStopAtLevel=1',
        '-cp',
        folder,
        'CheckFrame',
      ],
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
    log(
      '系统截图 · 城市区域',
      JSON.stringify(data),
      frame.length,
      sha256(frame),
      '解析用时',
      Date.now() - start,
      'ms',
    )
    return data.visible === true
  }
}
