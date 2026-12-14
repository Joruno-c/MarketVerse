import { InstancedMesh, OrthographicCamera, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { building, surfaces } from './architecture'
import { createTowers } from './buildings'
import type { Tower } from './layout'

const sectors =
  '信息技术 通信服务 互联网 指数基金 金融 保险 医疗健康 能源 工业 公用事业 原材料 房地产 新能源 汽车 必选消费 可选消费 消费 主流资产 智能合约 去中心化金融 支付网络 扩容网络 跨链网络 链上数据 分布式存储 智能计算 社区代币 游戏世界 稳定币 现金'.split(
    ' ',
  )

function tower(sector: string, symbol = sector): Tower {
  return {
    id: symbol,
    symbol,
    sector,
    market: 'US',
    kind:
      sector === '现金'
        ? 'cash'
        : sector === '指数基金'
          ? 'etf'
          : sectors.indexOf(sector) >= 17
            ? 'crypto'
            : 'stock',
    x: 0,
    z: 0,
    height: 6,
    width: 2.2,
    change: 1.6,
    activity: 1,
  }
}

it('各行业近景轮廓各异，涨跌切换不改变结构', () => {
  const signatures = new Set<string>()
  for (const sector of sectors) {
    const t = tower(sector)
    const shape = (q: Tower) =>
      building(q, false, false, false).map((p) => [p.pos, p.round, p.yaw, p.profile])
    expect(shape(t)).toEqual(shape({ ...t, change: -4 }))
    signatures.add(JSON.stringify(shape(t)))
  }
  expect(signatures.size).toBe(sectors.length)
})

it('四类橱窗由资产类别决定', () => {
  const types = ['金融', '信息技术', '可选消费', '主流资产']
  const rows = types.map(
    (s) =>
      building(tower(s), false, false, false).find((p) => p.attr[0] === surfaces.lobby)?.attr[1],
  )
  expect(rows).toEqual([0, 1, 2, 3])
})

it('高低楼、简化远景均落地，天线除外的屋面准确抵达目标高度', () => {
  const cases = [
    ...sectors.map((s) => tower(s)),
    ...'AAPL NVDA AVGO MSFT EQIX 1810.HK GOOGL 0700.HK NFLX AMZN 600519.SH CAT KO 300750.SZ V 601318.SH AMT 0066.HK 600900.SH'
      .split(' ')
      .map((s) => tower('信息技术', s)),
    ...['BTC', 'ETH', 'SOL', 'XRP'].map((s) => tower('主流资产', s)),
  ]
  for (const t of cases)
    for (const height of [1.35, 11.9])
      for (const simple of [false, true]) {
        const parts = building({ ...t, height, level: 6 }, true, false, simple)
        const tops = parts.map(({ pos: [, y, , , h] }) => y + h / 2)
        expect(
          parts.every(
            ({ pos: [x, y, z, w, h, d], id, profile }) =>
              id === t.id &&
              (!profile || profile.every((s) => s > 0 && s <= 1)) &&
              Math.min(w, h, d) > 0 &&
              y >= h / 2 &&
              Math.abs(x) + w / 2 < 1.5 &&
              Math.abs(z) + d / 2 < 1.5,
          ),
        ).toBe(true)
        expect(Math.min(...parts.map(({ pos: [, y, , , h] }) => y - h / 2))).toBeCloseTo(0)
        expect(Math.max(...tops)).toBeLessThanOrEqual(height + 0.551)
        expect(tops.some((y) => Math.abs(y - height) < 1e-6)).toBe(true)
        expect(parts.length, t.symbol).toBeLessThanOrEqual(simple ? 6 : 24)
      }
})

it('同街区最多两批实例且每件构件可按资产 ID 拾取和缩放', () => {
  const towers = ['能源', '智能合约', '医疗健康'].map((s, x) => ({ ...tower(s), x }))
  const group = createTowers(towers, '', false, false, true, { x: 0, z: 0 }, false)
  const camera = new OrthographicCamera(-20, 20, 20, -20, 0.1, 80)
  camera.position.set(10, 20, 20)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  group.userData.load(camera)
  group.userData.load(camera)
  expect(group.children).toHaveLength(2)
  const ids = new Set<string>()
  for (const mesh of group.children) {
    expect(mesh).toBeInstanceOf(InstancedMesh)
    if (!(mesh instanceof InstancedMesh)) continue
    expect(mesh.userData.ids).toHaveLength(mesh.count)
    expect(mesh.geometry.getAttribute('section').count).toBe(mesh.count)
    for (let i = 0; i < mesh.count; i++) {
      ids.add(mesh.userData.ids[i])
      expect([...mesh.instanceMatrix.array.slice(i * 16 + 4, i * 16 + 7)]).toEqual([
        0,
        expect.any(Number),
        0,
      ])
    }
  }
  expect(ids).toEqual(new Set(towers.map((t) => t.id)))
})

it('同一科技板块的芯片楼、环形研发楼、云计算中心和双翼楼近远皆可区分', () => {
  for (const simple of [false, true]) {
    const shapes = ['NVDA', 'AAPL', 'MSFT', 'AVGO'].map((symbol) => {
      const target = tower('信息技术', symbol)
      const sketch = (reverse: boolean) =>
        building(target, false, reverse, simple).map(({ pos, profile, yaw, round }) => ({
          pos,
          profile,
          yaw,
          round,
        }))
      expect(sketch(true)).toEqual(sketch(false))
      return JSON.stringify(sketch(false))
    })
    expect(new Set(shapes)).toHaveLength(4)
  }
})

it('真实斜屋面可拾取，收分后露出的空隙不会挡住后排', () => {
  const target = tower('主流资产', 'ETH')
  const group = createTowers([target], '', false, false, true, { x: 0, z: 0 }, false)
  const camera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 50)
  camera.position.set(0, 4, 20)
  camera.lookAt(0, 4, 0)
  camera.updateMatrixWorld()
  group.userData.load(camera)
  const down = new Raycaster(new Vector3(0.53, 10, 0.1), new Vector3(0, -1, 0))
  const front = new Raycaster(new Vector3(0.73, 5.74, 5), new Vector3(0, 0, -1))
  const pick = () => down.intersectObject(group, true)[0]
  const hit = pick()
  expect(hit.object.userData.ids[hit.instanceId!]).toBe('ETH')
  expect(hit.point.y).toBeGreaterThan(4.8)
  expect(hit.point.y).toBeLessThan(5.7)
  expect(front.intersectObject(group, true)).toHaveLength(0)
  // Apply the same vertical scale and translation as a half-built tower.
  for (const mesh of group.children) {
    if (!(mesh instanceof InstancedMesh)) continue
    for (let i = 0; i < mesh.count; i++) {
      mesh.instanceMatrix.array[i * 16 + 5] *= 0.5
      mesh.instanceMatrix.array[i * 16 + 13] *= 0.5
    }
    mesh.computeBoundingSphere()
  }
  expect(pick().point.y).toBeCloseTo(hit.point.y * 0.5)
})
