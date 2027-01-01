import { readFileSync } from 'node:fs'
import { matchesInstrument } from '@marketverse/shared'
import { beforeAll, expect, it } from 'vitest'
import { prepareStudyModels } from './studyModels'
import { studyEye } from './modelStudy'
import { plaquePlane } from './studyPlaza'
import { studyMaterial, surfacePoint } from './studyFinish'
import { projection } from './liteProjection'
import type { CityProps } from './City'
import { building, courtyardRatio, curveFlag, surfaces, type Piece } from './architecture'
import { companyDesign, companyPlan, modelTitle, streetArchitecture } from './companyDesign'
import { capDimensions, type Tower } from './layout'
import { stockFeatures, stockParameters, stockThemes } from './stockThemes'
import { topCompanies, type LandmarkRow } from './topCompanies'
import { landmarkRow, listingVenue } from './landmarkIndex'
import { isSitePlan, newSites } from './sites'
import { isSecondSitePlan, secondSite } from './secondSites'
import { modelKey } from './towerMotion'

beforeAll(prepareStudyModels)

it('三地六十个挂牌的侧窗和百叶只贴在指定方向，随楼高和行情改变仍保留原始材质', () => {
  const plans = [
    ['BRK.A', false, 'sideFrame'],
    ['ABNB', true, 'frontFrame'],
    ['1113.HK', true, 'sideFrame'],
    ['002050.SZ', true, 'sideFin'],
    ['0857.HK', true, 'sidePier'],
    ['MCD', true, 'sideBand'],
    ['BRK.B', false, 'sideBand'],
    ['MRSH', true, 'sidePier'],
    ['601939.SH', false, 'sideBand'],
    ['SHEL', false, 'sideFrame'],
    ['CVNA', true, 'sideBand'],
    ['3759.HK', true, 'frontFrame'],
    ['300760.SZ', true, 'sidePier'],
    ['0939.HK', true, 'sideBand'],
    ['600060.SH', true, 'frontFin'],
    ['MUFG', true, 'sideBand'],
    ['ITUB', true, 'sideFrame'],
    ['BNY', true, 'frontFrame'],
    ['SU', true, 'sideBand'],
    ['CCEP', true, 'sideFin'],
    ['ROST', true, 'sideBand'],
    ['VMRK', true, 'sidePier'],
    ['2636.HK', true, 'frontBand'],
    ['6690.HK', true, 'sideBand'],
    ['2698.HK', true, 'sideFin'],
    ['SKHY', true, 'sideBand'],
    ['1288.HK', true, 'sideFrame'],
    ['3320.HK', true, 'sideFrame'],
    ['2681.HK', true, 'frontFin'],
    ['JNJ', true, 'sideBand'],
    ['9889.HK', true, 'sideBand'],
    ['6178.HK', true, 'sidePier'],
    ['002371.SZ', true, 'sideFin'],
    ['300454.SZ', true, 'sidePier'],
    ['2386.HK', true, 'frontFin'],
    ['MFC', true, 'sidePier'],
    ['ADP', true, 'sideBand'],
    ['688111.SH', true, 'frontFrame'],
    ['LYG', true, 'frontFrame'],
    ['1810.HK', true, 'sideBand'],
    ['0683.HK', true, 'frontBand'],
    ['300014.SZ', true, 'frontFin'],
    ['0358.HK', true, 'sideFin'],
    ['CMI', true, 'sideFrame'],
    ['2607.HK', true, 'sideFin'],
    ['EBAY', true, 'sidePier'],
    ['688801.SH', true, 'sideBand'],
    ['000938.SZ', true, 'sideFin'],
    ['TDG', true, 'sideFin'],
    ['OKE', true, 'sideFrame', 'frontFrame'],
    ['BDX', true, 'frontBand'],
    ['0023.HK', true, 'sideFrame'],
    ['BLK', false, 'sideFrame'],
    ['SPGI', true, 'frontBand'],
    ['001399.SZ', true, 'frontFin'],
    ['2038.HK', true, 'frontFin'],
    ['MRK', true, 'frontBand'],
    ['MU', true, 'sideBand'],
    ['ANET', true, 'sideFin'],
    ['001309.SZ', true, 'sideFin'],
  ] as const
  expect(new Set(plans.map(([symbol]) => symbol)).size).toBe(60)
  for (const [symbol, siteStudy, ...expected] of plans) {
    const row = topCompanies.find((c) => c[0] === symbol)!
    const stock = { ...listing(row), siteStudy }
    for (const simple of [false, true]) {
      const walls = (t: Tower) => building(t, false, false, simple).filter((p) => p.panel)
      const a = walls(stock)
      if (!simple) expect(new Set(a.map((p) => p.panel)), symbol).toEqual(new Set(expected))
      for (const p of a) {
        expect(p.round).toBe(false)
        expect(p.profile).toBeUndefined()
        expect(p.mount).toBe('body')
        expect([surfaces.solid, surfaces.enamel]).toContain(p.attr[0])
        expect(p.paint).toBeUndefined()
      }
      for (const height of [2.25, 16]) {
        const b = walls({ ...stock, activity: 1.96, change: -2.7, height })
        expect(
          b.map((p) => p.panel),
          symbol,
        ).toEqual(a.map((p) => p.panel))
      }
    }
    const other = { ...stock, id: 'ETF:fund:' + symbol + ':USD', kind: 'etf' as const }
    expect(building(other, false, false, false).some((p) => p.panel)).toBe(false)
  }
})

function listing([symbol, exchange, , , , , name, , kind]: LandmarkRow): Tower {
  const market =
    exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
  const currency = { HK: 'HKD', CN: 'CNY', US: 'USD' }[market]
  const id = [exchange, kind, symbol.replaceAll('$', '_'), currency].join(':')
  // Read-only assets retain their full ID when the world map uses the
  // stock drawing class. Rendering must not turn them into stock listings.
  return {
    id,
    symbol,
    name,
    market,
    kind: 'stock',
    sector: '',
    x: 0,
    z: 0,
    height: 4.6,
    width: 2.76,
    activity: 0,
    change: 0,
  }
}

