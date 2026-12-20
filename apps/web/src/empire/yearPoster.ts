import type { Annual, Privacy, RecordPoint } from './annual'
import { percentage, ranking } from './annual'
import { localDay } from './Timeline'
import { dollars } from './model'

// The painter only receives an explicitly reduced view. No IDs, holdings ledger,
// security marks, manual coordinates or hidden values go into a poster.
function skyline(point: RecordPoint, share: Privacy) {
  const { holdings, total } = point.summary
  const sizes = holdings.map((x) => x.value).sort((a, b) => b - a)
  return {
    day: localDay(point.at),
    count: holdings.length,
    total: share.money ? dollars(total) : '',
    // Use a fresh, generic silhouette. Exact roof levels would expose dollar brackets.
    tiers: share.weights
      ? sizes.slice(0, 24).map((x) => Math.ceil((6 * x) / (sizes[0] || 1)))
      : undefined,
  }
}
type Skyline = ReturnType<typeof skyline>

export function posterData(report: Annual, share: Privacy) {
  const { first, last, district, highest, fastest, returnPct, whole } = report
  function tag(rows: Annual['highest']) {
    if (share.names || !rows.length) return ranking(rows, true)
    if (rows.length > 1) return rows.length + ' 项并列'
    return '楼宇 ' + String(last.summary.holdings.indexOf(rows[0]) + 1).padStart(2, '0')
  }
  return {
    year: report.year,
    city: share.city ? report.city : '我的金融帝国',
    source: report.mode === 'demo' ? '模拟估值' : '行情估值',
    founded: share.city ? report.founded : report.founded?.slice(0, 4),
    highest: tag(highest),
    fastest: first ? tag(fastest) : '等待对照',
    district: district
      ? (share.names
          ? district.names.length > 1
            ? district.names.length + ' 类并列'
            : district.names[0]
          : '匿名街区') + (share.weights ? ' · ' + district.pct.toFixed(2) + '%' : '')
      : '资料不足',
    result: !share.returns
      ? '已隐藏'
      : returnPct === undefined
        ? '不可计量'
        : percentage(returnPct),
    resultLabel: whole ? '年度收益率' : '区间收益率',
    start: first ? skyline(first, share) : undefined,
    end: skyline(last, share),
    key: share.weights ? '楼高按各期相对市值分档' : '楼高为装饰，不表示仓位',
    hidden: !share.names,
  }
}

type Poster = ReturnType<typeof posterData>
type Context = CanvasRenderingContext2D
const font = '"Space Grotesk Variable","Microsoft YaHei","PingFang SC",sans-serif'
const white = '#f2f7fe',
  muted = '#a1b3c7',
  light = '#a7d7ff',
  gold = '#e8bc78'

function text(
  c: Context,
  body: string,
  x: number,
  y: number,
  n: number,
  ink: string,
  width: number,
  bold = false,
) {
  c.font = (bold ? '650 ' : '450 ') + n + 'px ' + font
  c.fillStyle = ink
  // Names may be shortened. Monetary values and percentages must keep all digits.
  let value = body
  if (!body.includes('$') && !body.endsWith('%') && c.measureText(value).width > width) {
    const chars = Array.from(value)
    do {
      chars.pop()
      value = chars.join('') + '…'
    } while (chars.length && c.measureText(value).width > width)
  }
  c.fillText(value, x, y, width)
}
function box(c: Context, x: number, y: number, w: number, h: number, ink: string | CanvasGradient) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function roof(c: Context, x: number, y: number, w: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + w * 0.3, y - w * 0.13)
  c.lineTo(x + w * 0.97, y - w * 0.09)
  c.lineTo(x + w * 0.66, y + 2)
  c.closePath()
  c.fill()
}
function tower(
  c: Context,
  x: number,
  base: number,
  w: number,
  h: number,
  index: number,
  sunrise: boolean,
) {
  const y = base - h
  const edge = x + w * 0.66
  const glint = sunrise ? '#ffe2ae' : '#abedff'
  const face = c.createLinearGradient(x, base, x, y)
  face.addColorStop(0, '#07192b')
  face.addColorStop(1, sunrise ? '#b09275' : '#5186ad')
  box(c, x, y, w * 0.66, h, face)
  box(c, edge, y - w * 0.085, w * 0.31, h + w * 0.085, '#0d2139')
  for (let line = 1; line < 7; line++) box(c, x + w * line * 0.09, y, 1.8, h, '#07142988')
  const pitch = Math.max(6, w * 0.1)
  for (let r = 0; r * pitch < h - 8; r++) {
    for (let j = 0; j < 9; j++) {
      const on = (r * 13 + j * 23 + index * 19) % 37 < (j < 6 ? 12 : 7)
      box(
        c,
        x + w * (0.03 + j * 0.104),
        y + 4 + r * pitch,
        w * 0.076,
        pitch * 0.45,
        on ? (r % 4 ? glint : gold) : '#07223caa',
      )
    }
  }
  box(c, x, y, 1.3, h, glint)
  box(c, edge, y, 1.5, h, '#6285a7')
  roof(c, x, y, w, sunrise ? '#f5cd92' : '#85c7e9')
  if (index % 3 === 0) {
    box(c, x + w * 0.26, y - w * 0.22, w * 0.51, w * 0.2, '#20415c')
    roof(c, x + w * 0.26, y - w * 0.22, w * 0.51, glint)
    box(c, x + w * 0.48, y - w * 0.68, 2, w * 0.5, glint)
    box(c, x + w * 0.47, y - w * 0.7, 4, 4, gold)
  } else if (index % 3 === 1) {
    for (let i = 0; i < 5; i++) box(c, x + w * (i * 0.12 + 0.045), y, w * 0.024, h, '#aadbeb99')
  } else {
    for (let i = 1; i < 4; i++) box(c, x, y + (h * i) / 4, w * 0.65, 3, '#91b7d1')
  }
}

