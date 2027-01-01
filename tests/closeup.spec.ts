import { test, expect, type Locator } from '@playwright/test'

const raster = (el: Locator) =>
  el.evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    const shades = new Set<number>()
    let n = 0
    for (let i = 0; i < data.length; i += 4 * 31) {
      const color = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
      shades.add(color)
      n = (Math.imul(n, 31) + color) | 0
    }
    return { shades: shades.size, n }
  })

test('基座的入口牌可以单独关闭，转一周后图样稳定，明确关闭的偏好可带入特写', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 810 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  const study = page.getByTestId('building-study')
  await study.locator('summary').click()
  await study.getByRole('button', { name: '实景取材' }).click()
  const small = study.getByRole('img')
  await expect(small).toHaveAccessibleName(/三角天窗谷/)
  const open = study.getByRole('button', { name: '打开建筑特写' })
  await open.click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  const plate = view.getByTitle('显示楼体标识')
  const picture = view.getByRole('img')
  await view.getByRole('button', { name: '基座' }).click()
  await expect(picture).toHaveAccessibleName(/基座.*入口楼牌可见/)
  const marked = await raster(picture)
  await plate.click()
  await expect(picture).not.toHaveAccessibleName(/入口楼牌/)
  const clear = await raster(picture)
  expect(clear.n).not.toEqual(marked.n)
  await plate.click()
  await expect.poll(() => raster(picture)).toEqual(marked)
  for (let i = 0; i < 8; i++) await picture.press('ArrowRight')
  await expect(picture).toHaveAccessibleName(/已旋转 0 度/)
  await expect.poll(() => raster(picture)).toEqual(marked)
  await view.getByRole('button', { name: '关闭建筑特写' }).click()
  const badge = study.getByTitle('显示楼体标识')
  await badge.click()
  await badge.click()
  await open.click()
  await expect(plate).toHaveAttribute('aria-pressed', 'false')
  await view.getByRole('button', { name: '基座' }).click()
  await expect.poll(() => raster(picture)).toEqual(clear)
})

test('楼顶标识只改变左上角的像素，转动和切换昼夜均不遮住中央设备', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  const study = page.getByTestId('building-study')
  await study.locator('summary').click()
  await study.getByRole('button', { name: '实景取材' }).click()
  await study.getByRole('button', { name: '打开建筑特写' }).click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  const plate = view.getByTitle('显示楼体标识')
  const picture = view.getByRole('img')
  await view.getByRole('button', { name: '楼顶', exact: true }).click()
  await expect(plate).toHaveAttribute('aria-pressed', 'false')
  for (const night of [false, true]) {
    if (night) {
      await picture.press('ArrowRight')
      await view.getByTitle('切换到夜间模型').click()
      await expect(picture).toHaveAccessibleName(/夜间.*楼顶.*45 度/)
    }
    await expect(picture).not.toHaveAccessibleName(/标识可见/)
    const before = await raster(picture)
    const pixels = await picture.evaluateHandle((c: HTMLCanvasElement) =>
      c.getContext('2d')!.getImageData(0, 0, c.width, c.height),
    )
    await plate.click()
    await expect(picture).toHaveAccessibleName(/楼顶.*左上角标识可见/)
    await expect.poll(async () => (await raster(picture)).n).not.toEqual(before.n)
    const diff = await picture.evaluate((c: HTMLCanvasElement, old) => {
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
      let corner = 0,
        away = 0
      for (let i = 0; i < data.length; i += 4) {
        if (
          data[i] === old.data[i] &&
          data[i + 1] === old.data[i + 1] &&
          data[i + 2] === old.data[i + 2] &&
          data[i + 3] === old.data[i + 3]
        )
          continue
        if ((i / 4) % c.width < 112 && i / 4 < c.width * 112) corner++
        else away++
      }
      return { corner, away }
    }, pixels)
    await pixels.dispose()
    expect(diff.corner).toBeGreaterThan(1800)
    expect(diff.away).toBe(0)
    await plate.click()
    await expect.poll(() => raster(picture)).toEqual(before)
  }
})

