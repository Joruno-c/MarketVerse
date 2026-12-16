import { expect, it } from 'vitest'
import { stockThemes, type StockTheme } from './stockThemes'
import { themeIcon } from './themeIcon'
import { topCompanies } from './topCompanies'

const topics = Object.keys(stockThemes) as StockTheme[]

it('业务图标在无浏览器环境也能生成，每种主题使用独立、闭合的 24 单位路径', () => {
  const shapes = new Set<string>()
  const commands: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, A: 7, Z: 0 }
  for (const topic of topics) {
    const { path } = themeIcon(topic, 0)
    shapes.add(path)
    expect(path, topic).toMatch(/^M[MLHVQCAZ0-9. ]*Z$/)
    for (const segment of path.match(/[A-Z][^A-Z]*/g)!) {
      const values =
        segment
          .slice(1)
          .match(/[\d.]+/g)
          ?.map(Number) ?? []
      expect(values.length, topic).toBe(commands[segment[0]])
      expect(
        values.every((n) => n >= 0 && n <= 24),
        topic,
      ).toBe(true)
    }
    expect(path.split('M').length).toBe(path.split('Z').length)
  }
  expect(shapes.size).toBe(topics.length)
})

function luminance(hex: string) {
  const linear = hex
    .slice(1)
    .match(/../g)!
    .map((byte) => {
      const v = Number.parseInt(byte, 16) / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

it('完整公司表的主题图标与配色稳定，图形与底色对比度至少 4.5 比 1', () => {
  const palettes = new Set<string>()
  for (const [, , theme, variant] of topCompanies) {
    const icon = themeIcon(theme, variant)
    expect(themeIcon(theme, variant)).toEqual(icon)
    expect(icon.path).toEqual(themeIcon(theme, 0).path)
    const { background, ink } = icon
    if (palettes.has(background + ink)) continue
    palettes.add(background + ink)
    for (const color of [background, ink]) expect(color).toMatch(/^#[0-9a-f]{6}$/i)
    const ratio = (luminance(background) + 0.05) / (luminance(ink) + 0.05)
    expect(Math.max(ratio, 1 / ratio)).toBeGreaterThanOrEqual(4.5)
  }
  expect(palettes.size).toBeGreaterThanOrEqual(12)
})
