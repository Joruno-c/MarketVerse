import { quotes } from '../../market-engine/src/demo'
import { storefront } from './architecture'
import { describe, it, expect } from 'vitest'
import type { CityProps } from './City'
import { home, projection, visible, hit } from './liteProjection'
import { orbitSample, reuseMiniature } from './liteMotion'
import { command, Navigation, zoom } from './liteControls'
import { pitch, marketLayout, type Tower } from './layout'
import { portraitProjection } from './landmarkView'
const tower: Tower = {
  id: 'A',
  symbol: 'A',
  market: 'US',
  kind: 'stock',
  sector: '工业',
  activity: 0,
  change: 1,
  x: 0,
  z: 0,
  height: 8,
  width: 2.1,
}
const p: CityProps = {
  towers: [tower],
  selected: 'A',
  onSelect: () => {},
  scene: 'US',
  day: false,
  reverse: false,
  high: true,
  reduced: false,
  labels: true,
  panel: false,
}
describe('轻量城市的镜头与拾取', () => {
  it('市值榜单独查看低楼时可读，高楼、楼牌和基座仍在画面内', () => {
    for (const [w, h] of [
      [320, 304],
      [390, 345],
      [740, 658],
      [1260, 690],
    ])
      for (const height of [2.72, 3.3, 5, 8, 12, 17]) {
        const props: CityProps = {
          ...p,
          capView: true,
          towers: [{ ...tower, height }],
          cameraAction: { action: 'inspect' },
        }
        const eye = home()
        command(eye, props, p)
        const view = projection(w, h, props, eye, false, w)
        const roof = view.project(0, height, 0).y
        const base = view.project(0, 0, 0).y
        if (height < 3.4) {
          expect(eye.zoom).toBeGreaterThan(3)
          expect(base - roof).toBeGreaterThan(h * 0.2)
        }
        expect(view.project(0, height + 0.8, 0).y).toBeGreaterThan(0)
        expect(base).toBeLessThan(h - 40)
        expect(view.project(0, height / 2, 0).x).toBeCloseTo(w / 2)
      }
  })
  it('单楼镜头与 WebGL 共用取景框，分辨率改变时楼顶、标识和基座保持在框内', () => {
    for (const [w, h, space] of [
      [320, 440, { x: 0.5, y: 0.33, width: 1, height: 0.38 }],
      [770, 310, { x: 0.28, y: 0.45, width: 0.56, height: 0.58 }],
      [390, 750, { x: 0.5, y: 0.38, width: 1, height: 0.52 }],
    ] as const)
      for (const height of [1.3, 5, 8, 15, 28]) {
        const props: CityProps = {
          ...p,
          capView: true,
          panel: true,
          towers: [{ ...tower, height }],
          soloPortrait: space,
          cameraAction: { action: 'inspect' },
        }
        const eye = home()
        command(eye, props, p)
        expect(eye.y).toBeCloseTo(height / 2)
        for (const ratio of [0.7, 1, 1.6, 3]) {
          const view = projection(w * ratio, h * ratio, props, eye, false, w)
          const slot = portraitProjection(space, w, h)!
          expect(view.scale / ratio).toBeCloseTo(slot.baseline * eye.zoom)
          const midpoint = view.project(0, height / 2, 0)
          expect(midpoint.x / ratio).toBeCloseTo(slot.cx)
          expect(midpoint.y / ratio).toBeCloseTo(slot.cy)
          expect(view.project(0, height + 0.8, 0).y / ratio).toBeGreaterThan(
            slot.cy - (space.height * h) / 2,
          )
          expect(view.project(0, 0, 0).y / ratio).toBeLessThan(slot.cy + (space.height * h) / 2)
        }
        eye.yaw += 0.55
        eye.zoom *= 1.1
        const manual = { ...eye }
        command(
          eye,
          {
            ...props,
            towers: [{ ...tower, height: height * 1.1 }],
            soloPortrait: { ...space, y: 0.41 },
          },
          props,
        )
        expect(eye).toEqual(manual)
      }
  })
  it('无效框退回原镜头，手机主动对焦仅调整孤立地块', () => {
    const space = { x: 0.5, y: 0.5, width: 1, height: 0.35 }
    for (const input of [
      undefined,
      { ...space, x: NaN },
      { ...space, height: 0 },
      { ...space, width: 1.25 },
    ]) {
      expect(portraitProjection(input, 320, 480)).toBeUndefined()
    }
    const eye = home()
    command(eye, { ...p, soloPortrait: space, cameraAction: { action: 'focus' } }, p)
    expect(eye.y).toBe(tower.height / 2)
    command(
      eye,
      {
        ...p,
        towers: [tower, { ...tower, id: 'B' }],
        soloPortrait: space,
        cameraAction: { action: 'focus' },
      },
      p,
    )
    expect(eye.y).toBeCloseTo(tower.height * 0.42)
  })
  it('短屏街区对焦避开报价和控制栏，价格和视口变动均不会重新夺取镜头', () => {
    const deskFrame = { x: 0.256, y: 0.49, width: 0.508, height: 0.45 }
    const w = 568,
      h = 186
    for (const height of [1.3, 4, 9, 13, 22, 36]) {
      const scene: CityProps = {
        ...p,
        panel: true,
        towers: [
          { ...tower, height, x: 4, z: 1 },
          { ...tower, id: 'B' },
        ],
        cameraAction: { action: 'focus' },
        deskFrame,
      }
      const eye = home()
      command(eye, scene, p)
      const center = portraitProjection(deskFrame, w, h)!
      for (const dpr of [0.75, 1, 1.5, 3]) {
        const view = projection(w * dpr, h * dpr, scene, eye, false, w)
        const point = (y: number) => view.project(4 * pitch, y, pitch)
        expect(point(height / 2).x / dpr).toBeCloseTo(center.cx)
        expect(point(height / 2).y / dpr).toBeCloseTo(center.cy)
        expect(point(0).y / dpr).toBeLessThan(center.cy + (h * deskFrame.height) / 2)
        expect(point(height + 0.8).y / dpr).toBeGreaterThan(center.cy - (h * deskFrame.height) / 2)
        expect(view.unproject(point(0).x, point(0).y).x).toBeCloseTo(4)
      }
      eye.yaw += 0.33
      eye.zoom *= 1.25
      const manual = { ...eye }
      command(
        eye,
        {
          ...scene,
          towers: scene.towers.map((t) => ({ ...t, height: t.height * 1.05 })),
          deskFrame: { ...deskFrame, width: 0.48 },
        },
        scene,
      )
      expect(eye).toEqual(manual)
    }
  })
  it('移动与旋转、侧栏和高像素比下仍能反查原地块', () => {
    for (const [width, height, css] of [
      [1280, 720, 1280],
      [780, 1688, 390],
      [2950, 1600, 1475],
    ]) {
      for (const yaw of [-0.72, 0, Math.PI / 2, 7.3])
        for (const tilt of [0.18, 0.66, 1.38]) {
          const f = projection(
            width,
            height,
            { ...p, panel: true },
            { ...home(), yaw, tilt, zoom: 0.44, x: 1, y: 5, z: -1 },
            true,
            css,
          )
          for (const [x, z] of [
            [-3, 5],
            [0, 0],
            [1, -1],
            [5, 4],
          ]) {
            const pt = f.project(x * pitch, 0, z * pitch)
            const back = f.unproject(pt.x, pt.y)
            expect(back.x).toBeCloseTo(x, 9)
            expect(back.z).toBeCloseTo(z, 9)
          }
        }
    }
  })
  it('有重叠时选最靠近相机的建筑，屏外建筑不处理', () => {
    const front = { ...tower, id: 'front', z: 1 },
      outside = { ...tower, id: 'out', x: 20 }
    const f = projection(
      1440,
      900,
      { ...p, towers: [front, tower, outside] },
      { ...home(), yaw: 0 },
    )
    const rows = visible(f)
    expect(rows.map((r) => r.t.id)).toEqual(['A', 'front'])
    const point = f.project(0, 2, 0)
    expect(hit(rows, point.x, point.y)?.id).toBe('front')
    expect(hit(rows, 0, 0)).toBeUndefined()
  })
  it('小楼投影只允许亚像素变化，转向或俯仰累计后必须更新', () => {
    const view = (yaw: number, tilt = 0.65) => projection(900, 540, p, { ...home(), yaw, tilt })
    const from = view(0)
    expect(reuseMiniature(from, view(0.02), 10, 1)).toBe(true)
    expect(reuseMiniature(from, view(0.12), 10, 1)).toBe(false)
    expect(reuseMiniature(from, view(0, 0.76), 10, 1)).toBe(false)
    expect(reuseMiniature(from, view(0, 0.7), 10, 2)).toBe(false)
    expect(reuseMiniature(from, view(0.01), 25, 1)).toBe(false)
    expect(reuseMiniature(from, from, 25, 1)).toBe(true)
    expect(reuseMiniature(from, view(2 * Math.PI - 0.01), 10, 1)).toBe(true)
  })
  it('镜头命令只应用一次，缩放有上下限', () => {
    const eye = home(),
      next = { ...p, cameraAction: { action: 'rotate' as const } }
    command(eye, next, p)
    const yaw = eye.yaw
    command(eye, next, next)
    expect(yaw).toBeCloseTo(home().yaw + Math.PI / 4)
    expect(eye.yaw).toBe(yaw)
    expect(zoom(-1)).toBeGreaterThan(0)
    expect(zoom(Infinity)).toBeLessThan(4)
    command(eye, { ...p, follow: { x: -2, z: 3, height: 9 } }, next)
    expect(eye.x).toBe(-2 * pitch)
    expect(eye.z).toBe(3 * pitch)
  })
  it('浏览器停顿超过 140 毫秒时也先呈现一次尚未绘制的镜头变化', () => {
    const nav = new Navigation()
    const canvas = new EventTarget() as HTMLCanvasElement
    const release = nav.bind(
      canvas,
      () => p,
      () => {},
    )
    const wheel = () => canvas.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: 64 }))
    wheel()
    expect(nav.consumeMotion(nav.movingUntil + 500)).toBe(true)
    expect(nav.consumeMotion(nav.movingUntil + 501)).toBe(false)
    wheel()
    expect(nav.consumeMotion(nav.movingUntil - 100)).toBe(true)
    expect(nav.consumeMotion(nav.movingUntil - 50)).toBe(true)
    expect(nav.consumeMotion(nav.movingUntil + 1)).toBe(false)
    release()
    wheel()
    expect(nav.consumeMotion(nav.movingUntil + 2)).toBe(false)
  })
  it('斜视时按同一方向上的投影误差复用小楼，整圈边界位移都小于一像素', () => {
    const view = (yaw: number, tilt: number) => projection(608, 342, p, { ...home(), yaw, tilt })
    const from = view(0, 0.8)
    // The largest horizontal and vertical errors occur at different points.
    expect(reuseMiniature(from, view(0.095, 0.8), 10, 1)).toBe(true)
    for (const yaw of [-2, 0, 1.31])
      for (const tilt of [0.36, 0.8, 1.23])
        for (const dy of [-0.12, -0.04, 0, 0.06, 0.11])
          for (const dt of [-0.08, -0.013, 0, 0.034, 0.09])
            for (const aspect of [0.75, 1, 1.4]) {
              const old = view(yaw, tilt)
              const next = view(yaw + dy, tilt + dt)
              const allowed = reuseMiniature(old, next, 10, aspect)
              let max = 0
              for (let i = 0; i < 360; i++) {
                const angle = yaw + (i * Math.PI) / 180
                const dx = Math.cos(angle) - Math.cos(angle + dy)
                const dz =
                  (old.up * Math.sin(angle) * next.run) / old.run - next.up * Math.sin(angle + dy)
                max = Math.max(max, 10 * Math.hypot(dx, dz * aspect))
              }
              if (allowed) expect(max).toBeLessThan(1)
              else expect(max).toBeGreaterThan(0.9999)
            }
  })
  it('旋转中的微缩楼采样遵守原有误差上限，近景、急转和静止时直接取当前角度', () => {
    const view = (yaw: number, tilt = 0.65) => projection(608, 342, p, { ...home(), yaw, tilt })
    const from = view(0)
    const next = view(0.02, 0.66)
    expect(orbitSample(undefined, next, 12, 1, 0.6)).toBe(next)
    expect(orbitSample(from, next, 18, 1, 0.6)).toBe(next)
    expect(orbitSample(next, next, 12, 1, 0.6)).toBe(next)
    const sharp = view(-0.91, 0.41)
    expect(orbitSample(from, sharp, 12, 1, 0.6)).toBe(sharp)
    expect(orbitSample(from, next, 12, 1, 0.6).sin).toBeGreaterThan(next.sin)
    for (const angle of [-3.14, -1, 0, 3.14])
      for (const half of [2, 9, 17])
        for (const tilt of [0.19, 0.65, 1.37])
          for (const aspect of [0.6, 1, 1.8]) {
            const current = view(angle, tilt)
            const sample = orbitSample(view(angle - 0.03, tilt - 0.006), current, half, aspect, 1)
            expect(reuseMiniature(sample, current, half, aspect)).toBe(true)
            expect(Math.hypot(sample.sin, sample.cos)).toBeCloseTo(1)
            expect(Math.hypot(sample.run, sample.up)).toBeCloseTo(1)
          }
  })
})

