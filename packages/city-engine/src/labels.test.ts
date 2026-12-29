import { expect, it, vi } from 'vitest'
import type { CityProps } from './City'
import { arrange, watchLabelPanel } from './labels'
import type { Tower } from './layout'
import { TowerMotion } from './towerMotion'

it('标签达到上限后停止遍历，换序、遮挡、收紧上限时正确隐藏旧标签', () => {
  const towers: Tower[] = Array.from({ length: 500 }, (_, x) => ({
    id: String(x),
    symbol: 'A',
    market: 'US',
    kind: 'stock',
    sector: '工业',
    x,
    z: 0,
    height: 4,
    width: 2.5,
    change: 0,
    activity: 1,
  }))
  const props: CityProps = {
    towers,
    scene: 'US',
    selected: '',
    onSelect: () => {},
    day: false,
    high: true,
    reverse: false,
    reduced: true,
    labels: true,
    panel: false,
  }
  const frame = new TowerMotion()
  frame.retarget(props.scene, towers, false, true)
  const buttons = towers.map(({ id }) => ({ id, style: { display: 'none' } }))
  const children = vi.fn(() => buttons)
  const layer = {
    get children() {
      return children()
    },
  }
  const root = { querySelector: () => layer } as unknown as HTMLElement
  const size = { width: 1280, height: 720 }
  const visible = () => buttons.filter((b) => b.style.display === 'flex')
  const position = (labelLimit: number, blocks: DOMRect[] = []) => {
    arrange(
      root,
      { ...props, labelLimit },
      towers,
      frame,
      size,
      (t) => ({ anchorX: 100 + t.x * 150, anchorY: 220 }),
      { bounds: { left: 0, top: 0 } as DOMRect, boxes: blocks },
    )
  }
  const [first, second, third] = buttons
  position(2)
  expect(children).toHaveBeenCalledTimes(2)
  expect(visible()).toEqual([first, second])
  buttons.unshift(buttons.splice(2, 1)[0])
  towers.unshift(towers.splice(2, 1)[0])
  position(1)
  expect(visible()).toEqual([third])
  position(1, [{ left: 360, right: 420, width: 60, top: 180, bottom: 230 } as DOMRect])
  expect(visible()).toEqual([first])
  position(0)
  expect(visible()).toHaveLength(0)
  // Keep the selected quote visible if a control only blocks its extra news line.
  const toggle = vi.fn()
  Object.assign(third, { toggleAttribute: toggle })
  props.selected = third.id
  props.labelNews = '财报记录'
  position(1)
  expect(toggle).toHaveBeenLastCalledWith('data-show-news', true)
  position(1, [{ left: 360, right: 420, width: 60, top: 140, bottom: 155 } as DOMRect])
  expect(toggle).toHaveBeenLastCalledWith('data-show-news', false)
  expect(visible()).toEqual([third])
})

it('屋顶被筛选区挡住时把选中报价挪到楼旁，避免碰到详情、VWAP 和画面之外的楼', () => {
  const selected: Tower = {
    id: 'a',
    symbol: 'NVDA',
    market: 'US',
    kind: 'stock',
    sector: '电子',
    x: 0,
    z: 0,
    height: 10,
    width: 2.5,
    change: 1,
    activity: 1,
  }
  const towers = [selected]
  const props: CityProps = {
    towers,
    scene: 'US',
    selected: 'a',
    onSelect: () => {},
    day: false,
    high: true,
    reverse: false,
    reduced: true,
    labels: true,
    panel: true,
    quotes: [{} as NonNullable<CityProps['quotes']>[number]],
  }
  const frame = new TowerMotion()
  frame.retarget(props.scene, towers, false, true)
  const style = {
    display: 'none',
    getPropertyValue: vi.fn(),
    setProperty: vi.fn(),
    removeProperty: vi.fn(),
  }
  const button = { dataset: {} as Record<string, string>, style }
  const layer = { children: [button] }
  const root = { querySelector: () => layer } as unknown as HTMLElement
  const place = (x: number, y: number, boxes: DOMRect[], withQuotes = true) => {
    arrange(
      root,
      { ...props, quotes: withQuotes ? props.quotes : undefined },
      towers,
      frame,
      { width: 390, height: 610 },
      (_, h) => ({ anchorX: x, anchorY: y + 16 * (10 - h - 1.52) }),
      { bounds: { left: 32, top: 74 } as DOMRect, boxes },
    )
  }
  const blocker = (left: number, right: number, top: number, bottom: number) =>
    ({
      left: left + 32,
      right: right + 32,
      width: right - left,
      top: top + 74,
      bottom: bottom + 74,
    }) as DOMRect
  const toolbar = blocker(0, 390, 0, 130)
  place(195, 132, [toolbar])
  expect(button.dataset.edge).toBe('right')
  expect(style.display).toBe('flex')
  const left = blocker(4, 150, 130, 600)
  place(195, 132, [toolbar, left])
  expect(button.dataset.edge).toBe('left')
  expect(style.setProperty).toHaveBeenCalledWith('--facade', expect.stringMatching(/^\d+px$/))
  place(195, 132, [toolbar, left, blocker(245, 390, 130, 600)])
  expect(style.display).toBe('none')
  place(195, 132, [toolbar], false)
  expect(style.display).toBe('none')
  place(195, 230, [])
  expect(button.dataset.edge).toBeUndefined()
  expect(style.removeProperty).toHaveBeenCalledWith('--facade')
  expect(style.display).toBe('flex')
  for (const x of [-20, 410]) {
    place(x, 132, [toolbar])
    expect(style.display).toBe('none')
  }
  place(195, -190, [])
  expect(style.display).toBe('none')
})

it('调试面板变高或收起时通知标签重新排版，退出城市后停止监听', () => {
  const panel = { name: '.lab-panel' }
  const toggle = { name: '.lm-toggle' }
  const root = {
    parentElement: {
      querySelectorAll: (s: string) =>
        [panel, toggle].filter((el) => s.split(',').includes(el.name)),
    },
  } as unknown as HTMLElement
  const observe = vi.fn(),
    disconnect = vi.fn(),
    refresh = vi.fn()
  let resize = () => {}
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resize = cb
      }
      observe = observe
      disconnect = disconnect
    },
  )
  try {
    const stop = watchLabelPanel(root, refresh)
    expect(observe).toHaveBeenCalledWith(panel)
    expect(observe).toHaveBeenCalledWith(toggle)
    resize()
    resize()
    expect(refresh).toHaveBeenCalledTimes(2)
    stop?.()
    expect(disconnect).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})