it('特写装饰固定到建筑表面，另一种造型与同名挂牌不借用细节', () => {
  const expected = [
    ['NVDA', true, ['triangles', 'deck']],
    ['600519.SH', true, ['timber', 'tiles', 'lacquer', 'panel', 'court']],
    ['AAPL', false, ['canopy', 'garden', 'pool', 'campus']],
    ['0700.HK', false, ['copper']],
    ['GOOG', false, ['scales']],
    ['GOOGL', false, ['scales']],
    ['AMZN', false, ['sphere']],
    ['MSFT', true, ['boardwalk', 'porch']],
    ['0005.HK', false, ['column', 'sling']],
    ['HSBC', false, ['column', 'sling', 'mast']],
    ['601318.SH', false, ['ribs', 'crown']],
    ['2318.HK', false, ['ribs', 'crown']],
    ['601398.SH', true, ['portico', 'drum', 'oculus']],
    ['1398.HK', true, ['portico', 'drum', 'oculus']],
    ['9988.HK', true, ['arcade', 'grove']],
    ['BABA', true, ['arcade', 'grove']],
    ['TSLA', true, ['nevadaArray', 'nevadaHall', 'nevadaDock']],
    ['META', true, ['mpkArray', 'mpkPark', 'mpkStairs']],
    ['2388.HK', false, ['bankPrism', 'bankBase']],
    ['3988.HK', false, ['bankPrism', 'bankBase']],
    ['002594.SZ', true, ['hexOffice']],
    ['1211.HK', true, ['hexOffice', 'hexPark']],
    ['1810.HK', true, ['miCube', 'miBase', 'miFin']],
    ['300750.SZ', true, ['cellWall', 'cellVent', 'cellRoof']],
    ['0939.HK', true, ['harbourPanel', 'harbourGlass', 'pierLobby', 'harbourCore']],
    ['601939.SH', false, ['harbourPanel', 'harbourGlass', 'harbourCore']],
    ['0883.HK', false, ['bowGlass', 'bowGarden', 'bowLobby']],
    ['600938.SH', true, ['bowGlass', 'bowGarden']],
    ['1288.HK', true, ['stoneBays', 'stoneEntrance', 'stoneReturn', 'stonePortal']],
    ['601857.SH', true, ['sandstone', 'cableBridge']],
    ['0857.HK', true, ['sandstone', 'cableBridge']],
    ['688825.SH', true, ['labGardens', 'labBraces', 'labColumn']],
    ['AVGO', true, ['irvineFive', 'irvineFour']],
    ['TSM', true, ['fabCore', 'fabHall', 'fabWindows', 'fabDock']],
    ['LLY', true, ['lillySteps', 'lillyLobby']],
    ['SPCX', false, ['catchTower', 'launchDeck']],
    ['ANT', true, ['howardTower', 'howardBrick']],
    ['BRK.B', false, ['omahaShops', 'omahaWindow']],
    ['BRK.A', false, ['omahaShops', 'omahaPiers']],
    ['WMT', true, ['bentonWood', 'bentonGable']],
    ['MU', true, ['boiseSeven', 'boiseSpan']],
    ['SKHY', true, ['icheonDock', 'icheonClean']],
    ['V', true, ['missionTerrace', 'missionPrism']],
    ['JPM', false, ['parkFan', 'parkBrace']],
    ['AMD', false, ['austinOffice', 'austinWalk']],
    ['JNJ', true, ['brunswickWing', 'brunswickWalk']],
    ['601288.SH', true, ['dongdanLobby', 'dongdanCornice', 'dongdanScreen']],
    ['600941.SH', true, ['mobileGlass', 'mobileSteps']],
    ['601988.SH', false, ['xidanStone', 'xidanGarden', 'xidanTruss']],
    ['601088.SH', true, ['energyLace', 'energyBridge']],
    ['600036.SH', true, ['bayTower', 'baySpan']],
    ['688981.SH', true, ['pudongPanels', 'pudongGlass', 'pudongHall']],
    ['601628.SH', false, ['lifeGlazing', 'lifeFins']],
    ['601328.SH', false, ['bundLobby', 'bundPiers']],
    ['600900.SH', false, ['gorgesCrest', 'gorgesSill', 'gorgesHall', 'gorgesDrop']],
    ['601138.SH', true, ['longhuaBays', 'longhuaRibbon', 'longhuaLine', 'longhuaLink']],
    ['000333.SZ', true, ['foshanPond', 'foshanShade']],
    ['601658.SH', true, ['postalArcade', 'postalTower']],
    ['601899.SH', true, ['zijinBand']],
    ['0941.HK', true, ['mobileGlass', 'mobileSteps']],
    ['3750.HK', true, ['thuringiaBase', 'thuringiaCells', 'thuringiaSolar']],
    ['3968.HK', true, ['bayTower', 'baySpan']],
    ['1088.HK', true, ['energyLace', 'energyBridge']],
    ['0300.HK', true, ['foshanPond', 'foshanShade']],
    ['3328.HK', false, ['bundLobby', 'bundPiers']],
    ['1299.HK', false, ['hillsideLobby', 'hillsideCurve', 'hillsideCrown']],
    ['2899.HK', true, ['zijinTower', 'zijinSail']],
    ['1658.HK', true, ['postalArcade', 'postalTower']],
    ['2628.HK', true, ['lifeGlazing', 'lifeFins']],
    ['0981.HK', true, ['pudongPanels', 'pudongGlass']],
    ['XOM', false, ['houstonVeil', 'houstonPool']],
    ['MA', false, ['purchaseEaves', 'purchaseEntry']],
    ['ABBV', true, ['bayLabHall', 'bayLabWing']],
    ['ASML', true, ['veldhovenForum', 'veldhovenLab']],
    ['CSCO', true, ['sanJoseSlab', 'sanJoseLobby']],
    ['COST', true, ['issaquahWing', 'issaquahSky', 'issaquahLink']],
    ['PLTR', true, ['blakeBrick', 'blakeSteel']],
    ['KO', true, ['atlantaIce', 'atlantaGlass', 'atlantaEntrance']],
    ['PG', true, ['ohioColumns', 'ohioHip']],
    ['CVX', true, ['louisianaGlazing', 'louisianaWalk']],
    ['PANW', true, ['santaClaraWings', 'santaClaraCourt']],
    ['GE', true, ['peeblesRig', 'peeblesIntake', 'peeblesDeck']],
    ['ORCL', false, ['redwoodLakes', 'redwoodRim']],
    ['MRK', true, ['rahwayCells', 'rahwayLab']],
    ['HD', true, ['atlantaDepot', 'atlantaPorch']],
    ['BAC', true, ['bryantFold', 'bryantHall']],
    ['UNH', true, ['edenCore', 'edenWings']],
    ['NVS', false, ['baselMesh', 'baselGlass', 'baselBase']],
    ['PM', true, ['neuchatelCourt', 'neuchatelCanopy']],
    ['AZN', true, ['cambridgeAtrium', 'cambridgeSaw', 'cambridgeAccess']],
    ['INTC', false, ['noyceGlass', 'noyceDie']],
    ['RTX', true, ['hartfordWing', 'hartfordAwning']],
    ['SHEL', false, ['thamesStone', 'thamesArcade']],
    ['IBM', false, ['yorktownCurve']],
    ['AMGN', true, ['oaksOffice', 'oaksForum']],
    ['MS', false, ['broadwayFin', 'broadwayTicker']],
    ['TMO', true, ['walthamFrame', 'walthamTruss']],
    ['TM', false, ['nagoyaLoom', 'nagoyaBelfry', 'nagoyaGround']],
    ['RY', false, ['torontoGold', 'torontoArcade']],
    ['600028.SH', true, ['chaoyangTower', 'chaoyangHall']],
    ['601728.SH', true, ['beijingDispatch', 'beijingRelays']],
    ['688256.SH', true, ['zhizhenWindows', 'zhizhenStrip']],
    ['300308.SZ', true, ['suzhouOptics', 'suzhouFibre']],
    ['601998.SH', false, ['qianjiangFold', 'qianjiangGate']],
    ['603259.SH', true, ['middletownLabs', 'middletownPress']],
    ['688041.SH', true, ['zhongguancunCore', 'zhongguancunLobby']],
    ['688235.SH', true, ['hopewellTrees', 'hopewellArray']],
    ['601166.SH', true, ['minRiverOffice', 'minRiverBank']],
    ['002371.SZ', true, ['yizhuangHall', 'yizhuangLights']],
    ['600030.SH', true, ['shenzhenOffice', 'shenzhenHotel']],
    ['688347.SH', true, ['jinqiaoRoof', 'jinqiaoWafer']],
    ['002475.SZ', true, ['kunshanWorks', 'kunshanFoyer']],
    ['600000.SH', false, ['bundStone', 'bundRotunda', 'bundCopper']],
    ['002415.SZ', true, ['hangzhouLabs', 'hangzhouLink']],
    ['600276.SH', true, ['pudongFins', 'pudongLobby']],
    ['601319.SH', true, ['jianguomenGlass', 'jianguomenHall']],
    ['688836.SH', true, ['valleyStudio', 'valleyShowroom']],
    ['601601.SH', true, ['xintiandiTop', 'xintiandiWing']],
    ['000858.SZ', true, ['yibinOffice', 'yibinDrums']],
    ['300059.SZ', true, ['shanghaiCourt', 'shanghaiShops']],
    ['601225.SH', true, ['xianResearch', 'xianBench']],
    ['300502.SZ', true, ['chengduOptic', 'chengduLink']],
    ['688820.SH', true, ['jiangyinCore', 'jiangyinService']],
    ['600150.SH', true, ['jiangnanYard', 'jiangnanGantry']],
    ['603993.SH', true, ['luanchuanCab', 'luanchuanCabTop', 'luanchuanShelf']],
    ['601211.SH', true, ['bohuaSteps', 'bohuaSky']],
    ['601919.SH', true, ['hongkouBow', 'hongkouDeck']],
    ['3308.HK', true, ['opticsRow', 'opticsPassage']],
    ['2359.HK', true, ['delawareGallery', 'delawareLabs']],
    ['9999.HK', true, ['tianheCases', 'tianheBridge', 'tianheBerm']],
    ['9633.HK', true, ['qiandaoHall', 'qiandaoWater', 'qiandaoIntake', 'qiandaoShed']],
    ['0386.HK', true, ['sinopecSplit', 'sinopecPlant']],
    ['0945.HK', false, ['kwunTongBay', 'kwunTongHarbour']],
    ['0388.HK', true, ['exchangeTowers', 'exchangeHall', 'exchangeLight', 'exchangeArcade']],
    ['0998.HK', false, ['qianjiangBays', 'qianjiangSky']],
    ['3690.HK', true, ['yangpuGlazing', 'yangpuSpan']],
    ['6160.HK', true, ['hopewellCanopy', 'hopewellWorks']],
    ['0728.HK', true, ['telecomGate', 'telecomGarden']],
    ['2888.HK', true, ['desVoeuxSteps', 'desVoeuxArcade']],
    ['2328.HK', true, ['jianguomenBands', 'jianguomenLifts']],
    ['0267.HK', false, ['zunWaist', 'zunCrown']],
    ['2475.HK', true, ['kunshanLane', 'kunshanQuarters']],
    ['2259.HK', true, ['rosebelSlope', 'rosebelCabin']],
    ['6030.HK', true, ['futianTowers', 'futianSquare']],
    ['1276.HK', true, ['huangpuScreen', 'huangpuAwning']],
    ['0016.HK', false, ['kowloonTaper', 'kowloonView', 'kowloonSkirt']],
    ['9618.HK', true, ['chengduLouvers', 'chengduBase']],
    ['1919.HK', true, ['huangpuCruise', 'huangpuBow']],
    ['2601.HK', true, ['xintiandiTowers', 'xintiandiLane']],
    ['0001.HK', true, ['cheungKongSteel', 'cheungKongCore']],
    ['0669.HK', true, ['andersonHall', 'andersonLab']],
    ['0992.HK', true, ['haidianGarden', 'haidianWalk']],
    ['3993.HK', true, ['luanchuanControl', 'luanchuanMill']],
  ] as const
  for (const [symbol, siteStudy, materials] of expected) {
    const row = topCompanies.find((c) => c[0] === symbol)!
    const t = {
      ...listing(row),
      siteStudy,
      height: 4.6,
      width: 2.7,
      luxury: 0,
      grade: 0,
      changeMissing: true,
    }
    const pieces = building(t, false, false, false)
    const actual = pieces.map((p) => studyMaterial(t, p)).filter(Boolean)
    const unique = (s: ReturnType<typeof studyMaterial>) => !!s && s !== 'garden' && s !== 'deck'
    expect(actual.filter((m) => m === 'deck' || m === 'campus' || m === 'court')).toHaveLength(1)
    if (symbol === 'AAPL') expect(actual.filter((m) => m === 'pool')).toHaveLength(1)
    if (symbol === '300750.SZ') {
      const crest = (p: (typeof pieces)[number]) => p.pos[1] + p.pos[4] / 2
      const vents = pieces.filter((p) => studyMaterial(t, p) === 'cellVent')
      for (const vent of vents) {
        const panels = pieces.filter(
          (p) =>
            studyMaterial(t, p) === 'cellRoof' &&
            Math.abs(p.pos[0] - vent.pos[0]) < vent.pos[3] / 2,
        )
        expect(panels).toHaveLength(2)
        for (const p of panels) expect(crest(p)).toBeGreaterThan(crest(vent))
      }
    }
    const repetitions: Record<string, number> = {
      scales: 2,
      sphere: 12,
      column: 4,
      sling: 6,
      mast: 2,
      ribs: 3,
      crown: 1,
      portico: 1,
      drum: 2,
      oculus: 1,
      arcade: 5,
      grove: 5,
      boardwalk: 1,
      porch: 1,
      nevadaArray: 3,
      nevadaHall: 3,
      mpkArray: 1,
      mpkPark: 4,
      mpkStairs: 1,
      bankPrism: 4,
      hexOffice: 6,
      miCube: 1,
      cellWall: 3,
      cellVent: 3,
      cellRoof: 6,
      nevadaDock: 1,
      bankBase: 1,
      hexPark: 6,
      miFin: 2,
      miBase: 1,
      harbourGlass: symbol === '601939.SH' ? 3 : 1,
      harbourPanel: 1,
      pierLobby: 1,
      harbourCore: 2,
      stoneReturn: 2,
      stonePortal: 2,
      labColumn: 4,
      fabDock: 1,
      launchDeck: 1,
      bowLobby: 1,
      bowGlass: 2,
      bowGarden: 1,
      stoneBays: 1,
      stoneEntrance: 1,
      sandstone: 4,
      cableBridge: 1,
      labGardens: 2,
      labBraces: 2,
      irvineFive: 2,
      irvineFour: 2,
      fabCore: 1,
      fabHall: 1,
      fabWindows: 3,
      lillySteps: 4,
      lillyLobby: 1,
      catchTower: 1,
      howardTower: 1,
      howardBrick: 1,
      boiseSeven: 1,
      boiseSpan: 2,
      parkBrace: 4,
      parkFan: 1,
      omahaShops: 1,
      brunswickWalk: 4,
      brunswickWing: 1,
      dongdanScreen: 2,
      mobileSteps: 1,
      xidanStone: 4,
      xidanTruss: 1,
      bundPiers: 4,
      lifeFins: symbol === '601628.SH' ? 2 : 3,
      zijinBand: 3,
      gorgesDrop: 4,
      longhuaBays: 3,
      hillsideCrown: 1,
      hillsideCurve: 1,
      foshanPond: 1,
      thuringiaSolar: 1,
      pudongPanels: symbol === '688981.SH' ? 4 : 3,
    }
    for (const material of materials) {
      expect(actual, symbol).toContain(material)
      if (material in repetitions)
        expect(
          actual.filter((v) => v === material),
          symbol + ' ' + material,
        ).toHaveLength(repetitions[material])
    }
    if (siteStudy) {
      const standard = { ...t, siteStudy: false }
      expect(
        building(standard, false, false, false)
          .map((p) => studyMaterial(standard, p))
          .filter(unique),
        symbol,
      ).toEqual([])
    }
    expect(
      pieces.map((p) => studyMaterial({ ...t, id: t.id + '.unknown' }, p)).filter(unique),
    ).toEqual([])
    if (siteStudy)
      expect(
        pieces.map((p) => studyMaterial({ ...t, siteStudy: false }, p)).filter(unique),
      ).toEqual([])
    expect(pieces.map((p) => studyMaterial({ ...t, kind: 'crypto' }, p)).filter(Boolean)).toEqual(
      [],
    )
  }
})
it('温室弧面和平安塔冠在高低楼层之间连续，简化后保持同一栋楼的高度', () => {
  for (const symbol of ['AMZN', '2318.HK', '601318.SH']) {
    const row = topCompanies.find((r) => r[0] === symbol)!
    const original = listing(row)
    for (const height of [2.3, 4.6, 18.72]) {
      const t = { ...original, height, changeMissing: true }
      const full = building(t, false, false, false)
      const simple = building(t, false, false, true)
      const sections = full.filter((p) => {
        const material = studyMaterial(t, p)
        return material === 'sphere' || material === 'ribs' || material === 'crown'
      })
      const groups = new Map<string, Piece[]>()
      for (const p of sections) {
        const key = [p.pos[0], p.pos[2]].join('/')
        const group = groups.get(key) ?? []
        group.push(p)
        groups.set(key, group)
      }
      expect(groups.size).toBe(symbol === 'AMZN' ? 3 : 1)
      for (const group of groups.values()) {
        expect(group).toHaveLength(4)
        group.sort((a, b) => a.pos[1] - b.pos[1])
        for (let i = 1; i < group.length; i++) {
          const a = group[i - 1],
            b = group[i]
          expect(a.pos[1] + a.pos[4] / 2).toBeCloseTo(b.pos[1] - b.pos[4] / 2, 8)
          expect(a.pos[3] * a.profile![2]).toBeCloseTo(b.pos[3] * b.profile![0], 8)
          expect(a.pos[5] * a.profile![3]).toBeCloseTo(b.pos[5] * b.profile![1], 8)
        }
      }
      const tip = (parts: Piece[]) =>
        Math.max(...parts.filter((p) => p.mount === 'body').map((p) => p.pos[1] + p.pos[4] / 2))
      expect(tip(full)).toBeCloseTo(height, 8)
      expect(tip(simple)).toBeCloseTo(height, 8)
    }
  }
})