test('特写从小图接续角度、楼牌和昼夜，四个镜头分别绘制，关闭后保持原样', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 840 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=webgl')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-ready', 'true')
  const study = page.getByTestId('building-study')
  await study.locator('summary').click()
  await study.getByRole('button', { name: '实景取材' }).click()
  await study.getByTitle('显示楼体标识').click()
  await study.getByTitle('切换到夜间模型').click()
  const small = study.getByRole('img')
  await small.press('ArrowRight')
  const entry = study.getByRole('button', { name: '打开建筑特写' })
  const old = await raster(small)
  const camera = await city.getAttribute('data-camera')
  await entry.click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  const picture = view.getByRole('img')
  await expect(picture).toHaveAccessibleName(/三角天窗谷.*夜间.*全貌.*45 度/)
  await expect(view.getByTitle('显示楼体标识')).toHaveAttribute('aria-pressed', 'true')
  const results = new Set<number>()
  for (const name of ['全貌', '楼顶', '基座', '俯看']) {
    await view.getByRole('button', { name, exact: true }).click()
    await expect(picture).toHaveAccessibleName(new RegExp(name))
    const shot = await raster(picture)
    expect(shot.shades).toBeGreaterThan(120)
    results.add(shot.n)
  }
  expect(results.size).toBe(4)
  await picture.press('Home')
  await expect(picture).toHaveAccessibleName(/全貌.* 0 度/)
  await view.getByRole('button', { name: '业务意象' }).click()
  await expect(picture).toHaveAccessibleName(/并行算芯塔/)
  await view.getByTitle('切换到日间模型').click()
  await picture.press('ArrowUp')
  await picture.press('ArrowLeft')
  await expect(picture).toHaveAccessibleName(/日间.*俯看.*315 度/)
  await page.keyboard.press('Escape')
  await expect(view).toHaveCount(0)
  await expect(entry).toBeFocused()
  expect(await raster(small)).toEqual(old)
  await expect(city).toHaveAttribute('data-camera', camera!)
  await expect(study.getByRole('checkbox', { name: '街区优先实景取材' })).not.toBeChecked()
})

