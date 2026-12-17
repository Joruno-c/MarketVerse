import { Buffer } from 'node:buffer'
import { log } from 'node:console'
import { createHash } from 'node:crypto'
import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  lstatSync,
  realpathSync,
} from 'node:fs'
import { join } from 'node:path'
import { build } from 'esbuild'
import { version } from './launcher.mjs'
import { inspectSource } from './source.mjs'

const root = realpathSync(join(import.meta.dirname, '..'))
const read = (path) => readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n')

export async function buildDemo() {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['apps/web/src/standalone.ts'],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: 'es2022',
    platform: 'browser',
    charset: 'utf8',
    metafile: true,
    legalComments: 'inline',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const output = Object.values(result.metafile.outputs)
  if (
    output.length !== 1 ||
    output[0].imports.length ||
    Object.entries(output[0].inputs).some(
      ([file, stats]) =>
        stats.bytesInOutput &&
        /(?:^|\/)(?:server|gateway|storage|service\.ts|portfolio-engine)(?:\/|$)/.test(file),
    )
  )
    throw Error('离线预览只能包含模拟数据和本地绘制模块。')
  const js = result.outputFiles[0].text.trim()
  if (
    /<\/script|\b(?:localStorage|sessionStorage|indexedDB|XMLHttpRequest|WebSocket|fetch\s*\()/i.test(
      js,
    )
  )
    throw Error('离线脚本需要人工复核。')
  const hash = createHash('sha256').update(js).digest('base64')
  const css = read('apps/web/src/standalone.css')
  const mark = read('apps/web/public/mark.svg')
  const license = [
    read('LICENSE'),
    read('packages/city-engine/node_modules/react/LICENSE'),
    read('packages/market-engine/node_modules/zod/LICENSE'),
  ]
    .join('\n')
    .replaceAll('--', '—')
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MarketVerse · 三维股票行情离线演示</title><style>${css}</style></head>
<body>
<header><h1>${mark}MarketVerse</h1>
<nav aria-label="模拟市场"><button data-market="US">美股</button><button data-market="HK">港股</button><button data-market="CN">A 股</button><button data-market="CRYPTO">加密资产</button></nav>
<span class="tag">离线演示 · 模拟行情</span></header>
<main>
<section class="stage" aria-label="互动城市">
<div id="scene"><canvas id="canvas"></canvas></div>
<div class="badge"><strong id="heading"></strong><small id="count"></small></div>
<div class="tools">
<button id="time">切到白天</button>
<select id="weather" aria-label="天气"><option value="clear">晴天</option><option value="cloudy">多云</option><option value="rain">雨天</option><option value="snow">雪天</option><option value="fog">薄雾</option></select>
<button id="motion">暂停动效</button></div>
<div class="controls" role="group" aria-label="镜头"><button data-camera="out" aria-label="缩小">−</button><button data-camera="in" aria-label="放大">＋</button><button data-camera="rotate">旋转</button><button data-camera="focus">看近景</button><button data-camera="reset">全景</button></div>
<p id="fallback" hidden>画布不可用。请用支持 Canvas 的浏览器打开文件。</p>
<noscript>请用支持 JavaScript 的浏览器打开此文件。</noscript>
</section>
<aside aria-label="模拟行情与外观">
<div id="private">
<h2>模拟价格与涨跌幅</h2>
<label>点选建筑或从列表选择资产<select id="asset"></select></label>
<div class="measure" aria-live="polite"><div><span id="price"></span> <span id="unit"></span></div><small id="sector"></small></div>
<div class="line"><label for="shift">相对模拟基准价</label><output id="change" for="shift"></output></div>
<input type="range" id="shift" min="-40" max="50" step="1" value="0">
<button id="zero">恢复基准价</button>
<p>拖动滑块模拟涨跌。楼高以模拟市值为基础，随价格同比例变化。楼宽反映模拟成交额。</p>
</div>
<div id="visitor" hidden>
<h2>分享后的城市</h2>
<label>建筑风格<select id="theme"></select></label>
<label><input id="small" type="checkbox" checked>隐藏规模，固定为 16 栋</label>
<label><input id="flat" type="checkbox" checked>隐藏高低分布</label>
<span id="building" aria-live="polite"></span>
<p>建筑位置和风格重新生成，代码、数量和价格不展示。保留相对高度时，熟人仍可能认出轮廓。</p>
</div>
<div class="end"><button id="privacy">预览分享外观</button>
<p>本页不联网，无法发布作品，重新打开即重置。要查询真实行情，请使用桌面版。</p></div>
</aside></main>
<footer><span>方向键、WASD 或鼠标拖动平移，Shift 拖动旋转。滚轮或双指缩放。选中画布后用加减键缩放，Home 复位。</span><span>MarketVerse ${version} · 轻量模式</span></footer>
<!-- ${license} -->
<script>${js}</script></body></html>`
  inspectSource('demo.html', Buffer.from(html), root)
  return html
}

if (import.meta.main) {
  const html = await buildDemo()
  const dir = join(root, 'artifacts')
  if (!existsSync(dir)) mkdirSync(dir)
  if (!lstatSync(dir).isDirectory() || realpathSync(dir) !== dir) throw Error('预览输出目录异常。')
  const path = join(dir, 'MarketVerse-v' + version + '-demo.html')
  if (existsSync(path) && (!lstatSync(path).isFile() || lstatSync(path).nlink !== 1))
    throw Error('预览输出文件异常。')
  writeFileSync(path, html)
  log('已生成离线互动预览', path)
}