it('折板纹理由四个角投影，在竖直和斜面上都保持连接', () => {
  const face = [
    { x: 37, y: 13 },
    { x: 46, y: 19 },
    { x: 53, y: 31 },
    { x: 7, y: 26 },
  ] as const
  for (const [u, v, i] of [
    [0, 0, 0],
    [1, 0, 1],
    [1, 1, 2],
    [0, 1, 3],
  ]) {
    expect(surfacePoint(face, u, v)).toEqual(face[i])
  }
  expect(surfacePoint(face, 0.5, 0.5)).toEqual({ x: 35.75, y: 22.25 })
  const adjacent = [face[1], { x: 100, y: 26 }, { x: 100, y: 54 }, face[2]] as const
  for (let i = 0; i <= 12; i++) {
    expect(surfacePoint(face, 1, i / 12)).toEqual(surfacePoint(adjacent, 0, i / 12))
  }
})

it('三地市值前五百名均有独立公司方案，扩展名次逐项核对交易所、代码和资产类别', () => {
  const ids = new Set<string>()
  const titles = new Set<string>()
  const descriptions = new Set<string>()
  const ranks: Record<string, number[]> = { US: [], HK: [], CN: [] }
  for (const row of topCompanies) {
    const t = listing(row)
    const [, exchange, theme, variant, title, intro, name, rank, kind, cap] = row
    const data = { ...t, kind, exchange }
    expect(landmarkRow(t.id), t.id).toBe(row)
    expect(listingVenue(exchange)).toBe(t.market)
    expect(landmarkRow(t.id + '.other')).toBeUndefined()
    const currency = t.market === 'CN' ? 'CNY' : t.market === 'HK' ? 'HKD' : 'USD'
    if (kind === 'stock') expect(matchesInstrument({ ...data, kind, currency }), t.id).toBe(true)
    expect(name && title && intro && Number.isFinite(cap) && cap > 0, t.id).toBe(true)
    expect(Number.isInteger(variant) && variant >= 0 && variant < 4096, t.id).toBe(true)
    expect(Object.hasOwn(stockThemes, theme), t.id).toBe(true)
    const plan = companyPlan(t)
    expect(plan?.bespoke, t.id).toBe(true)
    expect(companyDesign(data)?.title, t.id).toBe(modelTitle(t))
    titles.add(modelTitle(t))
    descriptions.add(plan!.inspiration)
    if (plan?.theme) {
      expect(plan.title, t.id).toBe(title)
      expect(plan.inspiration, t.id).toBe(intro + stockFeatures(theme, variant))
    }
    ids.add(t.id)
    ranks[t.market].push(rank)
  }
  expect(ids.size).toBe(topCompanies.length)
  expect(titles.size).toBe(topCompanies.length)
  expect(descriptions.size).toBe(topCompanies.length)
  for (const [market, order] of Object.entries(ranks)) {
    expect(order.length, market).toBeGreaterThanOrEqual(500)
    expect(order.sort((a, b) => a - b)).toEqual(
      Array.from({ length: order.length }, (_, i) => i + 1),
    )
  }
})

