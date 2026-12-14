import { expect, it } from 'vitest'
import { datedBulletin, issuerBusiness, type WorldItem } from '@marketverse/shared'
import { mainlandAsset } from './mainland'

it.each([
  ['601091', '沈鼓集团', '工业'],
  ['601123', '马矿股份', '原材料'],
  ['603448', '天博智能', '汽车'],
  ['688801', '燧原科技', '信息技术'],
  ['688827', '钶锐锶', '工业'],
  ['688835', '高凯技术', '工业'],
  ['688837', '信诺维', '医疗健康'],
  ['688845', '傲拓科技', '工业'],
  ['001248', '华润新能', '新能源'],
  ['300295', '*ST三六', '通信服务'],
  ['301660', '粤芯半导', '信息技术'],
  ['301661', 'C猎奇', '工业'],
  ['920097', '泓毅股份', '汽车'],
  ['920316', '鑫巨宏', '信息技术'],
])('checks the exact issuer name and exchange for %s', (code, name, sector) => {
  const item = mainlandAsset(
    code.startsWith('6') ? 'sh' : code.startsWith('92') ? 'bj' : 'sz',
    code,
    name,
  )!
  const tag = issuerBusiness(item)
  expect(tag?.sector).toBe(sector)
  expect(tag?.industry).toBeTruthy()
  const href = new URL(tag!.href)
  expect(href.protocol).toBe('https:')
  expect([
    'www.sse.com.cn',
    'www.bse.cn',
    'static.sse.com.cn',
    'big5.sse.com.cn',
    'static.cninfo.com.cn',
    'dataclouds.cninfo.com.cn',
    'disc.static.szse.cn',
  ]).toContain(href.hostname)
  expect(issuerBusiness({ ...item, name: name + '新' })).toBeUndefined()
  expect(issuerBusiness({ ...item, currency: 'HKD' })).toBeUndefined()
  expect(issuerBusiness({ ...item, market: 'HK' })).toBeUndefined()
  expect(issuerBusiness({ ...item, kind: 'security' })).toBeUndefined()
  expect(issuerBusiness({ ...item, category: 'ETF' })).toBeUndefined()
  expect(issuerBusiness({ ...item, exchange: 'HKEX' })).toBeUndefined()
  expect(issuerBusiness({ ...item, id: 'SSE:stock:000000.SH:CNY' })).toBeUndefined()
  expect(issuerBusiness({ ...item, symbol: code + '.HK' })).toBeUndefined()
})
it('鑫巨宏仅核对主营，保留未知交易状态，不能把披露稿中的代码或股本当作当日行情', () => {
  const item = {
    ...mainlandAsset('bj', '920316', '鑫巨宏')!,
    note: '巨潮公司目录 · 交易状态待核实',
  }
  const business = issuerBusiness(item)!
  expect(business.industry).toContain('精密光器件')
  expect(business.href).toMatch(/441025\.pdf#page=34$/)
  expect(item.quote).toBeUndefined()
  expect(item.referenceShares).toBeUndefined()
  expect(item.note).toContain('交易状态待核实')
  expect(
    issuerBusiness({ ...item, symbol: '874885.BJ', id: 'BSE:stock:874885.BJ:CNY' }),
  ).toBeUndefined()
  expect(datedBulletin(item, Date.parse('2026-12-14T12:00:00Z'))).toBeUndefined()
})
it('anchors the display window to the disclosure date in Beijing, never to the machine timezone', () => {
  const item = mainlandAsset('sz', '000972', '*ST中基')!
  const start = Date.parse('2026-12-10T16:00Z')
  const finish = Date.parse('2027-01-09T16:00Z')
  expect(datedBulletin(item, start - 1)).toBeUndefined()
  expect(datedBulletin(item, start)?.published).toBe('2026-12-11')
  expect(datedBulletin(item, finish - 1)?.description).toContain('复牌')
  expect(datedBulletin(item, finish)).toBeUndefined()
  expect(datedBulletin(item, NaN)).toBeUndefined()
  expect(
    datedBulletin(
      {
        ...item,
        quote: {
          id: item.id,
          mode: 'delayed',
          price: 2,
          timestamp: new Date(start).toISOString(),
          source: '模拟',
        },
      },
      start,
    ),
  ).toBeUndefined()
  expect(datedBulletin({ ...item, name: '中基' }, start)).toBeUndefined()
})
it('separates the convertible bond from the equity without ever assigning the bond a stock industry', () => {
  const stock = mainlandAsset('sz', '002717', '*ST岭南')!
  const bond: WorldItem = {
    id: 'SZSE:security:128044.SZ:CNY',
    name: '岭南转债',
    symbol: '128044.SZ',
    market: 'CN',
    exchange: 'SZSE',
    currency: 'CNY',
    category: '可转债',
    kind: 'security',
    sector: '可转债',
  }
  const now = Date.parse('2026-12-13T10:00Z')
  expect(datedBulletin(stock, now)?.description).toContain('摘牌')
  expect(datedBulletin(bond, now)?.href).toBe(datedBulletin(stock, now)?.href)
  expect(datedBulletin({ ...bond, name: stock.name }, now)).toBeUndefined()
  expect(datedBulletin({ ...stock, symbol: bond.symbol }, now)).toBeUndefined()
  expect(issuerBusiness(bond)).toBeUndefined()
})
