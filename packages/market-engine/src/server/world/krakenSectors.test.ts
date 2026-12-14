import { describe, expect, it } from 'vitest'
import { markets } from '../../catalog'
import { krakenSector } from './krakenSectors'

describe('Kraken 美元现货的项目名称和赛道', () => {
  it('保留 48 个精选项目的名称和板块，仅读入展示字段', () => {
    let count = 0
    for (const { sector, assets } of markets.CRYPTO.districts) {
      for (const [symbol, name] of assets) {
        const item = krakenSector(symbol)
        expect(item).toEqual({ name, sector, industry: expect.any(String) })
        count++
      }
    }
    expect(count).toBe(48)
  })

  it('按 Kraken 实际对应的项目核对易混代码', () => {
    expect(krakenSector('BEAM')).toMatchObject({ name: 'Beam 游戏链', sector: '游戏世界' })
    expect(krakenSector('S')).toMatchObject({ name: 'Sonic', sector: '智能合约' })
    expect(krakenSector('SONIC')).toMatchObject({ name: 'Sonic SVM', sector: '扩容网络' })
    expect(krakenSector('LUNA').name).toBe('Terra Classic')
    expect(krakenSector('AI').name).toBe('Gensyn')
    expect(krakenSector('STRN')).toMatchObject({ name: 'Saturn', industry: '稳定资产协议治理' })
    expect(krakenSector('VERONA').sector).toBe('链上基础设施')
    expect(krakenSector('POL').name).toBe('Polygon')
    expect(krakenSector('WAL')).toMatchObject({ name: 'Walrus', sector: '分布式存储' })
    expect(krakenSector('1INCH').industry).toBe('兑换聚合')
    expect(krakenSector('SN64')).toMatchObject({ name: 'Chutes', industry: 'Bittensor 子网' })
  })

  it('区分稳定币、合成美元、协议治理与封装资产', () => {
    expect(krakenSector('EURC')).toMatchObject({ sector: '稳定币', industry: '欧元锚定' })
    expect(krakenSector('RLUSD')).toMatchObject({ sector: '稳定币', industry: '美元锚定' })
    expect(krakenSector('USDE').sector).toBe('合成美元')
    expect(krakenSector('ENA').sector).toBe('去中心化金融')
    expect(krakenSector('WBTC').sector).toBe('封装与桥接')
    expect(krakenSector('TBTC').name).not.toBe(krakenSector('BTC').name)
    expect(krakenSector('ETHFI').industry).toBe('再质押')
    expect(krakenSector('METH').industry).toBe('流动性质押')
  })

  it('逐对核实网络文化、合成美元和稳定资产协议，拒绝用代码中的 USD 判断锚定', () => {
    expect(krakenSector('MIM')).toEqual({
      name: 'Magic Internet Money（比特币）',
      sector: '社区代币',
      industry: '网络文化',
    })
    expect(krakenSector('USDUC').sector).toBe('社区代币')
    expect(krakenSector('APXUSD').sector).toBe('合成美元')
    expect(krakenSector('STABLE').sector).toBe('智能合约')
    expect(krakenSector('STBL').sector).toBe('去中心化金融')
    expect(krakenSector('UNITAS').sector).toBe('去中心化金融')
    expect(krakenSector('AUDX').industry).toBe('澳元锚定')
    expect(krakenSector('ZCHF').industry).toBe('瑞士法郎锚定')
    expect(krakenSector('GWEI').sector).toBe('链上基础设施')
    expect(krakenSector('ENS').industry).toBe('域名服务')
    expect(krakenSector('FIDA').industry).toBe('域名服务')
  })

  it('未知、资料冲突、其他交易所别名、大小写和相仿代码均不推断', () => {
    for (const symbol of [
      'OUSD',
      'DEBIT',
      'AVA',
      'LUNA2',
      'LUNC',
      'XBT',
      'BTC2',
      'btc',
      'BTC/USD',
      'BTC ',
      'USDUX',
      'XYZUSD',
      'SN99',
      'SN064',
      'SN8X',
      '__proto__',
      'constructor',
    ]) {
      expect(krakenSector(symbol)).toEqual({ name: symbol + '/USD', sector: '其他加密资产' })
    }
  })

  it('返回值互相独立', () => {
    const before = krakenSector('ONDO')
    before.name = '无关项目'
    before.sector = '其他加密资产'
    expect(krakenSector('ONDO')).toMatchObject({ name: 'Ondo', sector: '链上资产' })
  })
})