it('只读公司从名单精确匹配，错市场、错代码及同名基金不借用专属楼型', () => {
  const rows = topCompanies.filter((r) => r[8] === 'security')
  expect(rows.length).toBeGreaterThan(0)
  for (const row of rows) {
    const t = listing(row)
    expect(companyDesign(t)?.bespoke, t.id).toBe(true)
    expect(companyDesign({ ...t, kind: 'security' })).toEqual(companyDesign(t))
    expect(companyDesign({ ...t, kind: 'etf' })).toBeUndefined()
    expect(companyDesign({ ...t, symbol: 'ZZZZX' + t.symbol })).toBeUndefined()
    expect(companyDesign({ ...t, market: t.market === 'US' ? 'HK' : 'US' })).toBeUndefined()
    expect(companyDesign({ ...t, id: 'UNKNOWN' + t.id })).toBeUndefined()
  }
})

// Ignore yaw, horizontal position, colours, logos and tiny differences in
// floating-point coordinates. The actual volumes must carry the identity.
function section(parts: Piece[]) {
  return parts
    .map(
      ({ pos: [, y, , w, h, d], round, profile }) =>
        [y, w, h, d, ...(profile ?? [])].map((v) => v.toFixed(4)).join(',') + Number(round),
    )
    .join('/')
}

