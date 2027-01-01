import { Buffer } from 'node:buffer'
import { PNG } from 'pngjs'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { log } from 'node:console'
import process from 'node:process'
import { assertFile, root, sha256 } from './web.mjs'

// Compare the clean bundle with the actual installation AFTER the screenshot.
// A pre-launch read would preload the entire web app into the file cache.
export function checkInstalledCity(compiled, installed) {
  if (!compiled || !installed || realpathSync(compiled) === realpathSync(installed))
    throw Error('未定位独立的模拟器应用')
  for (const dir of [compiled, installed])
    if (existsSync(join(dir, 'City', 'device-check.js'))) throw Error('正式应用含测试脚本')
  function compare(path) {
    const bytes = readFileSync(assertFile(compiled, 'City/' + path))
    if (!bytes.length || !readFileSync(assertFile(installed, 'City/' + path)).equals(bytes))
      throw Error('iPhone 安装资源与编译结果不一致')
    return bytes
  }
  const list = compare('assets.txt').toString('utf8').split('\n')
  if (
    list.pop() !== '' ||
    new Set(list).size !== list.length ||
    !['boot.js', 'index.html', 'mark.svg', 'notices.txt'].every((name) => list.includes(name)) ||
    !list.some((name) => /^assets\/LiteCity-[\w-]+\.js$/.test(name)) ||
    !list.every((name) =>
      /^(?:boot\.js|index\.html|mark\.svg|notices\.txt|assets\/[\w-]+\.(?:js|css|woff2|webp))$/.test(
        name,
      ),
    )
  )
    throw Error('正式应用资源清单不完整')
  compare('routes.txt')
  const digest = list.map((name) => name + ' ' + sha256(compare('web/' + name))).join('\n')
  return { files: list.length, sha256: sha256(Buffer.from(digest, 'utf8')) }
}

// Retry only a launcher timeout, once, using the identical PNG in memory.
// The simulator can be slow to start a JVM. A negative visibility check,
// non-zero exit or malformed response must never be retried as a pass.
export function parseCapturedFrame(frame, folder, run = spawnSync, report = log) {
  if (frame.length > 32 * 1024 * 1024) throw Error('系统截图超出检查工具的大小上限')
  const fingerprint = sha256(frame)
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt === 2 && sha256(frame) !== fingerprint) throw Error('重试解析时系统截图已改变')
    const result = run(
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
    if (result.error?.code === 'ETIMEDOUT' && attempt === 1) {
      report('系统截图解析器超时，使用原始图片再试一次', fingerprint)
      continue
    }
    if (result.status !== 0 || result.error)
      throw Error('系统截图解析失败 ' + (result.error?.message || result.stderr.slice(0, 320)))
    const data = JSON.parse(result.stdout)
    if (
      typeof data?.visible !== 'boolean' ||
      !['width', 'height', 'shades', 'edges', 'columns', 'dark'].every(
        (k) => Number.isSafeInteger(data[k]) && data[k] >= 0,
      ) ||
      data.width < 280 ||
      data.height < 480 ||
      data.columns > 4 ||
      data.shades > 4608 ||
      data.edges > 4560 ||
      data.dark > 4608 ||
      data.visible !==
        (data.shades >= 180 && data.edges >= 500 && data.columns >= 3 && data.dark >= 2048)
    )
      throw Error('截图统计与可见性不一致')
    return data
  }
  throw Error('截图未完成解析')
}

// Read screenshots produced by simctl in this Node process. The Android
// JDK reader remains an independent reference for the same 96 × 48 samples.
export function readSimulatorFrame(frame) {
  if (
    !Buffer.isBuffer(frame) ||
    frame.length < 33 ||
    frame.length > 32 * 1024 * 1024 ||
    frame.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
    frame.readUInt32BE(8) !== 13 ||
    frame.toString('ascii', 12, 16) !== 'IHDR'
  )
    throw Error('无法识别模拟器的系统截图')
  // Reject bad dimensions before allocating the decoded surface.
  const width = frame.readUInt32BE(16)
  const height = frame.readUInt32BE(20)
  if (width < 280 || height < 480 || width > 8192 || height > 8192 || width * height > 16_777_216)
    throw Error('模拟器截图尺寸不在验收范围')
  let image
  try {
    image = PNG.sync.read(frame, { checkCRC: true })
  } catch (cause) {
    throw Error('模拟器截图 PNG 数据损坏', { cause })
  }
  if (image.width !== width || image.height !== height || image.data.length !== width * height * 4)
    throw Error('模拟器截图像素数与声明不一致')
  const palette = new Uint8Array(32768)
  const scores = [0, 0, 0, 0]
  let shades = 0,
    dark = 0,
    edges = 0
  for (let y = 0; y < 48; y++) {
    const row = Math.floor((height * (y + 48)) / 180) * width
    let previous = 0
    for (let x = 0; x < 96; x++) {
      const i = (row + Math.floor((width * (x + 8)) / 112)) * 4
      const r = image.data[i],
        g = image.data[i + 1],
        b = image.data[i + 2]
      if (image.data[i + 3] !== 255) throw Error('模拟器截图采样区不应透明')
      const colour = ((r >>> 3) << 10) | ((g >>> 3) << 5) | (b >>> 3)
      if (!palette[colour]) {
        shades++
        palette[colour] = 1
      }
      const value = (r + 2 * g + b) >>> 2
      if (value < 116) dark++
      if (x && Math.abs(previous - value) > 12) {
        edges++
        scores[Math.floor(x / 24)]++
      }
      previous = value
    }
  }
  const columns = scores.filter((n) => n >= 16).length
  const visible = shades >= 180 && edges >= 500 && columns >= 3 && dark >= 2048
  return { width, height, shades, edges, columns, dark, visible }
}

export function checkSimulatorFrame(frame, diagnostic = false) {
  return checkCapturedCity(frame, () => readSimulatorFrame(frame), diagnostic)
}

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
  return (frame, diagnostic = false) =>
    checkCapturedCity(frame, () => parseCapturedFrame(frame, folder), diagnostic)
}

// Distinguish an empty/small capture from valid geometry with too little
// detail. On the last attempt, also collect the usual statistics for a
// small PNG. Additional diagnostics can never turn a rejected image green.
export function checkCapturedCity(frame, read, diagnostic = false, report = log) {
  const png = frame.toString('hex', 0, 8) === '89504e470d0a1a0a'
  const small = frame.length < 50000
  if (!png || small) {
    report(
      '系统截图 · 文件检查',
      JSON.stringify({
        png,
        bytes: frame.length,
        small,
        fingerprint: sha256(frame),
      }),
    )
    if (!png || !diagnostic) return false
  }
  const start = Date.now()
  const data = read()
  report(
    '系统截图 · 城市区域',
    JSON.stringify(data),
    frame.length,
    sha256(frame),
    '解析用时',
    Date.now() - start,
    'ms',
  )
  return !small && data.visible === true
}