// A generic stepped skyline keeps exported graphics independent of issuer logos.
// Deterministic slots make repeated exports and redaction changes stable.
function vista(
  c: Context,
  info: Skyline,
  x: number,
  y: number,
  width: number,
  height: number,
  dawn = false,
) {
  c.save()
  c.beginPath()
  c.rect(x, y, width, height)
  c.clip()
  c.translate(x, y)
  c.scale(width / 1080, height / 400)
  const sky = c.createLinearGradient(0, 0, 0, 400)
  sky.addColorStop(0, '#0b1b2f')
  sky.addColorStop(0.56, dawn ? '#995f60' : '#23618a')
  sky.addColorStop(0.8, dawn ? '#f5c58c' : '#70d7db')
  sky.addColorStop(1, '#081726')
  box(c, 0, 0, 1080, 400, sky)
  for (let i = 1; i < 72; i++) box(c, (i * 193) % 1080, (i * i * 17) % 165, 2, 2, '#daf3ff88')
  const sx = dawn ? 270 : 810
  for (const radius of [80, 108, 162]) {
    c.beginPath()
    c.arc(sx, 185, radius, 0, Math.PI * 2)
    c.strokeStyle = '#e0f7ff33'
    c.lineWidth = 1.3
    c.stroke()
  }
  c.fillStyle = dawn ? '#ffdea5' : '#c7eeff'
  c.beginPath()
  c.arc(sx, 185, 58, 0, Math.PI * 2)
  c.fill()
  for (let i = 0; i < 65; i++) {
    const dy = 220 + ((i * 107) % 68)
    box(c, i * 17, dy, 28, 320 - dy, '#12395a69')
  }
  const count = Math.min(24, info.count)
  const w = Math.min(104, 1350 / (count + 3))
  for (let i = count - 1; i >= 0; i--) {
    const lane = Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1)
    const offset = lane * w * 0.73
    const heightTier = info.tiers?.[i]
    const h =
      heightTier === undefined
        ? 245 - Math.min(140, Math.abs(offset) * 0.29) - ((i * 47) % 65)
        : 52 + heightTier * 31
    tower(c, 540 + offset - w / 2, 318 - (i % 2) * 14, w, h, i, dawn)
  }
  box(c, 0, 318, 1080, 82, '#0c2035')
  box(c, 0, 318, 1080, 4, dawn ? '#edb577' : '#72c7d1')
  for (let i = 0; i < 102; i++)
    box(
      c,
      (i * 131) % 1080,
      326 + ((i * 29) % 74),
      9 + ((i * 79) % 62),
      2,
      i % 3 ? '#90cdee4d' : '#dec39866',
    )
  c.restore()
}
export function paintYear(c: Context, view: Poster) {
  c.canvas.width = 1080
  c.canvas.height = 1420
  box(c, 0, 0, 1080, 1420, '#07101b')
  box(c, 0, 0, 1080, 208, '#0b1b2f')
  text(c, 'MARKETVERSE    /    年度城市报告', 54, 65, 26, light, 700, true)
  text(c, view.source, 885, 65, 26, gold, 157, true)
  text(c, view.city, 54, 148, 55, white, 758, true)
  text(c, String(view.year), 841, 153, 70, white, 202, true)
  text(c, view.founded ? '首笔流水  ' + view.founded : '尚未登记流水', 56, 198, 24, muted, 720)
  vista(c, view.end, 0, 208, 1080, 400)
  const rows = [
    ['持有资产', view.end.count + ' 项'],
    [view.resultLabel, view.result],
    [view.end.total ? '总资产 · USD' : '统计截止', view.end.total || view.end.day],
    ['最高建筑', view.highest],
    ['成长最快', view.fastest],
    ['最大行业或类别', view.district],
  ]
  rows.forEach(([label, value], i) => {
    const x = 54 + (i % 3) * 327
    const y = i > 2 ? 796 : 676
    text(c, label, x, y, 24, muted, 311)
    text(c, value, x, y + 49, value.length > 13 ? 24 : 34, i % 3 === 1 ? gold : white, 313, true)
  })
  box(c, 54, 892, 972, 2, '#253345')
  text(c, '城市对照', 54, 955, 32, white, 420, true)
  text(c, view.key, 550, 955, 24, muted, 495)
  for (const [i, point] of [view.start, view.end].entries()) {
    const x = 54 + i * 496
    if (point) {
      vista(c, point, x, 983, 475, 224, !i)
      text(c, point.day, x, 1251, 26, white, 310, true)
      text(c, point.count + ' 项', x + 338, 1251, 25, light, 136)
    } else {
      box(c, x, 983, 475, 224, '#0d1929')
      text(c, '尚无更早的估值', x + 112, 1107, 30, muted, 335)
      text(c, '等待上一时点', x, 1251, 26, muted, 462)
    }
  }
  text(
    c,
    '示意天际线最多绘制 24 栋。成长按持仓体量变化统计，含持仓增减。',
    54,
    1321,
    24,
    muted,
    990,
  )
  text(
    c,
    view.hidden ? '本机生成  ·  资产名称已隐藏' : '本机生成  ·  含资产名称',
    54,
    1372,
    22,
    light,
    550,
  )
  text(c, view.source + '    /    ' + view.end.day, 690, 1372, 22, light, 365)
}