it('全名单等高等宽比较时近景和远景分别有独立几何，刷新报价、行业或场景种子不换楼', () => {
  for (const simple of [true, false]) {
    const sections = new Map<string, string>()
    for (const row of topCompanies) {
      const t = listing(row)
      const signature = section(building(t, false, false, simple))
      const changed = {
        ...t,
        sector: '其他',
        industry: '汽车',
        change: -9.2,
        activity: 2,
        seed: 520,
      }
      expect(section(building(changed, true, true, simple)), t.id).toBe(signature)
      expect(sections.get(signature), t.id).toBeUndefined()
      sections.set(signature, t.id)
    }
    expect(sections.size).toBe(topCompanies.length)
  }
})

it('所有挂牌在特写的八个方向可见，完整视角保留地台，近镜头只裁另一端', () => {
  const props = { panel: false, towers: [] as Tower[] } as CityProps
  const margin = 10
  const shots = Array.from({ length: 8 }, (_, step) =>
    (['whole', 'aerial', 'roof', 'base'] as const).map((view) => ({
      view,
      lens: projection(
        860,
        860,
        props,
        studyEye(step, view === 'aerial', view === 'aerial' ? 'whole' : view),
      ),
    })),
  ).flat()
  let total = 0
  for (const row of topCompanies) {
    for (const siteStudy of [false, true]) {
      const t = { ...listing(row), width: 2.7, grade: 0, luxury: 0, siteStudy }
      let extentX = 0,
        extentZ = 0,
        top = 0
      // Enclose every profile of a tapered part, including its full
      // yaw. Ellipses use the true extremum along each world axis.
      for (const part of building(t, false, false, false)) {
        const {
          pos: [x, y, z, w, h, d],
          round,
          yaw,
        } = part
        const c = Math.abs(Math.cos(yaw)),
          s = Math.abs(Math.sin(yaw))
        const reach = (u: number, v: number) =>
          (round ? Math.hypot(u * c, v * s) : u * c + v * s) * 0.5
        const width = w + Math.abs(part.leanX ?? 0)
        extentX = Math.max(extentX, Math.abs(x) + reach(width, d))
        extentZ = Math.max(extentZ, Math.abs(z) + reach(d, width))
        top = Math.max(top, y + 0.5 * h)
      }
      for (const { view, lens } of shots) {
        const full = view === 'whole' || view === 'aerial'
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const upper = lens.project(i * extentX, top, j * extentZ)
            const lower = lens.project(
              i * (full ? 1.73 : extentX),
              full ? -0.2 : 0,
              j * (full ? 1.73 : extentZ),
            )
            if (
              !top ||
              Math.abs(upper.x - 430) > 430 - margin ||
              Math.abs(lower.x - 430) > 430 - margin ||
              (view !== 'base' && upper.y < margin) ||
              (view !== 'roof' && lower.y > 860 - margin)
            )
              throw Error(t.symbol + ' ' + view + ' 画面边缘不足')
          }
      }
      total++
    }
  }
  expect(total).toBe(1590 * 2)
})

