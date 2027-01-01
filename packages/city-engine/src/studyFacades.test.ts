import { expect, it } from 'vitest'
import type { Brush } from './studyFinish'
import { hillside } from './studyCivic'
import { facadeRoof, facadeWall } from './studyFacades'

type Surface = NonNullable<ReturnType<typeof import('./studyFacades').facadeMaterial>>

// Record normalized coordinates, before any perspective projection or
// depth clip. Changes of angle or time of day may not move the building.
function draw(material: Surface, day: boolean, wide: number, height: number) {
  const geometry: number[][] = [],
    colors: string[] = []
  const at = (x: number, y: number) => ({ x, y })
  const stroke: Brush['stroke'] = (a, b, color, width) => {
    if (!Number.isFinite(width) || width <= 0) throw Error('无效线宽')
    geometry.push([a.x, a.y, b.x, b.y])
    colors.push(color)
  }
  const pen: Brush = {
    at,
    stroke,
    line(x, y, u, v, color, width = 1) {
      stroke(at(x, y), at(u, v), color, width)
    },
    rect(x, y, u, v, color) {
      geometry.push([x, y, u, v])
      colors.push(color)
    },
    fill(color, ...points) {
      geometry.push(points.flatMap(({ x, y }) => [x, y]))
      colors.push(color)
    },
  }
  const roof = facadeRoof(pen, material, day)
  if (material === 'hillsideCurve' || material === 'hillsideCrown')
    hillside(pen, day, 2, material === 'hillsideCrown')
  else if (!roof) facadeWall(pen, material, day, wide, height)
  return { geometry, colors, roof }
}

it('新立面和屋面贴在所属体块内，日夜色彩不同，轮廓不移位', () => {
  const all: Surface[] = [
    'nevadaArray',
    'nevadaHall',
    'nevadaDock',
    'hexPark',
    'miFin',
    'miBase',
    'bankBase',
    'mpkArray',
    'mpkPark',
    'mpkStairs',
    'miCube',
    'hexOffice',
    'bankPrism',
    'cellWall',
    'cellRoof',
    'cellVent',
    'harbourPanel',
    'harbourCore',
    'stoneReturn',
    'stonePortal',
    'labColumn',
    'fabDock',
    'launchDeck',
    'bowLobby',
    'harbourGlass',
    'pierLobby',
    'stoneBays',
    'stoneEntrance',
    'sandstone',
    'cableBridge',
    'bowGlass',
    'bowGarden',
    'labGardens',
    'labBraces',
    'fabCore',
    'fabHall',
    'fabWindows',
    'irvineFive',
    'irvineFour',
    'lillySteps',
    'lillyLobby',
    'catchTower',
    'howardTower',
    'howardBrick',
    'omahaShops',
    'omahaWindow',
    'omahaPiers',
    'bentonWood',
    'bentonGable',
    'boiseSeven',
    'boiseSpan',
    'icheonDock',
    'icheonClean',
    'missionTerrace',
    'missionPrism',
    'parkFan',
    'parkBrace',
    'austinOffice',
    'austinWalk',
    'brunswickWing',
    'brunswickWalk',
    'dongdanLobby',
    'dongdanCornice',
    'dongdanScreen',
    'mobileGlass',
    'mobileSteps',
    'xidanStone',
    'xidanGarden',
    'xidanTruss',
    'energyLace',
    'energyBridge',
    'bayTower',
    'baySpan',
    'pudongPanels',
    'pudongGlass',
    'pudongHall',
    'lifeGlazing',
    'lifeFins',
    'bundLobby',
    'bundPiers',
    'gorgesCrest',
    'gorgesSill',
    'gorgesHall',
    'gorgesDrop',
    'longhuaBays',
    'longhuaRibbon',
    'longhuaLine',
    'longhuaLink',
    'foshanPond',
    'foshanShade',
    'postalArcade',
    'postalTower',
    'zijinBand',
    'thuringiaBase',
    'thuringiaCells',
    'thuringiaSolar',
    'hillsideLobby',
    'hillsideCurve',
    'hillsideCrown',
    'zijinTower',
    'zijinSail',
  ]
  for (const m of all)
    for (const [w, h] of [
      [0.36, 4.1],
      [1.26, 4.1],
      [1.1, 1.9],
      [2.192, 3.346],
      [2.74, 5.98],
    ]) {
      const a = draw(m, true, w, h),
        b = draw(m, false, w, h)
      expect(a.geometry.length, m).toBeGreaterThan(3)
      expect(a.roof, m).toBe(
        [
          'nevadaArray',
          'mpkArray',
          'mpkPark',
          'cellRoof',
          'hexPark',
          'thuringiaSolar',
          'foshanPond',
        ].includes(m),
      )
      expect(a.colors, m).not.toEqual(b.colors)
      for (const image of [a, b]) {
        expect(
          image.geometry.flat().every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
          m,
        ).toBe(true)
        expect(
          image.colors.every((c) => /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(c)),
          m,
        ).toBe(true)
        expect(image.geometry.length, m).toBeLessThan(145)
      }
      expect(b.geometry.slice(0, a.geometry.length), m).toEqual(a.geometry)
      // The only extra primitives after dark are service lights along the arrays.
      expect(b.geometry.length - a.geometry.length, m).toBe(
        ['nevadaArray', 'mpkArray', 'cellRoof'].includes(m) ? 2 : 0,
      )
    }
})
it('六角形短边和长边都有六层窗带，改变视角不以投影像素重新分层', () => {
  for (const w of [0.362, 0.464, 1.244, 1.26]) {
    const result = draw('hexOffice', true, w, 4.1)
    expect(result.colors.filter((s) => s === '#23516b')).toHaveLength(6)
    expect(result.colors.filter((s) => s === '#cc4742')).toHaveLength(2)
  }
})
