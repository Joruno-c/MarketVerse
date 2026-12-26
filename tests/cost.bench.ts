import { test, expect } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { frameSample } from './helpers/frameSample'

// Keep profiling overhead out of strict samples and quick CI.
if (process.env.MARKETVERSE_TRACE_COST === '1')
  for (const renderer of ['cpu', 'webgl']) {
    test('500 栋聚焦分项采样 ' + renderer, async ({ page }) => {
      test.setTimeout(140000)
      await page.goto('/?renderer=' + renderer + '#growth')
      await page.getByTestId('size-500').click()
      const city = page.getByTestId('city')
      await expect(city).toHaveAttribute('data-renderer', renderer)
      await expect(city).toHaveAttribute('data-count', '500')
      await page.getByTestId('lab-pick').selectOption('250')
      await page.getByTitle('定位建筑').click()
      await expect(city).toHaveAttribute('data-other-opacity', '0.5')
      await expect(city).toHaveAttribute('data-settled', 'true', { timeout: 25000 })
      const point = await city.locator('canvas').evaluate((el) => {
        const r = el.getBoundingClientRect()
        for (const y of [0.52, 0.64, 0.43])
          for (const x of [0.47, 0.35, 0.55]) {
            const p = { x: Math.floor(r.left + x * r.width), y: Math.floor(r.top + y * r.height) }
            if (document.elementFromPoint(p.x, p.y) === el) return p
          }
        throw Error('无拖动区域')
      })
      if (renderer === 'webgl')
        await city.locator('canvas').evaluate((canvas) => {
          const gl = (canvas as HTMLCanvasElement).getContext('webgl2')!
          const totals = { depth: 0, equal: 0, other: 0 }
          let write = gl.getParameter(gl.COLOR_WRITEMASK)[0],
            func = gl.getParameter(gl.DEPTH_FUNC)
          for (const name of [
            'colorMask',
            'depthFunc',
            'drawElementsInstanced',
            'drawArraysInstanced',
          ] as const) {
            const original = gl[name].bind(gl)
            Object.defineProperty(gl, name, {
              configurable: true,
              value: new Proxy(original, {
                apply(target, self, args) {
                  if (name === 'colorMask') write = args[0]
                  else if (name === 'depthFunc') func = args[0]
                  else totals[!write ? 'depth' : func === gl.EQUAL ? 'equal' : 'other']++
                  return Reflect.apply(target, self, args)
                },
              }),
            })
          }
          Object.assign(canvas, { totals })
        })
      await page.mouse.move(point.x, point.y)
      await page.keyboard.down('Shift')
      await page.mouse.down()
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Profiler.enable')
      await cdp.send('Profiler.start')
      await city.evaluate(frameSample, { ...point, cpu: renderer === 'cpu', opacity: '0.5' })
      const { profile } = await cdp.send('Profiler.stop')
      await page.mouse.up()
      await page.keyboard.up('Shift')
      const parent = new Map<number, number>()
      const nodes = new Map(profile.nodes.map((n) => [n.id, n]))
      for (const n of profile.nodes) for (const child of n.children ?? []) parent.set(child, n.id)
      const groups: Record<string, number> = {}
      for (const id of profile.samples ?? []) {
        let group = '其他'
        let entry = nodes.get(id)
        while (entry) {
          const { functionName: name, url } = entry.callFrame
          if (name === '(idle)') {
            group = '空闲'
            break
          }
          if (/labels[.]tsx/.test(url)) {
            group = '标签'
            break
          }
          if (/liteFacades/.test(url)) {
            group = '轻量立面'
            break
          }
          if (/traffic|vehicle|pedestrian/i.test(name + ' ' + url)) {
            group = '街景'
            break
          }
          if (/buildings[.]ts/.test(url)) {
            group = '楼体批次'
            break
          }
          if (/renderBufferDirect|renderObject|drawElementsInstanced/.test(name)) {
            group = '绘制提交'
            break
          }
          entry = nodes.get(parent.get(entry.id) ?? -1)
        }
        groups[group] = (groups[group] ?? 0) + 1
      }
      const passes = await city
        .locator('canvas')
        .evaluate((el) => (el as HTMLCanvasElement & { totals?: Record<string, number> }).totals)
      mkdirSync('.cache/mv-next/profile', { recursive: true })
      writeFileSync(
        '.cache/mv-next/profile/' + renderer + '.json',
        JSON.stringify({ renderer, groups, passes }, null, 2),
      )
      expect(Object.keys(groups).length).toBeGreaterThan(1)
      if (passes) {
        expect(passes.depth).toBeGreaterThan(0)
        expect(passes.equal).toBeGreaterThan(0)
      }
    })
  }
