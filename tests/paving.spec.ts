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
