import { describe, expect, it } from 'vitest'
import { gatewayOptions } from './feeds'

// Exercise server-only configuration with a synthetic lookup. Never open .env
// or read user settings to decide whether tests are allowed to contact a vendor.
describe('行情批量授权开关', () => {
  const options = (values: Record<string, string>) => gatewayOptions((key) => values[key] ?? '')
  it('北交所总股本要求令牌、内地市场和日指标三个授权条件', () => {
    const args = { TUSHARE_CN_WORLD: 'true', TUSHARE_BJ_SHARES: 'true', TUSHARE_TOKEN: 'fixture' }
    expect(options(args).tushareBJShares).toBe(true)
    for (const key of Object.keys(args))
      expect(options({ ...args, [key]: '' }).tushareBJShares).toBe(false)
    expect(options({ ...args, TUSHARE_BJ_SHARES: 'TRUE' }).tushareBJShares).toBe(false)
  })
  it('keeps market scans off even if credentials and single-symbol access are present', () => {
    const configured = {
      EODHD_API_TOKEN: 'synthetic',
      EODHD_FULL_MARKET: 'true',
      ALPACA_API_KEY: 'fixture',
      ALPACA_API_SECRET: 'fixture',
    }
    for (const values of [
      {},
      configured,
      {
        ...configured,
        MARKETVERSE_HK_EOD_BULK: '1',
        MARKETVERSE_US_EOD_BULK: 'TRUE',
        MARKETVERSE_ALPACA_SCAN: 'yes',
        VITE_MARKETVERSE_ALPACA_SCAN: 'true',
      },
    ])
      expect(options(values)).toMatchObject({ eodBulk: false, hkEodBulk: false, alpacaScan: false })
  })
  it('does not activate additional vendors or markets when one flag is enabled', () => {
    for (const [key, selected] of [
      ['MARKETVERSE_HK_EOD_BULK', 'hkEodBulk'],
      ['MARKETVERSE_US_EOD_BULK', 'eodBulk'],
      ['MARKETVERSE_ALPACA_SCAN', 'alpacaScan'],
    ]) {
      expect(options({ [key]: 'true' })).toMatchObject({
        eodBulk: false,
        hkEodBulk: false,
        alpacaScan: false,
        [selected]: true,
        full: false,
        eastmoney: false,
        tencent: false,
        hkex: false,
        tushareHKWorld: false,
      })
    }
  })
})
