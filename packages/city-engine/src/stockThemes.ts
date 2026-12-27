import { glazing } from './companyShapes'

// Each entry describes a structural feature which survives both levels of
// detail. Keep the copy next to the layout parameters used by stockShapes.
export const stockThemes = {
  银行: '两列金库墙托起圆形顶章',
  证券: '环形行情屏上方分立两间交易室',
  保险: '两片护翼拱卫中间的玻璃塔',
  资管: '三册账簿般的楼翼依次排开',
  地产: '主楼与住宅副楼隔着一座花园平台',
  购物: '两排商铺围住椭圆采光顶',
  酒店: '客房双翼之间连着一座观景廊',
  商务: '玻璃办公塔旁伸出两间阶梯式会议厅',
  芯片: '芯片台旁并列着圆形晶圆盘和散热机房',
  软件: '两道方括号般的侧楼夹住代码工作室',
  云计算: '两座云端机房分立在中央通风井两侧',
  电子: '三片带触点的插板从机座竖起',
  光学: '变焦镜筒托着层层收拢的圆镜片',
  通信: '中继机房旁立起一面碟形天线',
  互联网: '两座网络节点由空中交换廊相连',
  传媒: '演播厅旁高高低低地立着两面影墙',
  制药: '两间胶囊形制剂车间连着包装间',
  生物: '高低培养塔旁有独立观察室',
  医疗器械: '检查舱外侧伸出一道扫描环',
  医疗服务: '两翼诊疗楼交叉成十字，中央设圆形采光厅',
  食品: '两座收口料斗排在加工车间前',
  饮料: '灌装厅旁立着一座收颈瓶形塔',
  酿造: '酒坊的圆形发酵厅上叠起两层铜檐',
  农业: '两座粮仓与狭长提升井并排',
  机械: '机台托着圆形转轴和一间控制室',
  电气: '成对的圆筒线圈夹住配电楼',
  工程: '桁架立柱把横臂伸到施工楼上方',
  轨道: '两排采光站棚沿调度楼平行延伸',
  航空: '两片后掠翼从细长的机身展厅伸出',
  汽车: '流线形展厅上叠起座舱与车顶天窗',
  汽配: '一对轮毂形测试台立在试制楼旁',
  航运: '两侧吊架托着横跨码头的起重梁',
  石油: '渐收的井架两旁分列储罐和机房',
  化工: '两根精馏柱和一座储罐围合工艺区',
  采矿: '梯形矿台上升起井架与提升机房',
  钢铁: '一对高炉在轧钢厅旁并肩而立',
  火电: '汽机房后竖起两根渐细的烟囱',
  水电: '倾斜坝面连接上游机房与坝下水槽',
  光伏: '三排光伏板随屋面逐级抬升',
  风电: '两座竖轴风机与控制楼错落布置',
  零售: '卖场上方伸出两排采光天窗',
  电商: '两组立体货架之间架着分拣平台',
  餐饮: '圆形餐厅向外挑出宽檐，上层留出采光窗',
  服饰: '三片立起的织带扇形展开',
  家电: '两台换热机组分列在通风廊两边',
  文娱: '环形看台向外展开，顶上覆盖浅穹顶',
  物流: '两座坡顶仓库背靠长条调度厅',
  公用: '束腰冷却塔紧邻一座长条控制楼',
  电池: '电芯成组排开，边上是测试楼',
  材料: '三层晶体切面围绕同一根轴线旋转',
  环保: '圆形沉淀池上横跨一座检修桥，旁边是处理楼',
  综合: '花园平台上分立着一高一低两座办公塔',
  船舶: '外扩的船体上升起驾驶台与尾部排气筒',
  造纸: '两筒卷纸与狭长的压纸车间并列',
  矿冶: '收口矿仓和冶炼炉立在同一座矿台上',
  燃气: '圆形储气柜和调压塔共用一座调度室',
  交通: '双柱托起横跨地块的高架通道',
  数据中心: '两座机柜楼各在屋顶装有冷却风机',
  网络安全: '两片向外张开的护墙挡在机房前',
  支付: '两张交错的卡片托起圆形清算厅',
  教育: '两排书架式教学楼围着钟塔',
  建筑材料: '长条板材错缝叠放，形成悬挑楼层',
  机器人: '圆形基座上装着立柱和悬臂',
  广告: '两块折角灯箱围住竖向展示塔',
  烟草: '两列烘房与长条封装车间相邻',
  能源设备: '成对的涡轮机舱分列在配套厂房两侧',
  珠宝: '宝石形玻璃厅在金属底座上先放后收',
} as const

export type StockTheme = keyof typeof stockThemes

