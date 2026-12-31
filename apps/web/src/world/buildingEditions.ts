import { companyDesign, modelTitle, type Tower } from '@marketverse/city-engine'

// Read the renderer's resolved design, never infer an asset from just its
// symbol. These are visual cues, not company headquarters or live statistics.
const assets = new Map<string, readonly [string, string]>([
  [
    '主流资产',
    ['铜环圆塔', '俯看时可以看到圆形塔冠。回到全貌，转动模型，找出腰带之间的六根铜柱。'],
  ],
  ['以太', ['晶面尖塔', '俯看正方形转过的角度，换到立面看中间如何收成一枚晶体。']],
  ['索拉纳', ['错层方楼', '看中段如何错开，再将视角转过一圈，对照上下两层的轮廓。']],
  ['支付网络', ['双塔环廊', '两座圆塔由两道环廊连在一起。切到俯看可以分辨两个塔心。']],
])
function assetDesign(t: Tower) {
  if (t.kind !== 'crypto' || t.market !== 'CRYPTO') return
  const title = modelTitle(t)
  const clue = assets.get(title)
  return {
    title: clue?.[0] ?? title,
    inspiration: clue?.[1] ?? '从楼顶看布局，回到全貌看轮廓。街区里的实际楼高随所选行情变化。',
    bespoke: !!clue,
    site: undefined,
  }
}

// Keep the tour and the full study on exactly the same listing. A model
// already based on the site is never offered a duplicate "second" edition.
export function buildingEditions(tower: Tower) {
  const street = tower.siteStudy === true
  const original = street ? { ...tower, siteStudy: undefined } : tower
  const base = companyDesign(original) ?? assetDesign(original)
  const alternate =
    tower.kind === 'stock' && !base?.site ? companyDesign({ ...tower, siteStudy: true }) : undefined
  const choice = !!alternate?.site
  return { street, original, base, alternate, choice }
}
