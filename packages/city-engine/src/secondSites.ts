// Additional studies for issuers that already have a product-inspired design.
// Kept out of the base directory so existing portfolio cities retain their look.
export const secondSite = {
  NVDA: [
    '三角天窗谷',
    '圣克拉拉 · 英伟达总部',
    '两片折起的屋面朝中庭落下。斜向格架和三角天窗让光落进深处，取意图形计算里最基本的三角面。',
  ],
  MSFT: [
    '林间步桥园',
    '雷德蒙德 · 微软总部园区',
    '隔着一条下沉通道，两组办公楼高低错开。沿着跨过通道的步行桥，可以从林荫广场走到玻璃中庭。',
  ],
  META: [
    '红杉屋顶园',
    '门洛帕克 · Meta MPK 21',
    '屋顶花园环绕着向下展开的露天庭院。高低平台上间隔布置树冠和光伏板，地面的公共通道一直通向内院。',
  ],
  TSLA: [
    '沙漠光伏厂',
    '斯帕克斯 · 特斯拉内华达超级工厂',
    '长条车间沿同一方向铺开，屋顶的光伏阵列之间留出检修通道。橙红色入口标出产线的起点。',
  ],
  WMT: [
    '林道木构院',
    '本顿维尔 · 沃尔玛新总部',
    '沿步道把几座木构楼围成一座小院。入口上方是挑出的遮阳板，木色立柱从门廊一直伸到屋檐。',
  ],
  V: [
    '湾畔阶园楼',
    '旧金山 · 使命岩 Visa 大楼',
    '公园的绿意沿着裙房的退台向上延伸。玻璃外墙在转角折向海湾，两侧能看到不同宽度的空中花园。',
  ],
  PG: [
    '俄亥俄双冠楼',
    '辛辛那提 · 宝洁总部',
    '两座浅石色塔楼的顶部各有一道四坡金属屋顶。塔冠下方露出高而细的窗列，两翼向街边层层退下。',
  ],
  HD: [
    '橙门仓库',
    '亚特兰大 · 家得宝早期仓储卖场',
    '把早期大开间卖场压缩进街角地块。橙色入口后面是两跨货仓，仓间的采光带把长屋面分开。',
  ],
  BAC: [
    '布莱恩特玻璃峰',
    '纽约 · 布莱恩特公园一号',
    '通高的玻璃表皮裹住错位的塔身。上部切出两道斜面，角上一条细长的竖线延伸到冠顶。',
  ],
  BA: [
    '总装机库',
    '埃弗里特 · 波音总装厂',
    '把曾经装配 747 的大型车间缩进一块地。厂房一侧是并排的高门，另一侧的采光带沿着总装线延伸。',
  ],
} as const

export type SecondSitePlan = keyof typeof secondSite
export function isSecondSitePlan(key: string): key is SecondSitePlan {
  return Object.hasOwn(secondSite, key)
}
