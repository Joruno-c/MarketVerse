import { test, expect } from '@playwright/test'
import { build } from 'esbuild'

type Surface = typeof import('../packages/city-engine/src/litePaving') &
  typeof import('../packages/city-engine/src/liteProjection') &
  typeof import('../packages/city-engine/src/layout')

test('手机街面使用屏内连续贴图，平移、绕楼和临水时与完整路网对齐，不留透光接缝', async ({
  page,
}) => {
  const bundle = await build({
    stdin: {
      loader: 'ts',
      resolveDir: process.cwd(),
      contents: [
        "export {paintPaving} from './packages/city-engine/src/litePaving'",
        "export {projection,home} from './packages/city-engine/src/liteProjection'",
        "export {pitch} from './packages/city-engine/src/layout'",
      ].join('\n'),
    },
    platform: 'browser',
    format: 'iife',
    bundle: true,
    globalName: 'roadCheck',
    write: false,
    alias: { '@marketverse/market-engine': './packages/market-engine/src/demo.ts' },
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const data = await page.evaluate(() => {
    const { pitch, projection, home, paintPaving } = (window as unknown as { roadCheck: Surface })
      .roadCheck
    const sheet = (w: number, h: number) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      return c.getContext('2d', { willReadFrequently: true })!
    }
    const w = 275,
      h = 436,
      n = 48
    const tile = sheet(n, n)
    tile.fillStyle = '#163857'
    tile.fillRect(0, 0, n, n)
    tile.fillStyle = '#85b3d7'
    tile.fillRect(3, 3, 39, 36)
    tile.fillStyle = '#ffcc78'
    tile.fillRect(3, 6, 7, 21)
    tile.fillStyle = '#4f7b63'
    tile.fillRect(26, 19, 16, 12)
    const actual = sheet(w, h),
      reference = sheet(w, h)
    const full = sheet(17 * n, 17 * n)
    for (let i = 0; i < 17; i++)
      for (let j = 0; j < 17; j++) full.drawImage(tile.canvas, i * n, j * n)
    const observations = []
    for (const angle of [0, 0.607, Math.PI / 2, 2.2, 4.8]) {
      for (const offset of [0, 1, 7]) {
        const frame = projection(
          w,
          h,
          { towers: [] } as unknown as Parameters<Surface['projection']>[2],
          { ...home(), yaw: angle, tilt: 0.65, x: pitch * offset, z: -0.76 * pitch * offset },
        )
        const o = frame.project(0, 0, 0),
          u = frame.project(1, 0, 0),
          v = frame.project(0, 0, 1)
        for (const ctx of [actual, reference]) {
          ctx.resetTransform()
          ctx.clearRect(0, 0, w, h)
          ctx.setTransform(u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y)
        }
        const r = 8.5 * pitch
        reference.drawImage(full.canvas, -r, -r, 2 * r, 2 * r)
        if (!paintPaving(actual, frame, tile.canvas)) throw Error('预期使用可见街面')
        const a = actual.getImageData(0, 0, w, h).data,
          b = reference.getImageData(0, 0, w, h).data
        let opaque = 0,
          gaps = 0,
          error = 0
        for (let i = 0; i < a.length; i += 4)
          if (b[i + 3] === 255) {
            opaque++
            if (a[i + 3] < 250) gaps++
            for (let j = 0; j < 3; j++) error += Math.abs(a[i + j] - b[i + j])
          }
        observations.push({ opaque, gaps, mean: error / (3 * opaque) })
      }
    }
    return observations
  })
  expect(data).toHaveLength(15)
  for (const sample of data) {
    expect(sample.opaque).toBeGreaterThan(20000)
    expect(sample.gaps).toBe(0)
    expect(sample.mean).toBeLessThan(1)
  }
})

test('手机切区复用同一昼夜的公园、车辆和行业贴图，仍逐像素匹配各市场独立重绘', async ({ page }) => {
  const bundle = await build({
    stdin: {
      loader: 'ts',
      resolveDir: process.cwd(),
      contents: [
        "export {ground,traffic} from './packages/city-engine/src/liteGround'",
        "export {projection,home} from './packages/city-engine/src/liteProjection'",
        "export {districtCell} from './packages/city-engine/src/districtPaint'",
      ].join('\n'),
    },
    platform: 'browser',
    format: 'iife',
    bundle: true,
    globalName: 'groundCheck',
    write: false,
    alias: { '@marketverse/market-engine': './packages/market-engine/src/demo.ts' },
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const result = await page.evaluate(() => {
    type Check = Surface &
      typeof import('../packages/city-engine/src/liteGround') &
      typeof import('../packages/city-engine/src/districtPaint')
    const { home, projection, ground, traffic, districtCell } = (
      window as unknown as { groundCheck: Check }
    ).groundCheck
    const context = () => {
      const c = document.createElement('canvas')
      c.width = 275
      c.height = 436
      return c.getContext('2d', { willReadFrequently: true })!
    }
    const ctx = context()
    const touched = new Set<HTMLCanvasElement>()
    ctx.drawImage = new Proxy(ctx.drawImage, {
      apply(draw, self, args) {
        const img = args[0]
        if (img instanceof HTMLCanvasElement) touched.add(img)
        return Reflect.apply(draw, self, args)
      },
    })
    let last = new Set<HTMLCanvasElement>()
    const output = []
    const scenes = [
      ['US', false, 'clear', 1],
      ['HK', false, 'clear', 1],
      ['CN', false, 'clear', 1],
      ['CRYPTO', false, 'clear', 1],
      ['US', false, 'clear', 1],
      ['HK', true, 'clear', 1],
      ['CN', true, 'clear', 1],
      ['CN', true, 'snow', 1],
      ['US', true, 'snow', 1],
      ['US', true, 'snow', 7],
      ['CN', true, 'snow', 7],
      ['US', true, 'clear', 1],
    ] as const
    for (const [scene, day, weather, zoom] of scenes) {
      touched.clear()
      const p = {
        scene,
        day,
        weather,
        ensureFirstPaint: true,
        high: false,
        selected: 'sample',
        towers: [
          {
            id: 'sample',
            symbol: 'SAMPLE',
            kind: 'stock',
            market: 'US',
            industry: '金融',
            sector: '金融',
            x: 0,
            z: 0,
            width: 1.5,
            height: 2.1,
            activity: 0,
            change: 0,
          },
        ],
      } as unknown as Parameters<Surface['projection']>[2]
      const frame = projection(275, 436, p, { ...home(), zoom, y: 0 })
      const ref = context()
      ctx.clearRect(0, 0, 275, 436)
      ground(ctx, frame, [])
      ground(ref, frame, [])
      const sheets = [...touched]
      touched.clear()
      const now = traffic(ctx, frame, 2.5)
      const fresh = traffic(ref, frame, 2.5)
      const vehicles = [...touched]
      const district = sheets.find(
        (x) => x.width === 4 * districtCell && x.height === 2 * districtCell,
      )
      const trees = sheets.filter((x) => x.width === 64 && x.height === 73)
      const same = ctx.canvas.toDataURL() === ref.canvas.toDataURL()
      output.push({
        same,
        counts: JSON.stringify(now) === JSON.stringify(fresh),
        cars: vehicles.length,
        sharedCars: vehicles.filter((v) => last.has(v)).length,
        seen: !!district && trees.length > 0,
        shared: !!district && last.has(district),
        trees: trees.some((t) => last.has(t)),
        large: frame.scale > 90,
      })
      last = new Set([...sheets, ...vehicles])
    }
    return output
  })
  expect(result.map((r) => r.large)).toEqual([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
    false,
  ])
  const reuse = [false, true, true, true, true, false, true, false, true, false, true, false]
  expect(result.map((r) => r.shared)).toEqual(reuse)
  expect(result.map((r) => r.trees)).toEqual(reuse)
  for (const item of result) expect(item).toMatchObject({ same: true, seen: true, counts: true })
  for (const item of result.slice(1, 5)) expect(item.sharedCars).toBeGreaterThan(0)
  // The same models have different headlamp and brake glows at night.
  expect(result[5].cars).toBeGreaterThan(0)
  expect(result[5].sharedCars).toBe(0)
  expect(result[6].sharedCars).toBeGreaterThan(0)
  expect(result[7].sharedCars).toBe(result[7].cars)
})