test('手机向 Dottie 询问楼顶，特写可横竖切换，退出后邻楼仍半透明', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu#landmarks-US')
  const city = page.getByTestId('city')
  await page.getByTestId('landmark-list').getByRole('button', { name: /NVDA/ }).first().click()
  await page.getByRole('button', { name: '问 Dottie' }).click()
  const guide = page.getByRole('dialog', { name: 'Dottie · 街区向导' })
  const input = guide.getByLabel('向 Dottie 询问街区')
  const ask = async (text: string) => {
    await input.fill(text)
    await input.press('Enter')
  }
  await ask('请放大看测试企业的楼顶')
  await expect(guide).toContainText('还没找到匹配项')
  await ask('不要打开建筑特写')
  await expect(guide).toContainText('我会保留当前视角')
  await ask('怎么放大看楼顶？')
  await expect(guide).toContainText('NVDA · 建筑特写')
  await guide.getByRole('button', { name: '打开建筑图鉴' }).click()
  const entry = page.getByRole('button', { name: '打开建筑特写' })
  await expect(entry).toBeInViewport({ ratio: 0.99 })
  await entry.click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  for (const [width, height] of [
    [320, 568],
    [460, 320],
    [480, 320],
    [568, 320],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(view.getByRole('img')).toBeInViewport({ ratio: 0.98 })
    await expect(view.getByRole('group', { name: '特写镜头' })).toBeInViewport({ ratio: 0.98 })
    await expect(view.getByRole('button', { name: '关闭建筑特写' })).toBeInViewport({ ratio: 0.98 })
    await expect(view.getByRole('group', { name: '特写旋转和外观' })).toBeInViewport({
      ratio: 0.98,
    })
    if (height <= 390 && width >= 460) {
      const { modelEnd, controlStart, scroll } = await view.evaluate((el) => {
        const bar = el.querySelector<HTMLElement>('.study-controls')!
        return {
          modelEnd: el.querySelector('canvas.study-drag')!.getBoundingClientRect().right,
          controlStart: bar.getBoundingClientRect().left,
          scroll: bar.scrollWidth - bar.clientWidth,
        }
      })
      expect(modelEnd).toBeLessThanOrEqual(controlStart + 1)
      expect(scroll).toBeLessThanOrEqual(1)
    }
    expect(await view.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await view.getByRole('button', { name: '楼顶' }).click()
  await page.keyboard.press('Escape')
  await expect(view).toHaveCount(0)
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
})

for (const [market, symbol, title, angle] of [
  ['US', 'AAPL', '环园研发楼', '楼顶'],
  ['CN', '600519.SH', '赤水叠檐馆', '基座'],
  ['HK', '0700.HK', '滨海连廊双塔', '全貌'],
  ['US', 'GOOGL', '湾景光棚', '楼顶'],
  ['US', 'AMZN', '雨林温室', '全貌'],
  ['US', 'MSFT', '林间步桥园', '基座'],
  ['US', 'HSBC', '皇后大道悬楼', '全貌'],
  ['HK', '0005.HK', '悬挂银行大厦', '基座'],
  ['CN', '601318.SH', '鹏城金融尖塔', '楼顶'],
  ['HK', '2318.HK', '云端棱塔', '全貌'],
  ['CN', '601398.SH', '长安圆庭楼', '俯看'],
  ['HK', '1398.HK', '庭心石环楼', '基座'],
  ['US', 'BABA', '邻里通廊院', '楼顶'],
  ['HK', '9988.HK', '西溪邻里坊', '俯看'],
  ['US', 'TSLA', '沙漠光伏厂', '基座'],
  ['US', 'META', '红杉屋顶园', '俯看'],
  ['CN', '002594.SZ', '六角驱动环', '全貌'],
  ['HK', '1211.HK', '六翼绿庭', '楼顶'],
  ['HK', '3988.HK', '香江竹节塔', '全貌'],
  ['HK', '2388.HK', '花园道棱塔', '俯看'],
  ['HK', '1810.HK', '光盒实验楼', '基座'],
  ['CN', '300750.SZ', '瑞庆光伏厂', '楼顶'],
  ['HK', '0939.HK', '海旁光窗楼', '全貌'],
  ['CN', '601939.SH', '海滨光屏塔', '全貌'],
  ['HK', '0883.HK', '东城海庭楼', '俯看'],
  ['CN', '600938.SH', '海角中庭楼', '基座'],
  ['HK', '1288.HK', '干诺石廊', '基座'],
  ['CN', '601857.SH', '东环双院', '全貌'],
  ['HK', '0857.HK', '高门长廊', '俯看'],
  ['CN', '688825.SH', '交叠光庭', '全貌'],
  ['US', 'AVGO', '四角芯庭', '全貌'],
  ['US', 'TSM', '竹科晶圆带', '基座'],
  ['US', 'LLY', '阶梯研发塔', '俯看'],
  ['US', 'SPCX', '星港回收塔', '全貌'],
  ['US', 'ANT', '霍华德街新旧楼', '全貌'],
  ['US', 'BRK.A', '奥马哈石框楼', '俯看'],
  ['US', 'WMT', '林道木构院', '基座'],
  ['US', 'JPM', '公园大道阶塔', '楼顶'],
  ['CN', '601988.SH', '西单天光庭', '俯看'],
  ['CN', '600900.SH', '长江梯级电站', '全貌'],
  ['CN', '601628.SH', '双层光幕楼', '基座'],
  ['CN', '601138.SH', '龙华灯塔厂', '楼顶'],
  ['HK', '3750.HK', '图林根光能舱', '俯看'],
  ['HK', '3328.HK', '外滩石梳楼', '基座'],
  ['HK', '1299.HK', '山麓弧窗塔', '全貌'],
  ['HK', '2899.HK', '紫金侧帆楼', '楼顶'],
  ['US', 'XOM', '悬方能源厅', '全貌'],
  ['US', 'NVS', '莱茵光幕馆', '俯看'],
  ['US', 'GE', '皮布尔斯试车台', '楼顶'],
  ['US', 'ORCL', '湖岸数据园', '全貌'],
  ['US', 'KO', '冰晶展塔', '基座'],
  ['US', 'TM', '赤砖织机厂', '全貌'],
  ['CN', '600000.SH', '外滩穹顶银行', '全貌'],
  ['CN', '600150.SH', '江南长兴船坞', '俯看'],
  ['CN', '603993.SH', '三道庄阶矿', '基座'],
  ['CN', '000858.SZ', '酒都双柱楼', '全貌'],
  ['CN', '601998.SH', '钱塘菱窗楼', '楼顶'],
  ['CN', '688041.SH', '海淀双层窗', '全貌'],
  ['HK', '0388.HK', '中环交易庭', '俯看'],
  ['HK', '0267.HK', '京城尊塔', '楼顶'],
  ['HK', '2888.HK', '玫瑰石阶楼', '基座'],
  ['HK', '9633.HK', '千岛水源厂', '全貌'],
  ['HK', '0998.HK', '菱庭桥厦', '俯看'],
  ['HK', '9999.HK', '山间铰链楼', '全貌'],
  ['US', 'JCI', '格伦代尔日光庭', '俯看'],
  ['US', 'HLT', '芝加哥壁画厅', '基座'],
  ['CN', '600930.SH', '天山风光台', '全貌'],
  ['CN', '000768.SZ', '阎良机翼厅', '俯看'],
  ['CN', '002008.SZ', '宝安光刀台', '基座'],
  ['HK', '0916.HK', '如东潮间塔', '楼顶'],
  ['HK', '1060.HK', '朝阳露天剧场', '全貌'],
  ['HK', '2866.HK', '临港货箱栈', '俯看'],
] as const) {
  test(symbol + ' 的实景材质在横竖屏、昼夜和旋转后仍能复原', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?renderer=cpu#landmarks-' + market)
    const city = page.getByTestId('city')
    await expect(city).toHaveAttribute('data-ready', 'true')
    const search = page.getByLabel('搜索公司或排名')
    await search.fill(symbol)
    // BRK.B represents this issuer in the company ranking. Take the
    // explicit route to its other share class before inspecting BRK.A.
    if (symbol === 'BRK.A')
      await page.getByRole('button', { name: '按挂牌查看 BRK.A', exact: true }).click()
    await page
      .getByTestId('landmark-list')
      .getByRole('button')
      .filter({ hasText: symbol })
      .first()
      .click()
    const toggle = page.locator('.lm-toggle[aria-expanded="false"]')
    if (await toggle.isVisible()) await toggle.click()
    const site = page.getByRole('button', { name: '实景取材', exact: true })
    const open = page.getByRole('button', { name: '打开建筑特写', exact: true })
    await expect(open).toBeVisible()
    if (await site.last().isVisible()) await site.last().click()
    await open.click()
    const modal = page.getByRole('dialog', { name: symbol + ' · 建筑特写' })
    const picture = modal.getByRole('img')
    await expect(picture).toHaveAccessibleName(new RegExp(title))
    await modal.getByRole('button', { name: angle, exact: true }).click()
    const day = await raster(picture)
    expect(day.shades).toBeGreaterThan(160)
    await modal.getByTitle('切换到夜间模型').click()
    await expect.poll(async () => (await raster(picture)).n).not.toEqual(day.n)
    await page.setViewportSize({ width: 844, height: 390 })
    await picture.press('ArrowRight')
    await expect(picture).toHaveAccessibleName(/夜间.*45 度/)
    await expect(picture).toBeInViewport({ ratio: 0.98 })
    await picture.press('ArrowLeft')
    await page.setViewportSize({ width: 390, height: 844 })
    await modal.getByTitle('切换到日间模型').click()
    await expect.poll(() => raster(picture)).toEqual(day)
    await page.keyboard.press('Escape')
    await expect(modal).toHaveCount(0)
    await expect(search).toHaveValue(symbol)
    // The exact filter isolates one listing. No other building is faded.
    await expect(city).toHaveAttribute('data-count', '1')
    await expect(city).toHaveAttribute('data-other-opacity', '1')
    await expect(open).toBeFocused()
  })
}
