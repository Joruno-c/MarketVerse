import { describe, expect, it } from 'vitest'
import { viewfinder } from './photograph'

describe('摄影画幅', () => {
  it.each([
    [1600, 900, '9:16', 1920, 1080, 1920],
    [390, 844, '16:9', 2560, 2560, 1440],
    [980, 710, '1:1', 1920, 1920, 1920],
    [1400, 900, '3:2', 2560, 2560, 1707],
    [950, 1900, 'original', 1920, 960, 1920],
  ] as const)('在 %i × %i 的视口内居中裁切 %s', (w, h, ratio, edge, width, height) => {
    const box = viewfinder(w, h, ratio, edge)
    expect(box).toMatchObject({ width, height })
    expect(Math.min(box.x, box.y)).toBeCloseTo(0)
    expect(2 * box.x + box.w).toBeCloseTo(w)
    expect(2 * box.y + box.h).toBeCloseTo(h)
    expect(box.w / box.h).toBeCloseTo(width / height, 3)
  })
})