// Four different street sections. The workshop gets a deep hall and tall
// equipment; for a financial office the main shaft occupies more of the lot.
// Keep all scale changes local to a building's envelope, never its price peak.
export const streetSections = {
  tower: { label: '竖向塔楼', lower: 0.06, width: 0.84, copper: [0.87, 0.68, 0.37] },
  yard: { label: '通廊厂区', lower: -0.053, width: 0.97, copper: [0.85, 0.53, 0.29] },
  research: { label: '研发园区', lower: -0.02, width: 0.93, copper: [0.56, 0.76, 0.88] },
  court: { label: '露台街区', lower: 0.029, width: 1, copper: [0.83, 0.62, 0.48] },
} as const
const sections: Record<StockTheme, keyof typeof streetSections> = {
  银行: 'tower',
  证券: 'tower',
  保险: 'tower',
  资管: 'tower',
  地产: 'court',
  购物: 'court',
  酒店: 'court',
  商务: 'tower',
  芯片: 'research',
  软件: 'research',
  云计算: 'research',
  电子: 'research',
  光学: 'research',
  通信: 'tower',
  互联网: 'research',
  传媒: 'court',
  制药: 'research',
  生物: 'research',
  医疗器械: 'research',
  医疗服务: 'court',
  食品: 'yard',
  饮料: 'yard',
  酿造: 'court',
  农业: 'yard',
  机械: 'yard',
  电气: 'yard',
  工程: 'yard',
  轨道: 'yard',
  航空: 'yard',
  汽车: 'research',
  汽配: 'yard',
  航运: 'yard',
  石油: 'yard',
  化工: 'yard',
  采矿: 'yard',
  钢铁: 'yard',
  火电: 'yard',
  水电: 'yard',
  光伏: 'research',
  风电: 'yard',
  零售: 'court',
  电商: 'court',
  餐饮: 'court',
  服饰: 'court',
  家电: 'research',
  文娱: 'court',
  物流: 'yard',
  公用: 'yard',
  电池: 'research',
  材料: 'research',
  环保: 'yard',
  综合: 'tower',
  船舶: 'yard',
  造纸: 'yard',
  矿冶: 'yard',
  燃气: 'yard',
  交通: 'yard',
  数据中心: 'research',
  网络安全: 'research',
  支付: 'tower',
  教育: 'court',
  建筑材料: 'yard',
  机器人: 'research',
  广告: 'court',
  烟草: 'yard',
  能源设备: 'yard',
  珠宝: 'court',
}
export function stockSection(theme: StockTheme) {
  return streetSections[sections[theme]]
}

// Wording follows the four height ranges of the foundation, from the
// lowest third of the occupied section to just above its midpoint.
// prettier-ignore
const foundations = [
  ['两座矮墩架起临街门楼', '并立的桥墩围出挑空门厅', '两座桥墩在楼身中段合拢', '高挑的双柱托起上层平台'],
  ['楼脚逐层退成台阶', '沿街裙楼分三层退台', '层层露台延伸到楼身中段', '宽大的退台占据下半座楼'],
  ['低矮的中心柱托起宽台', '中央塔柱向外挑出平台', '塔柱在楼身中段展开成平台', '高耸的中心柱托起悬挑平台'],
  ['楼脚围着一圈椭圆裙楼', '椭圆裙楼向上逐渐展开', '椭圆塔身在中段向外舒展', '高挑的椭圆塔座向上展开'],
  ['偏置的裙楼让出小庭院', '两座裙楼错开围出庭院', '偏置的主楼从庭院一侧升起', '庭院旁的高楼向外挑出大平台'],
  ['三片错位的楼板叠成矮台', '裙楼分三段交错堆叠', '楼身下半段左右交替错开', '三段高楼沿同一轴线轮流错开'],
  ['两座矮楼错开留出采光缝', '错位的两翼隔着采光缝相望', '两翼分立到楼身中段才合拢', '高挑的双翼围出狭长采光缝'],
  ['矮裙楼收腰后向外挑檐', '裙楼向内收腰再逐渐展开', '束腰的塔座在中段挑出宽檐', '高塔座从窄腰向上展开成宽檐'],
]

const facades = [
  '方窗成排展开',
  '竖向细肋分隔窄窗',
  '深色腰线横贯窗间',
  '宽幅玻璃窗连成一片',
  '幕墙上交织着菱格',
  '横向窗带绕过外墙',
  '铜色电路纹爬上幕墙',
]
const fronts = [1, glazing.lattice, 3, glazing.ribbon, 2, 1, glazing.circuit, 0]

// Four octal digits select an invertible combination of foundation,
// proportions, equipment layout and orientation. Stagger adjacent catalogue
// entries so that successive plans also differ in section and roof line.
export function stockParameters(variant: number) {
  const base = variant & 7
  const shoulder = ((variant >> 3) + 3 * base) & 7
  const equipment = ((variant >> 6) + 5 * shoulder + 3 * base) & 7
  const turn = ((variant >> 9) + 3 * equipment + shoulder) & 7
  const front = fronts[(turn + shoulder) & 7]
  return { base, shoulder, equipment, turn, front }
}

export function stockFeatures(theme: StockTheme, variant: number) {
  const { base, shoulder, front } = stockParameters(variant)
  return foundations[base][shoulder >> 1] + '，' + facades[front] + '，' + stockThemes[theme] + '。'
}
