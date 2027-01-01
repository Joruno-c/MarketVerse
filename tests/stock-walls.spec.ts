import { expect, test, type Locator } from '@playwright/test'

// Read the composited image. Reading a WebGL back buffer after presentation
// can return black and forcing preserveDrawingBuffer would change the app.
async function facade(canvas: Locator) {
  const png = await canvas.screenshot({ animations: 'disabled' })
  return canvas.evaluate(async (_, data) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + data
    await img.decode()
    const w = img.naturalWidth,
      h = img.naturalHeight
    const strip = document.createElement('canvas')
    strip.width = 52
    strip.height = 96
    const ctx = strip.getContext('2d')!
    ctx.drawImage(img, w * 0.45, h * 0.38, w * 0.1, h * 0.24, 0, 0, 52, 96)
    const bytes = ctx.getImageData(0, 0, 52, 96).data
    const colors = new Set<number>()
    const tone = []
    for (let i = 0; i < bytes.length; i += 4) {
      colors.add((bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2])
      tone.push((bytes[i] + bytes[i + 1] * 2 + bytes[i + 2]) / 4)
    }
    return { shades: colors.size, tone }
  }, png.toString('base64'))
}

for (const renderer of ['webgl', 'cpu']) {
  test(renderer + ' · 三地的窗带、立柱和框架可随镜头转到侧面，城市保持原挂牌', async ({ page }) => {
    test.setTimeout(120000)
    const issues: string[] = []
    page.on('pageerror', (e) => issues.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' && /webgl|shader|three|unhandled/i.test(m.text()))
        issues.push(m.text())
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1240, height: 810 })
    await page.goto('/?renderer=' + renderer + '#landmarks-US')
    const search = page.getByLabel('搜索公司或排名')
    const city = page.getByTestId('city')
    const issuer = page.locator('.lm-issuer small')
    for (const [market, symbol] of [
      ['美股', 'BRK.A'],
      ['美股', 'ABNB'],
      ['港股', '0939.HK'],
      ['A 股', '002050.SZ'],
      ['A 股', '300760.SZ'],
    ]) {
      await search.fill('')
      await page.getByRole('button', { name: market, exact: true }).click()
      await search.fill(symbol)
      if (symbol === 'BRK.A') await page.getByRole('button', { name: '按挂牌查看 BRK.A' }).click()
      await expect(issuer).toContainText(symbol)
      await expect(city).toHaveAttribute('data-renderer', renderer)
      await expect(city).toHaveAttribute('data-count', '1')
      await expect(city).toHaveAttribute('data-ready', 'true')
      await expect(city).toHaveAttribute('data-settled', 'true')
      const canvas = city.locator('canvas').first()
      const area = (await canvas.boundingBox())!
      const before = await facade(canvas)
      const camera = (await city.getAttribute('data-camera'))!
      const price = await page.locator('.lm-value').innerText()
      const x = area.x + area.width * 0.29,
        y = area.y + area.height * 0.55
      await page.keyboard.down('Shift')
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + area.width * 0.35, y, { steps: 5 })
      await page.mouse.up()
      await page.keyboard.up('Shift')
      await expect(city).not.toHaveAttribute('data-camera', camera)
      await expect(city).toHaveAttribute('data-settled', 'true')
      const after = await facade(canvas)
      expect(Math.min(before.shades, after.shades), symbol).toBeGreaterThan(40)
      const changed = after.tone.filter((t, i) => Math.abs(t - before.tone[i]) >= 8)
      expect(changed.length / after.tone.length, symbol).toBeGreaterThan(0.03)
      await expect(issuer).toContainText(symbol)
      await expect(page.locator('.lm-value')).toHaveText(price)
      await expect(city).toHaveAttribute('data-count', '1')
    }
    expect(issues).toEqual([])
  })
}
