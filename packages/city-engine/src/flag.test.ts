import { expect, it } from 'vitest'
import { flagLayout } from './flag'

const leftPane = { x: 113 / 480, y: 0.5, width: 226 / 480, height: 0.5 }
it('横屏 VWAP 只使用报价卡左侧，优先保留常规间距，靠右时反向', () => {
  expect(flagLayout(113, 92, 14, 62, 480, 184, leftPane)).toEqual({ flip: false, edge: 158 })
  expect(flagLayout(190, 92, 14, 62, 480, 184, leftPane)).toEqual({ flip: true, edge: 122 })
  expect(flagLayout(74, 92, 14, 62, 480, 184, leftPane)).toEqual({ flip: false, edge: 142 })
  expect(flagLayout(113, 92, 14, 62, 480, 184)).toEqual({ flip: false, edge: 181 })
})
it('标记越过标题、控制栏或贴住楼体时只留金线，平移出屏后不悬挂标签', () => {
  for (const [x, y, radius, width] of [
    [113, 54, 14, 62],
    [113, 129, 14, 62],
    [113, 92, 48, 62],
    [113, 92, 14, 104],
    [-3, 92, 14, 62],
    [227, 92, 14, 62],
  ]) {
    expect(flagLayout(x, y, radius, width, 480, 184, leftPane)).toBeUndefined()
  }
  expect(flagLayout(990, 160, 28, 104, 1000, 580)).toEqual({ flip: true, edge: 922 })
})
it('每个可见标记和引线都留在视区内，即使横屏只剩不到半屏宽', () => {
  for (const w of [480, 568, 740, 844, 1320]) {
    for (const x of Array.from({ length: Math.floor(w / 11) + 1 }, (_, i) => 11 * i)) {
      for (const width of [62, 104]) {
        const flag = flagLayout(x, 92, 14, width, w, 184, leftPane)
        if (!flag) continue
        const left = flag.edge - (flag.flip ? width : 16)
        const right = flag.edge + (flag.flip ? 16 : width)
        expect(left).toBeGreaterThanOrEqual(0)
        expect(right).toBeLessThanOrEqual((w * 226) / 480)
      }
    }
  }
})
