import { expect, it } from 'vitest'
import { building } from './architecture'
import { fundFamilies, fundFamily } from './fundShape'
import { buildingDesign } from './industry'
import type { Tower } from './layout'
import { miniatureModel, poolMiniature } from './liteFacades'
import { modelKey } from './towerMotion'

function fund(market: 'US' | 'HK', industry?: string): Tower {
  const hk = market === 'HK'
  return {
    market,
    id: hk ? 'HKEX:etf:3810.HK:HKD' : 'ARCA:etf:SAMPLE:USD',
    symbol: hk ? '3810.HK' : 'SAMPLE',
    name: '模拟产品',
    kind: 'etf',
    sector: '指数基金',
    industry,
    seed: 19,
    x: 0,
    z: 0,
    change: 0,
    activity: 0,
    height: 6,
    width: 2,
  }
}

const labels: Record<keyof typeof fundFamilies, Tower> = {
  晶片: fund('US', '半导体 · 信息技术 · 发达市场'),
  云网: fund('HK', '通信服务 · 发达市场'),
  医药: fund('HK', '医疗健康 · 新兴市场'),
  金库: fund('US', '金融 · 发达市场'),
  工坊: fund('HK', '商品资源'),
  光伏: fund('US', '公用事业 · 发达市场'),
  花园: fund('US', '可持续投资 · 权益 · 发达市场'),
  商厦: fund('HK', '房地产 · 房地产信托'),
  票册: fund('US', '收益策略 · 固定收益 · 公司债'),
  铸币: fund('HK', '现金管理 · 货币市场'),
  门楼: fund('US', '中小盘 · 权益 · 微盘'),
  双帆: fund('HK', '权益 · 新兴市场'),
  灯塔: fund('US', '杠杆或反向策略 · 衍生品 · 交易策略'),
}

function geometry(t: Tower, simple: boolean) {
  return building(t, false, false, simple).map(({ pos, round, yaw, profile }) => [
    pos,
    round,
    yaw,
    profile,
  ])
}

it('美港 ETF 按完整类别复用同一套双塔，保留自身高度和编号', () => {
  for (const [family, t] of Object.entries(labels)) {
    const [name] = fundFamilies[family as keyof typeof fundFamilies]
    const cn: Tower = { ...t, market: 'CN', industry: '名称主题 · ' + name }
    expect(buildingDesign(t)).toBe('指数基金')
    expect(fundFamily(t)).toBe(family)
    for (const simple of [true, false]) {
      expect(geometry(t, simple)).toEqual(geometry(cn, simple))
      expect(geometry(t, simple)).not.toEqual(geometry({ ...t, industry: undefined }, simple))
      const pieces = building(t, false, false, simple)
      expect(pieces.every(({ id }) => id === t.id)).toBe(true)
      const top = Math.max(
        ...pieces.filter((p) => p.stage === undefined).map((p) => p.pos[1] + p.pos[4] / 2),
      )
      expect(top).toBeCloseTo(t.height)
    }
  }
})

it('单层名称、含混的期限或发行人、矛盾标签与未知后缀一律沿用基础双塔', () => {
  for (const industry of [
    undefined,
    '固定收益',
    '商品资源',
    '数字资产',
    '杠杆或反向策略',
    '商品资源 · 权益 · 新兴市场',
    '杠杆或反向策略 · 固定收益 · 政府债',
    '新兴市场 · 权益 · 发达市场',
    '权益 · 发达市场 · 其他',
    '权益 · 发达市场 ',
    '名称主题 · 银行',
    'toString',
  ]) {
    const t = { ...fund('US', industry), name: 'Ultra Short Duration Gold Bond ETF' }
    expect(fundFamily(t)).toBeUndefined()
    expect(geometry(t, false)).toEqual(geometry(fund('US'), false))
  }
  expect(fundFamily(fund('HK', '固定收益'))).toBe('票册')
  expect(fundFamily(fund('HK', '期权策略 · 衍生品 · 大盘'))).toBeUndefined()
  expect(fundFamily(fund('US', '期权策略 · 衍生品 · 大盘'))).toBe('灯塔')
  expect(fundFamily(fund('US', '宽基指数 · 权益 · 价值'))).toBe('灯塔')
})

it('市场、品种和板块分别设限，港股受限柜台不复用普通 ETF 造型', () => {
  const t = labels.双帆
  expect(fundFamily({ ...t, kind: 'stock' })).toBeUndefined()
  expect(fundFamily({ ...t, sector: '其他证券' })).toBeUndefined()
  expect(fundFamily({ ...t, market: 'CN' })).toBeUndefined()
  expect(fundFamily({ ...t, market: 'CRYPTO' })).toBeUndefined()
  for (const symbol of ['7226.HK', '07500.HK', '2920.HK', '6228.HK']) {
    expect(fundFamily({ ...t, symbol, id: 'HKEX:etf:' + symbol + ':HKD' })).toBeUndefined()
  }
  expect(modelKey([t])).not.toBe(modelKey([{ ...t, industry: '现金管理 · 货币市场' }]))
  expect(modelKey([t])).toBe(modelKey([{ ...t, height: 9, change: -4, activity: 2 }]))
})

it('小街区保留主题，密集远景共享的轻量缩略图独立于首个基金的外观', () => {
  const plain = miniatureModel(fund('US'), '指数基金', 4)
  for (const t of Object.values(labels)) {
    expect(poolMiniature(t, 64, 11, true, true)).toBe(false)
    expect(poolMiniature(t, 65, 11, false, true)).toBe(true)
    expect(poolMiniature(t, 65, 18, false, true)).toBe(false)
    expect(poolMiniature(t, 65, 18, true, true)).toBe(true)
    const pooled = miniatureModel(t, buildingDesign(t), 4)
    expect(fundFamily(pooled)).toBeUndefined()
    expect(geometry(pooled, true)).toEqual(geometry(plain, true))
    expect(fundFamily(t)).toBeDefined()
  }
  const stock: Tower = { ...fund('US'), kind: 'stock', sector: '金融', industry: '银行' }
  expect(miniatureModel(stock, '商业银行', 3).industry).toBe('银行')
})