it('入口牌投影的八个方向不镜像、不退化、不出界，旋转一周后回到原位', () => {
  const p = { panel: false, towers: [] as Tower[] } as CityProps
  for (const view of ['whole', 'aerial', 'base'] as const) {
    const make = (step: number) =>
      plaquePlane(
        projection(
          860,
          860,
          p,
          studyEye(step, view === 'aerial', view === 'aerial' ? 'whole' : view),
        ),
      )
    const orientations = new Set<string>()
    for (let step = 0; step < 8; step++) {
      const { origin, across, down, far, side } = make(step)
      const dx = across.x - origin.x,
        dy = across.y - origin.y
      const area = dx * (down.y - origin.y) - dy * (down.x - origin.x)
      expect(area).toBeGreaterThan(1250)
      expect(far.x - down.x).toBeCloseTo(dx, 6)
      expect(far.y - down.y).toBeCloseTo(dy, 6)
      orientations.add([side.x, side.z].join(','))
      for (const v of [origin, across, down, far]) {
        expect(v.x).toBeGreaterThan(10)
        expect(v.x).toBeLessThan(850)
        expect(v.y).toBeGreaterThan(10)
        expect(v.y).toBeLessThan(850)
      }
      const turn = make(step + 8)
      expect(turn.origin.x).toBeCloseTo(origin.x, 5)
      expect(turn.origin.y).toBeCloseTo(origin.y, 5)
    }
    expect(orientations.size).toBe(4)
  }
})

function inBore(ring: Piece, other: Piece) {
  if (!ring.ring || ring.profile) return false
  const [cx, , cz, w, , d] = ring.pos
  const [x, , z, b, , h] = other.pos
  const u = Math.cos(ring.yaw),
    v = Math.sin(ring.yaw)
  const cos = Math.cos(other.yaw),
    sin = Math.sin(other.yaw)
  for (const i of [-0.5, 0.5])
    for (const j of [-0.5, 0.5]) {
      const dx = x - cx + i * b * cos + j * h * sin
      const dz = z - cz - i * b * sin + j * h * cos
      if (
        Math.hypot(((dx * u - dz * v) * 2) / w, ((dx * v + dz * u) * 2) / d) >=
        courtyardRatio * Math.cos(Math.PI / 8)
      )
        return false
    }
  return true
}

// A broad-phase check for detached equipment, cantilevers and bridge spans.
// Use oriented bounds (including the narrower extent of a round piece along
// a diagonal), never just centres or axis-aligned boxes. This does not
// attempt a structural proof or assume a hollow ring is filled in the mesh.
function mayTouch(a: Piece, b: Piece) {
  const [ax, ay, az, , ah] = a.pos
  const [bx, by, bz, , bh] = b.pos
  const eps = 1e-7
  if (Math.abs(ay - by) > (ah + bh) / 2 + eps) return false
  if (inBore(a, b) || inBore(b, a)) return false
  const dx = bx - ax,
    dz = bz - az
  const radius = (part: Piece, theta: number) => {
    const angle = theta - part.yaw
    const w = (part.pos[3] + Math.abs(part.leanX ?? 0)) * Math.abs(Math.cos(angle))
    const d = part.pos[5] * Math.abs(Math.sin(angle))
    return (part.round ? Math.hypot(w, d) : w + d) * 0.5
  }
  for (const theta of [
    a.yaw,
    b.yaw,
    a.yaw + Math.PI / 2,
    b.yaw + Math.PI / 2,
    Math.atan2(-dz, dx),
  ]) {
    const distance = Math.abs(dx * Math.cos(theta) - dz * Math.sin(theta))
    if (distance > radius(a, theta) + radius(b, theta) + eps) return false
  }
  return true
}

function detached(t: Tower, simple: boolean) {
  const parts = building(t, true, false, simple)
  const ground = parts.reduce(
    (y, p) => (p.mount === 'base' ? Math.max(y, p.pos[1] + p.pos[4] / 2) : y),
    0,
  )
  const body = parts.filter((p) => p.mount === 'body' && !p.stage)
  const connected = body.filter((p) => p.pos[1] - p.pos[4] / 2 <= ground + 1e-7)
  const waiting = new Set(body.filter((p) => !connected.includes(p)))
  for (const block of connected) {
    for (const other of waiting)
      if (mayTouch(block, other)) {
        waiting.delete(other)
        connected.push(other)
      }
    if (!waiting.size) break
  }
  return [...waiting]
}

it('实景街区的远近模型均保留支撑，独立悬空的雾滴只出现在雾滴阁', () => {
  for (const row of topCompanies) {
    const tower = { ...listing(row), siteStudy: true }
    if (!companyDesign(tower)?.site) continue
    for (const simple of [true, false]) {
      const parts = detached(tower, simple)
      const label = tower.id + ' ' + (simple ? '远景' : '近景')
      if (tower.symbol === '6969.HK') {
        // The two airborne drops are part of the documented atomiser study.
        expect(parts, label).toHaveLength(2)
        expect(
          parts.every((p) => p.round && !p.ring && p.pos[1] > tower.height * 0.75),
          label,
        ).toBe(true)
      } else
        expect(
          parts.map((p) => p.pos),
          label,
        ).toEqual([])
    }
  }
})

