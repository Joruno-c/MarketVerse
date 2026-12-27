import { describe, expect, it } from 'vitest'
import { freeFrame } from './portrait'

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
})
describe('移动设备看单栋楼的可见空间', () => {
  it('以画布为原点，避开标题、镜头栏以及收起的行情卡', () => {
    const stage = box(9, 75, 320, 440)
    const title = box(19, 86, 300, 47)
    const panel = box(19, 386, 300, 116)
    const camera = box(85, 334, 120, 42)
    const view = freeFrame(stage, title, panel, camera)!
    expect(view.x).toBe(0.5)
    expect(view.width).toBe(1)
    expect(stage.top + (view.y - view.height / 2) * stage.height).toBeCloseTo(139)
    expect(stage.top + (view.y + view.height / 2) * stage.height).toBeCloseTo(328)
    const shifted = freeFrame(stage, title, box(19, 308, 300, 194), camera)!
    expect(stage.top + (shifted.y + shifted.height / 2) * stage.height).toBeCloseTo(302)
  })
  it('横屏时相机保持在右侧行情栏的左边', () => {
    const view = freeFrame(
      box(8, 46, 760, 310),
      box(20, 51, 367, 60),
      box(443, 54, 315, 293),
      box(94, 309, 212, 31),
    )!
    expect(view.x * 760).toBeCloseTo((443 - 8 - 8) / 2)
    expect(view.width * 760).toBeCloseTo(427)
    expect(view.height * 310).toBeCloseTo(186)
    expect(view.y * 310 + 46).toBeCloseTo(210)
  })
  it('布局还未就绪或键盘挤占空间时不更新取景框', () => {
    const stage = box(0, 0, 344, 400),
      title = box(0, 0, 300, 100),
      card = box(0, 300, 310, 90),
      camera = box(0, 250, 300, 40)
    expect(freeFrame(stage, title, card, box(0, 145, 100, 27))).toBeUndefined()
    expect(freeFrame(stage, title, box(0, 200, 310, 0), camera)).toBeUndefined()
    expect(freeFrame(box(0, 0, 0, 0), title, card, camera)).toBeUndefined()
  })
})
