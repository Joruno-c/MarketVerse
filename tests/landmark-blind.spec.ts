import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { randomInt } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

type Renderer = typeof import('../packages/city-engine/src/liteProjection') &
  typeof import('../packages/city-engine/src/liteFacades') &
  typeof import('../apps/web/src/studioLandmarks')

function shuffled<T>(list: T[], seed: number) {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor((seed / 4294967296) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const pageHead =
  '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>建筑轮廓辨识</title><style>body{margin:auto;background:#edf0f3;color:#202933;font:16px/1.6 system-ui;text-align:center}main{max-width:780px;margin:6vh auto;background:white;padding:2em;border-radius:12px}img{width:128px;height:128px;vertical-align:middle}section{display:flex;gap:20px;flex-wrap:wrap;justify-content:center}figure{margin:8px}button{font:inherit;background:#20364e;color:white;border:none;border-radius:8px;padding:8px 24px;cursor:pointer}</style><main>'

test('等高地标匿名盲测，逐张回读像素，分离题面、学习对照、答案和空表', async ({ page }, info) => {
  const input = process.env.MARKETVERSE_STUDY_SEED ?? String(randomInt(10000000, 100000000))
  expect(input).toMatch(/^[1-9]\d{7}$/)
  const seed = Number(input)
  // The test harness bundles existing modules only. No test renderer or
  // answer key ships with the city, no market request or personal state.
  const bundle = await build({
    stdin: {
      contents: [
        "export { Facades } from './packages/city-engine/src/liteFacades'",
        "export { projection, visible, home } from './packages/city-engine/src/liteProjection'",
        "export { studioLandmarks } from './apps/web/src/studioLandmarks'",
      ].join('\n'),
      loader: 'ts',
      resolveDir: process.cwd(),
    },
    alias: {
      '@marketverse/market-engine': './packages/market-engine/src/demo.ts',
      '@marketverse/city-engine': './packages/city-engine/src/layout.ts',
    },
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'landmarkRenderer',
    write: false,
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const { cards, comparison } = await page.evaluate(() => {
    const { studioLandmarks, Facades, projection, home, visible } = (
      window as unknown as { landmarkRenderer: Renderer }
    ).landmarkRenderer
    function canvas(width: number, height: number) {
      const image = document.createElement('canvas')
      image.width = width
      image.height = height
      return image.getContext('2d', { willReadFrequently: true })!
    }
    const cards: { company: string; id: string; degrees: number; size: number; png: string }[] = []
    const painter = new Facades(true)
    const sheet = canvas(900, 840)
    sheet.fillStyle = '#f2f4f7'
    sheet.fillRect(0, 0, 900, 840)
    sheet.textAlign = 'center'
    sheet.font = '16px sans-serif'
    sheet.fillStyle = '#1e3041'
    const side = 768
    try {
      for (const [i, original] of studioLandmarks.entries()) {
        if (
          original.height !== 5.2 ||
          original.width !== 2.7 ||
          original.grade !== 3 ||
          original.luxury !== 0.7
        )
          throw Error('轮廓测试参数不一致')
        const tower = { ...original, x: 0, z: 0, peak: undefined }
        const company = tower.name!
        const render = (degrees: number, day: boolean, near = true) => {
          const ctx = canvas(side, side)
          const p = {
            towers: [tower],
            scene: 'study',
            selected: '',
            day,
            high: true,
            reduced: true,
            labels: false,
            panel: false,
            reverse: false,
            photo: true,
            hideMarks: true,
            onSelect: () => {},
          }
          const f = projection(side, side, p, {
            ...home(),
            yaw: (degrees * Math.PI) / 180,
            tilt: 0.22,
            y: 2.6,
            zoom: near ? 3.3 : 0.35,
          })
          if (f.scale > 12 !== near) throw Error('未切换至目标细节档')
          painter.draw(ctx, f, visible(f))
          return ctx
        }
        // Named material comparison belongs to the researcher, never to the quiz.
        const x = 156 + i * 180
        sheet.fillText(company, x + 90, 34)
        for (const [index, title] of ['日间近景', '夜间近景', '日间远景', '夜间远景'].entries()) {
          const near = index < 2,
            day = index % 2 === 0,
            y = 56 + index * 192
          if (i === 0) sheet.fillText(title, 74, y + 96)
          sheet.fillStyle = day ? '#dce6ec' : '#142335'
          sheet.fillRect(x, y, 176, 188)
          const picture = render(45, day, near)
          const width = near ? 196 : side
          sheet.drawImage(picture.canvas, x + 88 - width / 2, y + 94 - width / 2, width, width)
          sheet.fillStyle = '#1e3041'
        }
        for (const degrees of [0, 45]) {
          const src = render(degrees, true).getImageData(0, 0, side, side).data
          let left = side,
            top = side,
            right = -1,
            bottom = -1
          // Ignore every RGB channel, including materials and company colours.
          for (let i = 0; i < src.length; i += 4)
            if (src[i + 3] >= 128) {
              const x = (i / 4) % side,
                y = Math.floor(i / 4 / side)
              left = Math.min(x, left)
              right = Math.max(x, right)
              top = Math.min(y, top)
              bottom = Math.max(y, bottom)
            }
          if (
            left <= 0 ||
            top <= 0 ||
            right >= side - 1 ||
            bottom >= side - 1 ||
            bottom - top < 300
          )
            throw Error('楼体被裁切或输入不完整')
          const w = right - left + 1,
            h = bottom - top + 1
          for (const size of [64, 96]) {
            const width = Math.round((size * w) / h)
            if (width >= 128) throw Error('横向裁切')
            const counts = new Uint16Array(width * size)
            const samples = new Uint16Array(width * size)
            // Supersample coverage within the actual visible bounding box.
            for (let y = 0; y < h; y++)
              for (let x = 0; x < w; x++) {
                const cell = Math.floor((y * size) / h) * width + Math.floor((x * width) / w)
                samples[cell]++
                if (src[4 * ((y + top) * side + x + left) + 3] >= 128) counts[cell]++
              }
            const gray = canvas(128, 128)
            const image = gray.createImageData(128, 128)
            image.data.fill(255)
            const x0 = Math.floor((128 - width) / 2),
              y0 = (128 - size) / 2
            for (let y = 0; y < size; y++)
              for (let x = 0; x < width; x++) {
                const cell = y * width + x
                const count = counts[cell]
                const ink = count ? Math.max(16, Math.round((215 * count) / samples[cell])) : 0
                const start = 4 * ((y0 + y) * 128 + x0 + x)
                image.data.fill(255 - ink, start, start + 3)
              }
            gray.putImageData(image, 0, 0)
            cards.push({
              company,
              id: tower.id,
              degrees,
              size,
              png: gray.canvas.toDataURL('image/png').split(',')[1],
            })
          }
        }
      }
    } finally {
      painter.dispose()
    }
    return { cards, comparison: sheet.canvas.toDataURL('image/png').split(',')[1] }
  })
  expect(cards).toHaveLength(16)
  expect(new Set(cards.map((c) => [c.id, c.degrees, c.size].join('/'))).size).toBe(16)
  for (const size of [64, 96])
    for (const degrees of [0, 45]) {
      expect(
        new Set(cards.filter((c) => c.size === size && c.degrees === degrees).map((c) => c.png))
          .size,
      ).toBe(4)
    }
  const order = shuffled(cards, seed)
  const numbers = shuffled(
    Array.from({ length: 9000 }, (_, i) => 1000 + i),
    seed ^ 0x56ab3291,
  ).slice(0, 16)
  const items = order.map((card, i) => ({ ...card, number: numbers[i] }))
  const folder = info.outputPath('study')
  const questions = join(folder, 'questions')
  const researcher = join(folder, 'researcher')
  await mkdir(questions, { recursive: true })
  await mkdir(researcher, { recursive: true })
  const write = (file: string, text: string) => writeFile(join(researcher, file), text)
  const png = (data: string) => Buffer.from(data, 'base64')
  for (const { number, png: data } of items)
    await writeFile(join(questions, number + '.png'), png(data))
  const files = await readdir(questions)
  expect(files).toHaveLength(16)
  expect(files.every((s) => /^\d{4}\.png$/.test(s))).toBe(true)
  for (const { number, size } of items) {
    const data = await readFile(join(questions, number + '.png'))
    const measured = await page.evaluate(async (base64) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + base64
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const g = canvas.getContext('2d')!
      g.drawImage(img, 0, 0)
      const bytes = g.getImageData(0, 0, canvas.width, canvas.height).data
      const occupied = new Set<number>()
      for (let i = 0; i < bytes.length; i += 4) {
        if (bytes[i] !== bytes[i + 1] || bytes[i] !== bytes[i + 2] || bytes[i + 3] !== 255)
          throw Error('发现色彩或透明通道残留')
        if (bytes[i] < 255) occupied.add(Math.floor(i / 4 / canvas.width))
      }
      return [
        canvas.width,
        canvas.height,
        occupied.size,
        Math.max(...occupied) - Math.min(...occupied) + 1,
      ]
    }, data.toString('base64'))
    expect(measured).toEqual([128, 128, size, size])
  }
  const compared = [...new Set(cards.map((c) => c.company))]
    .map((name) => {
      const images = cards
        .filter((c) => c.size === 96 && c.company === name)
        .map((c) => '<img alt="参考轮廓" src="data:image/png;base64,' + c.png + '">')
      return '<figure>' + images.join('') + '<figcaption>' + name + '</figcaption></figure>'
    })
    .join('')
  await write(
    'practice.html',
    pageHead +
      '<h1>四栋建筑</h1><p>每组左侧为正面，右侧为 45°。看完一次后，请关闭本页。</p><section>' +
      compared +
      '</section></main></html>',
  )
  await writeFile(join(researcher, 'day-night.png'), png(comparison))
  const quiz =
    pageHead +
    '<h1>这栋楼是哪家公司？</h1><p>请说出公司名称。不确定时可以回答“不知道”。</p><p id="step" aria-live="polite"></p><img id="building" alt="待辨识的灰度轮廓"><p><button id="next">下一张</button></p></main><script>const order=' +
    JSON.stringify(numbers) +
    ';let i=0;const step=document.querySelector("#step"),picture=document.querySelector("#building"),next=document.querySelector("#next");function show(){if(i===order.length){step.textContent="辨识结束，感谢参与。";next.hidden=picture.hidden=true;return}step.textContent="第 "+(i+1)+" / 16 张　编号 "+order[i];picture.src=order[i]+".png";if(i===order.length-1)next.textContent="结束"}next.onclick=()=>{i++;show()};show()</script></html>'
  expect(quiz).not.toMatch(/AAPL|NVDA|0700\.HK|600519\.SH|腾讯|英伟达|苹果|茅台|answer|researcher/i)
  await writeFile(join(questions, 'index.html'), quiz)
  const key = [
    '编号,可见高度,角度,真实公司,挂牌ID',
    ...items.map((c) => [c.number, c.size, c.degrees, c.company, c.id].join(',')),
  ]
  await write('key.csv', '\uFEFF' + key.join('\n') + '\n')
  const saved = (await readFile(join(researcher, 'key.csv'), 'utf8')).trim().split('\n').slice(1)
  expect(saved).toHaveLength(16)
  for (const line of saved) {
    const [number, height, degrees, company, id] = line.split(',')
    expect(items.find((c) => c.number === Number(number))).toMatchObject({
      size: Number(height),
      degrees: Number(degrees),
      company,
      id,
    })
    expect(files).toContain(number + '.png')
  }
  const blank = ['匿名参与者,编号,可见高度,角度,回答,真实公司,是否正确,错认对象']
  for (let n = 1; n <= 5; n++)
    for (const item of items)
      blank.push(['P0' + n, item.number, item.size, item.degrees, '', '', '', ''].join(','))
  expect(blank).toHaveLength(81)
  await write('scores.csv', '\uFEFF' + blank.join('\n') + '\n')
  await write('seed.txt', input + '\n')
  await info.attach('匿名盲测图样的复现种子', { body: input, contentType: 'text/plain' })
})