function validGeometry(t: Tower, simple: boolean) {
  const parts = building(t, true, false, simple)
  if (parts.length > (simple ? 6 : 39) || parts.filter((p) => !p.stage).length > (simple ? 6 : 24))
    return false
  let top = 0
  for (const {
    id,
    mount,
    yaw,
    round,
    profile,
    leanX = 0,
    pos: [x, y, z, w, h, d],
  } of parts) {
    if (mount === 'body') top = Math.max(top, y + h / 2)
    const c = Math.abs(Math.cos(yaw)),
      s = Math.abs(Math.sin(yaw))
    const span = (a: number, b: number) => (round ? Math.hypot(a * c, b * s) : a * c + b * s) / 2
    if (!(
      id === t.id &&
      Math.min(w, h, d) > 0 &&
      y >= h / 2 - 1e-8 &&
      y + h / 2 <= t.height + 0.551 &&
      Math.abs(x) + span(w + Math.abs(leanX), d) < 1.455 &&
      Math.abs(z) + span(d, w + Math.abs(leanX)) < 1.455 &&
      (!profile || profile.every((v) => v > 0 && v <= 1))
    ))
      return false
  }
  return Math.abs(top - t.height) < 1e-7
}

// Exercise every listing on small CI machines under the normal per-test
// timeout. Keep the checks for both designs and all eight state/view pairs.
const lotSize = 200
for (let start = 0; start < topCompanies.length; start += lotSize) {
  const lot = topCompanies.slice(start, start + lotSize)
  it(`第 ${start + 1} 到 ${start + lot.length} 条挂牌逐楼执行四档楼高、地块、拾取标识与实例预算检查`, () => {
    let checked = 0
    for (const row of lot) {
      const t = listing(row)
      const states = [
        { ...t, height: 0.16 },
        t,
        { ...t, height: 18.72, grade: 4, luxury: 1, level: 5 },
        { ...t, ...capDimensions(t.market, row[9]) },
      ]
      if (isSecondSitePlan(t.symbol))
        states.push(...states.map((state) => ({ ...state, siteStudy: true })))
      for (const simple of [true, false])
        for (const state of states) {
          expect(
            validGeometry(state, simple),
            [state.id, state.siteStudy ? '实景' : '原型', simple, state.height, state.width].join(
              ' ',
            ),
          ).toBe(true)
          checked++
        }
    }
    expect(checked).toBe(
      8 * (lot.length + lot.filter(([symbol]) => isSecondSitePlan(symbol)).length),
    )
  })
}

it('主题参数在 4096 种组合内可逆，连续方案同时变化基座、立面与设备', () => {
  const set = new Set<string>()
  for (let variant = 0; variant < 4096; variant++)
    set.add(Object.values(stockParameters(variant)).join(','))
  expect(set.size).toBe(4096)
  const eight = Array.from({ length: 8 }, (_, i) => stockParameters(i))
  expect(new Set(eight.map((p) => p.base)).size).toBe(8)
  expect(new Set(eight.map((p) => p.shoulder)).size).toBe(8)
  expect(new Set(eight.map((p) => p.equipment)).size).toBeGreaterThan(1)
})

// A coarse section is a stronger regression check than comparing four decimal
// places. It does not measure whether a person can recognise a silhouette.
it('远景不靠标识、颜色或细微浮点差别区分公司，八等分量化后仍无重复组合', () => {
  const sections = new Map<string, string>()
  const towers = topCompanies.map(listing)
  towers.push(
    ...towers.filter((t) => isSecondSitePlan(t.symbol)).map((t) => ({ ...t, siteStudy: true })),
  )
  for (const tower of towers) {
    const signature = building(tower, false, false, true)
      .map(({ pos, profile, round, ring }) =>
        [
          ...pos.map((value, i) =>
            Math.round((8 * value) / (i % 3 === 1 ? tower.height : tower.width)),
          ),
          ...(profile ?? []).map((value) => Math.round(value * 8)),
          Number(round),
          Number(!!ring),
        ].join(','),
      )
      .sort()
      .join(';')
    expect(sections.get(signature), tower.id).toBeUndefined()
    sections.set(signature, tower.id)
  }
  expect(sections.size).toBe(topCompanies.length + Object.keys(secondSite).length)
})

it('实景取材只绑定已核对的市场挂牌，切换标的、错币种和同名基金不能借用原型', () => {
  const sites = new Map<string, string>()
  const coverage = new Set<string>()
  for (const row of topCompanies) {
    const t = listing(row)
    const study = companyDesign(t)
    if (!study?.site) continue
    if (isSitePlan(t.symbol)) {
      const [title, , inspiration] = newSites[t.symbol]
      expect(companyPlan(t)?.plan, t.id).toBe(t.symbol)
      expect(study, t.id).toMatchObject({ title, inspiration })
    }
    sites.set(t.symbol, study.site)
    coverage.add(t.market)
    expect(study.site, t.id).toMatch(/.+ · .+/)
    expect(companyDesign({ ...t, kind: 'etf' })?.site).toBeUndefined()
    expect(companyDesign({ ...t, id: t.id.replace(/:[A-Z]+$/, ':EUR') })?.site).toBeUndefined()
    expect(companyDesign({ ...t, symbol: 'ZZ-test' })?.site).toBeUndefined()
  }
  expect(coverage).toEqual(new Set(['US', 'HK', 'CN']))
  for (const [symbol, [, site]] of Object.entries(newSites))
    expect(sites.get(symbol), symbol).toBe(site)
  expect(sites.get('2388.HK')).toContain('中银大厦')
  expect(sites.get('601988.SH')).toContain('北京')
  expect(sites.has('NVDA')).toBe(false)
})

it('只读凭证也能查看厂区，不改变上市身份或开放同代码的交易权限', () => {
  const t = {
    ...listing(topCompanies.find(([s]) => s === 'TSM')!),
    siteStudy: true,
    kind: 'security' as const,
  }
  expect(t.id).toBe('NYSE:security:TSM:USD')
  expect(companyDesign(t)?.site).toContain('十二厂')
  expect(companyDesign({ ...t, kind: 'stock' })).toEqual(companyDesign(t))
  for (const id of ['NYSE:stock:TSM:USD', 'NASDAQ:security:TSM:USD', 'NYSE:security:TSM:CNY']) {
    expect(companyDesign({ ...t, id })?.site).toBeUndefined()
  }
  expect(companyDesign({ ...t, market: 'HK' })).toBeUndefined()
})

