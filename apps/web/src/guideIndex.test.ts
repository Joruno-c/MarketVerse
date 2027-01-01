import { it, expect } from 'vitest'
import { guideMatches } from './guideIndex'
import { topics } from './dottieGuide'
const find = (q: string) => guideMatches(q).flatMap((g) => g.keys)
it('操作索引包含全部向导主题，支持标题和同义词，不把 Mac 设备当作 MACD', () => {
  const all = find('')
  expect(all.slice().sort()).toEqual(Object.keys(topics).sort())
  for (const [name, title] of Object.entries(topics)) expect(find(title)).toContain(name)
  for (const [word, key] of [
    ['mac', 'install'],
    ['ＭＡＣＤ', 'chart'],
    ['W a S D', 'camera'],
    ['K 线', 'chart'],
    ['自选', 'watch'],
    ['时间轴', 'replay'],
    ['半透明', 'focus'],
    ['基座', 'closeup'],
    ['建筑特写', 'closeup'],
    ['楼顶', 'closeup'],
    ['上手', 'start'],
    ['富途', 'hkStream'],
    ['手 机 选 股', 'table'],
    ['多股查价', 'groupQuote'],
    ['扩大搜索', 'directory'],
    ['精选以外', 'directory'],
    ['股票目录', 'directory'],
    ['AShareAPI', 'groupQuote'],
    ['粘贴股票代码', 'groupQuote'],
    ['多股对比', 'compare'],
    ['卡顿', 'settings'],
    ['横屏', 'plotControls'],
    ['逐根', 'plotControls'],
    ['提前校验', 'firstAnswer'],
    ['Intel', 'firstAnswer'],
    ['导入', 'portfolio'],
    ['分享', 'privacy'],
    ['收益怎么预测', 'safety'],
    ['在哪里可以开启分时图', 'intraday'],
  ])
    expect(find(word), word).toEqual([key])
  expect(find('未编入的功能名称')).toEqual([])
  expect(find('设备')).toEqual(['backup', 'install', 'firstAnswer'])
  expect(find('城市与视角')).toEqual([
    'landmarks',
    'closeup',
    'street',
    'building',
    'focus',
    'camera',
    'settings',
  ])
})