it('腾讯连廊可点，桥间留空，隐藏楼牌不会在双塔间留下命中区', () => {
  const tencent = marketLayout(quotes.filter((q) => q.symbol === '0700.HK'))[0]
  for (const height of [1.35, 4.6, 12])
    for (const far of [false, true]) {
      const t = { ...tencent, x: 0, z: 0, height, width: 2.76 }
      const testView = (hideMarks: boolean) =>
        projection(
          1280,
          720,
          { ...p, scene: 'HK', selected: far ? '' : t.id, towers: [t], hideMarks },
          { ...home(), yaw: 0, tilt: 0, zoom: far ? 0.35 : 1 },
        )
      const f = testView(true)
      const rows = visible(f)
      const floor = far ? 0 : storefront(t).floor
      for (const k of [0.17, 0.28, 0.45, 0.59, 0.74]) {
        const pos = f.project(0, floor + (height - floor) * k, 0)
        const expected = k === 0.28 || k === 0.59 ? undefined : t.id
        expect(hit(rows, pos.x, pos.y)?.id, JSON.stringify({ k, far, height })).toBe(expected)
      }
      if (height === 12 && !far) {
        const rear = { ...tower, z: -1, height }
        const overlap = visible(
          projection(1280, 720, { ...f.p, towers: [t, rear] }, { ...home(), yaw: 0, tilt: 0 }),
        )
        const gap = f.project(0, floor + (height - floor) * 0.59, 0)
        expect(hit(overlap, gap.x, gap.y)?.id).toBe(rear.id)
        const { roof, half } = rows[0]
        const y = roof.y + Math.min(half * 0.52, f.scale * 0.66)
        expect(hit(visible(testView(false)), roof.x, y)?.id).toBe(t.id)
        expect(hit(rows, roof.x, y)).toBeUndefined()
        expect(hit(visible(testView(false)), roof.x, y)?.id).toBe(t.id)
      }
    }
})