it('实景造型升级时只在临街低处增设花池和灯柱，保留原来楼群的轮廓与采光井', () => {
  for (const row of topCompanies) {
    if (!isSecondSitePlan(row[0])) continue
    const t = { ...listing(row), siteStudy: true, grade: 4, luxury: 1, height: 18.72 }
    const pieces = building(t, false, false, false)
    const extras = pieces.filter((p) => p.stage && p.mount !== 'base')
    expect(new Set(pieces.map((p) => p.stage).filter(Boolean)), t.symbol).toEqual(
      new Set([1, 2, 3, 4, 5]),
    )
    expect(extras.length, t.symbol).toBeGreaterThan(0)
    const [floor, peak] = extras[0].rest!
    expect(
      extras.every(
        ({ pos: [x, y, , w, h], mount }) =>
          mount === 'body' &&
          y + h / 2 <= floor + 0.1 * (peak - floor) &&
          Math.abs(x) - w / 2 > 0.25 * t.width,
      ),
      t.symbol,
    ).toBe(true)
    expect(building(t, false, false, true).some((p) => p.stage)).toBe(false)
  }
})

it('同一挂牌的两种造型有独立的绘制缓存，建筑切换仅在正确上市身份下生效', () => {
  for (const [symbol, [title, site, inspiration]] of Object.entries(secondSite)) {
    const base = listing(topCompanies.find((t) => t[0] === symbol)!)
    const alternate = { ...base, siteStudy: true }
    expect(companyDesign(base)?.site, symbol).toBeUndefined()
    expect(companyDesign(alternate), symbol).toMatchObject({
      title,
      site,
      inspiration,
      bespoke: true,
    })
    expect(modelTitle(alternate), symbol).not.toBe(modelTitle(base))
    const key = modelKey([alternate])
    expect(key).not.toBe(modelKey([base]))
    expect(key).toBe(modelKey([{ ...alternate, height: 11, change: 2.5 }]))
    expect(companyDesign(JSON.parse(key)[0])?.site).toBe(site)
    expect(companyDesign({ ...alternate, kind: 'etf' })?.site).toBeUndefined()
    expect(
      companyDesign({ ...alternate, id: alternate.id.replace(/:[A-Z]+$/, ':EUR') })?.site,
    ).toBeUndefined()
    expect(
      companyDesign({ ...alternate, symbol: symbol === 'NVDA' ? 'MSFT' : 'NVDA' })?.site,
    ).toBeUndefined()
    expect(
      companyDesign({ ...alternate, market: base.market === 'CN' ? 'HK' : 'CN' })?.site,
    ).toBeUndefined()
    expect(companyDesign({ ...base, siteStudy: false })).toEqual(companyDesign(base))
  }
})

it('实景优先只替换有第二造型的挂牌，行情、持仓、楼高、顺序和原始对象保持不变', () => {
  const plain = topCompanies.map(listing)
  const snapshot = structuredClone(plain)
  expect(streetArchitecture(plain, false)).toBe(plain)
  const selected = streetArchitecture(plain, true)
  expect(selected).not.toBe(plain)
  expect(selected.filter((t) => t.siteStudy)).toHaveLength(Object.keys(secondSite).length)
  for (const [i, t] of plain.entries()) {
    if (!isSecondSitePlan(t.symbol)) {
      expect(selected[i]).toBe(t)
      continue
    }
    expect(selected[i]).toEqual({ ...t, siteStudy: true })
    expect(companyDesign(selected[i])?.site).toBe(secondSite[t.symbol][1])
  }
  expect(streetArchitecture(selected, true)).toBe(selected)
  expect(plain).toEqual(snapshot)
  const n = plain.find((t) => t.symbol === 'NVDA')!
  const bad = [
    { ...n, market: 'CN' as const },
    { ...n, id: n.id.replace('USD', 'HKD') },
    { ...n, symbol: 'MSFT' },
    { ...n, kind: 'etf' as const },
  ]
  expect(streetArchitecture(bad, true)).toBe(bad)
  const moved = {
    ...n,
    change: 7.13,
    height: 8.25,
    peak: 12,
    activity: 0.84,
    level: 3,
    grade: 2,
    luxury: 0.7,
  }
  expect(streetArchitecture([moved], true)[0]).toEqual({ ...moved, siteStudy: true })
})

it('中电实景楼的装饰钟面独立于价格，表面编号不和弧形标记混用', () => {
  expect(curveFlag + Math.min(...Object.values(surfaces))).toBeGreaterThan(7.5)
  const base = listing(topCompanies.find((t) => t[0] === '0002.HK')!)
  for (const priceMove of [-7, 0, 5]) {
    const pieces = building({ ...base, siteStudy: true, change: priceMove }, false, false, false)
    const clock = pieces.filter((p) => p.attr[0] === surfaces.clock)
    expect(clock).toHaveLength(1)
    expect(clock[0].paint).toBeUndefined()
    expect(
      building({ ...base, change: priceMove }, false, false, false).some(
        (p) => p.attr[0] === surfaces.clock,
      ),
    ).toBe(false)
  }
})

it('实景楼的资料表逐条对应挂牌，共用资料时也保留独立的模型', () => {
  const text = readFileSync(new URL('../../../docs/BUILDINGS.md', import.meta.url), 'utf8')
  const record = text.split('### 取材记录')[1].split('\n\n运行 ')[0]
  const cited = new Set<string>()
  for (const row of record
    .split('\n')
    .filter((line) => line.startsWith('|') && line.includes(']('))) {
    const [, tickers, source, feature] = row.split('|').map((x) => x.trim())
    expect(source).toMatch(/^\[.+\]\(https:\/\/[^\s]+\)$/)
    expect(feature.length).toBeGreaterThan(2)
    const entries = tickers.split('、')
    const locations = new Set<string>()
    for (const symbol of entries) {
      const match = topCompanies.find((row) => row[0] === symbol)
      expect(match, symbol).toBeDefined()
      expect(cited.has(symbol), symbol).toBe(false)
      cited.add(symbol)
      const site = companyDesign({ ...listing(match!), siteStudy: true })?.site
      expect(site, symbol).toBeTruthy()
      if (isSecondSitePlan(symbol)) expect(source, symbol).toContain('[' + site + '](')
      locations.add(site!)
    }
    expect(locations.size, source).toBe(1)
  }
  expect(cited).toEqual(new Set(topCompanies.map((row) => row[0])))
})
