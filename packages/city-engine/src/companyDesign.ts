import { fundFamily } from './fundShape'
import { hkRestrictedCounter, matchesInstrument } from '@marketverse/shared'
import { buildingDesign, type BuildingDesign } from './industry'
import type { Tower } from './layout'
import { matchesListing } from './markIdentity'
import { stockFeatures, stockSection } from './stockThemes'
import { topCompanies } from './topCompanies'
import { isSitePlan, newSites, studyLocation, type SitePlan } from './sites'
import { isSecondSitePlan, secondSite, type SecondSitePlan } from './secondSites'

type Listing = Pick<Tower, 'id' | 'market' | 'symbol' | 'sector' | 'industry' | 'siteStudy'> & {
  kind: Tower['kind'] | 'security'
}
export type CompanyDesign = Readonly<{
  title: string
  inspiration: string
  bespoke: boolean
  site?: string
  section?: string
}>

// Each listing has its own brief. Where a workshop already models the
// equipment in the brief, fit it to this parcel instead of duplicating it.
// The other entries have dedicated floor plans in companyShapes.ts.
// prettier-ignore
export const companyPlans = {
  NVDA: ['并行算芯塔', '把图形处理器拆成建筑，中央芯片高出台面，两翼排开散热鳍片。'],
  AAPL: ['环园研发楼', '取意 Apple Park 的圆环与内院。银白挑檐环抱一座下沉花园。'],
  MSFT: ['四窗云园', '四座玻璃机房高低错落，十字花园把它们连成一座云园。风机与绿化平台穿插在屋顶。', '云计算中心'],
  AVGO: ['互连芯桥', '把芯片互连放大成玻璃桥，两端分设交换机房与接口塔。'],
  GOOGL: ['湾景光棚', '从湾景园区的起伏屋面取意。彩色玻璃连廊横跨花园，连接两座高低不同的采光棚。'],
  META: ['空中社交花园', '将社交网络画成空中街道，两条绿化连廊连接对角的办公楼。'],
  NFLX: ['流媒体片场', '把连续画帧竖起，错开的三块片墙围住放映厅。'],
  DIS: ['光影剧场', '环形银幕绕过椭圆剧场，采光穹顶覆盖舞台上方。', '文娱'],
  AMZN: ['雨林温室', '从西雅图的玻璃温室取意。三座网壳花房依偎在办公楼前，一条架空物流通道穿过园区。'],
  TSLA: ['电驱超级工厂', '光伏顶棚覆盖三座装配车间。金属桁架横跨低矮的试车厅，露出红色设备井。'],
  MCD: ['街角快餐厅', '金色挑檐向外伸展，环形餐厅围着中央天窗。', '餐饮'],
  HD: ['家装材料馆', '取意建材卖场，橙色大门后排列着高低不同的坡屋顶货仓。'],
  JPM: ['公园大道阶塔', '取意公园大道的退台塔楼，用层层收窄的玻璃楼身和外露斜撑表现。'],
  V: ['卡片清算楼', '三片卡形大厅彼此错开，中间的金属接点连接支付网络。'],
  BAC: ['棱顶银行大厦', '把银行的门廊、逐层退台的办公楼和尖顶收在同一座塔里。', '金融'],
  GS: ['交易环厅', '围绕交易大厅叠起环形行情屏，让办公楼从后侧升起。', '证券交易'],
  LLY: ['注射笔实验楼', '并列的细长圆筒和分段外壳借鉴注射笔，底部共用一座实验室。'],
  JNJ: ['双翼医疗中心', '诊疗翼与研究翼交叉，医疗标记居中落在圆形顶盖上。', '医疗健康'],
  UNH: ['健康服务环廊', '两栋服务楼由环形接待厅相连，天窗朝向中央庭院。'],
  ABBV: ['生物制剂双塔', '两座高低相邻的圆塔在顶层收窄，像一对培养瓶。', '生物制品'],
  XOM: [newSites.XOM[0],newSites.XOM[2]],
  CVX: ['海湾储运港', '以油品储运为线索，弧形储罐与两道折角栈桥分居前后。'],
  COP: ['勘探井场', '将油气勘探井架、管汇和储罐集中在同一块作业台上。', '油气田'],
  SLB: ['测井技术站', '将测井仪器做成一组细长的探管，架在带平台的服务楼旁。'],
  GE: ['涡轮试验台', '把航空发动机竖立在试验台上，环形进气口露出扇叶和中央锥体。'],
  CAT: ['履带装配厂', '两道深色履带夹着宽大的装配台，黄色驾驶室偏向一边。'],
  BA: ['机翼总装厅', '中央机身形大厅两侧展开一对后掠翼，尾部升起狭长的控制塔。'],
  UPS: ['包裹分拣仓', '将货车月台、分拣车间和调度楼排成前后三列。', '物流枢纽'],
  WMT: ['全景零售中心', '把连锁卖场拉成一座通透的大堂，上层是三排采光天窗。', '连锁零售'],
  COST: ['会员仓储店', '成排货架化作两侧仓楼，中间留出通高的采光通道。'],
  PG: ['日化灌装线', '两侧的灌装筒共用一座动力楼，前排横置一条包装线。'],
  KO: ['曲线瓶塔', '让玻璃幕墙在腰部收紧，向上扩成瓶肩，再收束为细颈和瓶盖。'],
  PLD: ['物流园天井', '两排长仓隔着装卸通道相对，屋面分成光伏区与通风区。'],
  AMT: ['通信桅杆塔', '高低两圈天线平台从桅杆向外挑出，下方是渐收的设备机房。', '通信服务'],
  EQIX: ['互联机房群', '将互联机房排成前低后高的两排，中央玻璃通道连起四面设备墙。', '云计算中心'],
  SPG: ['购物庭院', '两翼购物楼首尾相接，玻璃长廊围出敞开的中央庭院。', '地产信托'],
  NEE: ['风能试验园', '以风电业务为线索，把竖轴叶片架在发电控制室上方。', '风电'],
  DUK: ['双曲冷却站', '两座束腰冷却塔与侧面的电力控制楼相邻。', '公用事业'],
  SO: ['南方发电厂', '长条汽机房前并列两台发电机，后方升起一对排气筒。'],
  AEP: ['跨区输电站', '以输电网为灵感，让双层横担和绝缘子伸出桁架塔身。', '电力供应'],
  LIN: ['气体分离塔', '借鉴工业气体分离设备，把带环箍的精馏柱与储气罐并排布置。', '化工'],
  NEM: ['黄金竖井', '阶梯状矿台向井架汇合，表现黄金开采的提升设备。', '采矿'],
  FCX: ['铜矿阶台', '交错的矿石切面逐层内收，把铜色层理留在外沿。', '原材料'],
  SHW: ['涂料色卡楼', '把涂料样卡错开成扇形，顶端保留三道平行的金属压条。'],

  '0700.HK': ['滨海连廊双塔', '取意腾讯滨海大厦。高低双塔之间横跨三道铜色连廊，层间仍能望见天空。'],
  '0941.HK': ['蜂窝基站群', '把移动通信的蜂窝单元分成三座圆塔，顶部的发射平台高低呼应。'],
  '9999.HK': ['音轨工作室', '四列录音室像起伏的音量柱，底部连成一座播放厅。'],
  '1024.HK': ['竖屏影棚', '让竖屏式摄影棚正对街道，镜头形的圆楼探出侧墙。'],
  '9988.HK': ['云上集市', '两排市场楼之间留出露天街巷。橙色天桥将商铺串在一起，上层是云计算机房。'],
  '3690.HK': ['骑手驿站', '把配送路线变成折返的空中平台，沿途设置圆形取餐站。'],
  '9618.HK': ['自动分拨中心', '立体货架围绕中央输送廊，三层分拨台逐级向外挑出。'],
  '9888.HK': ['检索镜塔', '从空中俯看，圆形检索厅和斜伸的长廊组成放大镜。'],
  '1810.HK': ['镜组研发楼', '以手机背板为屋面，角落的方形台座上嵌入三枚圆形镜头。'],
  '0981.HK': ['晶圆制造台', '晶圆切割线围绕中央芯片，旁边排列洁净室与附属机房。', '半导体'],
  '0992.HK': ['开合电脑楼', '薄片式显示楼立在扁平键盘楼后侧，转轴沿两者交界处展开。'],
  '2382.HK': ['变焦光学塔', '层层变焦环逐渐伸出镜筒，最上方嵌入玻璃镜片。', '光学'],
  '0005.HK': ['悬挂银行大厦', '取意香港汇丰总行大厦。玻璃办公层夹在银白桅杆之间，横梁露出斜撑。'],
  '0939.HK': ['基建门楼', '以建设和金融为线索，用两座门柱托起跨越中庭的金库大厅。'],
  '1398.HK': ['工字金融楼', '从楼顶看，平行的两排办公楼由一条直廊连成工字。'],
  '0388.HK': ['海港交易堂', '借鉴交易大厅的开阔空间，用铜柱托起收分的玻璃顶与圆形金章。', '结算中心'],
  '1299.HK': [newSites['1299.HK'][0], newSites['1299.HK'][2]],
  '2318.HK': ['云端棱塔', '取意平安金融中心的收分轮廓，四道银色角柱向尖顶汇拢。'],
  '2628.HK': ['年轮保障馆', '围绕寿险保障主题，把层叠的圆形办公楼做成年轮。'],
  '2601.HK': ['太平洋帆楼', '前后错开的两片风帆环抱共享大厅，取意海上保险。'],
  '1211.HK': ['刀片电池车间', '电池单元并排插入装配台。弧形金属顶棚下，铜制汇流条连接各个单元。'],
  '0175.HK': ['轮毂试验馆', '把两枚轮毂横放在车间上方，露出金属辐条和轴心。', '汽车零部件'],
  '2015.HK': ['家庭汽车展馆', '椭圆展厅层层收拢，顶上用一整块天窗表现车顶轮廓。', '汽车'],
  '9868.HK': ['飞行出行馆', '四个圆形旋翼平台围绕中央座舱，取意对空中出行的探索。'],
  '0883.HK': [newSites['0883.HK'][0], newSites['0883.HK'][2]],
  '0857.HK': ['油田集输站', '主处理塔通过架空管道连向两座错高的圆形储罐。', '能源'],
  '0386.HK': ['炼油精馏园', '铜色管道沿着精馏塔升高，旁边留出独立的储料区。', '化工'],
  '1088.HK': ['煤炭提升井', '煤矿井架与提升机立在逐级退台的深色矿台上。', '采矿'],
  '0016.HK': [newSites['0016.HK'][0], newSites['0016.HK'][2]],
  '1113.HK': ['长街住宅楼', '用贯通楼层的阳台和花园副楼表现住宅开发。', '房地产'],
  '0823.HK': ['邻里天街', '两片零售楼之间架起玻璃长廊，朝内围出开放天井。', '地产信托'],
  '1109.HK': [newSites['1109.HK'][0], newSites['1109.HK'][2]],
  '2269.HK': ['培养罐车间', '两座生物反应塔并列，肩部下方各有两道金属腰环。', '生物制品'],
  '1177.HK': ['制剂胶囊楼', '两座胶囊形制药车间以椭圆采光窗收顶。', '制剂生产'],
  '1093.HK': ['药片研究所', '交叠的椭圆实验层像排开的药片，围绕中央轴线旋转。', '生物科技'],
  '6618.HK': ['医药配送楼', '临街药房连接侧面配送楼，双色胶囊位于天窗上。', '医药流通'],
  '2020.HK': ['跑道运动场', '椭圆形场馆上叠起跑道，中间下沉的绿色内场向天空敞开。'],
  '2331.HK': ['运动织带楼', '把运动服饰的织带转成多面楼层，使外沿逐层偏转。', '服饰'],
  '9992.HK': ['积木玩具馆', '像打开一摞玩具盒，错开的方盒和悬挑盒盖露出展示橱窗。'],
  '1876.HK': ['麦芽酿造厂', '三座收颈的发酵罐沿街排列，后侧设独立灌装楼。', '灌装'],
  '0002.HK': ['海港电网塔', '输电横担、桁架和四串绝缘子悬在电力控制楼上方。', '电力供应'],
  '0003.HK': ['城市储气站', '两层圆形储气柜之间用细柱围合，下方铺开燃气调度室。'],
  '0006.HK': ['海岸电力站', '两座冷却塔前后呼应，窄长的控制室靠在侧面。', '公用事业'],
  '0066.HK': ['双线地铁站', '两条平行轨道穿过采光站棚，调度楼沿站台一侧升起。', '轨道交通'],

  '600519.SH': ['赤水酒坊', '沿赤水河畔的酒坊屋脊取意。层层青瓦挑出白墙，屋顶点上一枚朱红封印。'],
  '000858.SZ': ['五粮重檐阁', '圆形发酵大厅上叠起两层铜色坡檐，顶上点一颗金色宝珠。', '酿造'],
  '600887.SH': ['乳品冷藏站', '三个洁净储奶罐高低排列，背靠一座冷藏车间。', '灌装'],
  '603288.SH': ['调味酿制车间', '两座料斗汇入中央混料机，前方是成品传送带。', '食品加工'],
  '688981.SH': ['晶圆洁净厂', '把圆形晶圆台夹在两排洁净室之间，前侧留出切割工位。'],
  '002475.SZ': ['精密连接器楼', '三块插板从底座竖起，金属接点与导线沿板边排布。', '电子仪器'],
  '603501.SH': ['感光阵列塔', '把图像传感器化作四枚圆形微透镜，嵌在方形晶片上。'],
  '688256.SH': ['智能算阵楼', '四块计算单元从中央芯片基板升起，形成高低错落的并行阵列。'],
  '300750.SZ': ['电芯模组园', '在长条动力楼旁放置四个储能电芯，顶部用铜色汇流排连接。', '电池'],
  '002594.SZ': ['刀片电驱工厂', '横排的薄片电芯接入侧面的测试楼，弧形金属屋顶盖住电驱产线。'],
  '601012.SH': ['光伏硅片楼', '三排狭长楼翼逐级降低，为每一排屋面留出独立的采光面。', '新能源'],
  '300274.SZ': ['逆变器机房', '两座电力变换塔夹住散热片，屋顶用成组风机排热。'],
  '601398.SH': ['工字金库', '取意工字布局，把高低两翼和中央金库连在一起。'],
  '600036.SH': ['海上招银塔', '从帆船取意，两片弧形风帆向高处收拢，底部共用船形大厅。'],
  '601318.SH': ['鹏城金融尖塔', '取意深圳平安金融中心，四角竖肋沿退台塔身向棱锥尖顶汇聚。'],
  '601288.SH': ['麦穗银行大厅', '用成排的竖向铜柱表现麦秆，金色圆章覆盖中央金库。', '商业银行'],
  '600941.SH': ['移动通信枢纽', '围绕一根通信主塔排列三座蜂窝机房，顶部是圆形中继平台。'],
  '601728.SH': ['电信中继塔', '圆形发射平台环绕细长的通信主轴，下方是收窄的设备层。', '通信服务'],
  '600050.SH': ['互联双环楼', '两座圆形机房一前一后，架空交换廊把两组通信环相连。'],
  '000063.SZ': ['天线测试楼', '碟形天线的中央竖起馈源，旁边的窄楼容纳测试机房。', '通信设备'],
  '601766.SH': ['列车总装基地', '一道狭长的动车组车顶穿过两排检修车间，前端收成流线形。'],
  '600031.SH': ['重工装配车间', '高挑的装配楼旁排着三列坡顶车间，侧面设通风百叶。', '工程机械'],
  '601668.SH': ['高层建筑工地', '塔吊、配重与吊钩立在退台建筑的一侧。', '建筑工程'],
  '601919.SH': ['集装箱码头', '把港口门架搬到仓库顶上，双索吊具从上方提起货箱。', '航运'],
  '601857.SH': ['油气储运园', '在主管廊两侧交错布置三座储罐和一根集输塔。'],
  '600028.SH': ['石化裂解园', '两座高低裂解炉和一列细长的管廊围绕中央车间展开。'],
  '601088.SH': ['煤电联运站', '三座煤仓沿运输带排列，后方是一栋狭长的装车楼。'],
  '600938.SH': ['近海钻井台', '用四根桩腿抬高海上平台，一侧立起钻井架，另一侧留出作业甲板。'],
  '000333.SZ': ['智能家电馆', '方形家电机身内部嵌入上下两圈转筒，顶部露出风扇。'],
  '000651.SZ': ['空调换热站', '两排换热设备之间留出通风槽，圆形风机架在高低两侧。'],
  '600690.SH': ['对开门智造楼', '将冰箱双门做成一高一低两座白边楼翼，中央嵌入竖向灯槽。'],
  '601888.SH': ['免税购物廊', '两层商铺托起悬挑展厅，中央玻璃天窗向上收拢。', '商业街区'],
  '600276.SH': ['新药研发中心', '分层实验楼的天台布置排风管和独立实验设备。', '医药研发'],
  '300760.SZ': ['医学影像塔', '把医疗器械的扫描环架在实验塔周围，顶部是检查舱。', '医疗器械'],
  '603259.SH': ['旋转实验楼', '以新药研发为灵感，交替转向的两列实验舱围绕公用管井盘旋上升。'],
  '000538.SZ': ['本草制药阁', '从药柜和药材研磨器取意，层层木色挑檐托起圆形药钵。'],
  '601899.SH': ['金铜矿台', '用深浅不同的矿石切面和金色层理表现矿山开采。', '原材料'],
  '600309.SH': ['聚合反应园', '以化工反应设备为线索，三座圆形反应器围绕中央管塔。'],
  '600019.SH': ['钢铁双炉', '一对炉筒从钢厂升起，金属检修平台环绕炉身。', '钢铁'],
  '600547.SH': ['金矿井架', '矿区阶台逐步收窄，两根立柱把提升机房托到最高处。', '采矿'],
  '600900.SH': ['长江梯级电站', '以三峡枢纽的大坝和发电厂房为线索，把引水管与机房收进同一地块。', '水电'],
  '600886.SH': ['峡谷水电站', '双侧高坝夹住中央泄水面，三道引水槽通向坝脚的机房。'],
  '601985.SH': ['核能发电园', '圆顶厂房和束腰冷却塔分置两侧，中间留出机组连接廊。'],
  '600011.SH': ['火电汽机房', '三条采光屋脊围合汽机房，两个条纹排气筒从后侧升起。', '工业'],
} as const satisfies Record<string, readonly [string, string, BuildingDesign?]>

type Key = keyof typeof companyPlans
export type CompanyPlan =
  | {
      [K in Key]: (typeof companyPlans)[K] extends readonly [string, string] ? K : never
    }[Key]
  | StudioPlan
  | SitePlan
  | { readonly alternate: SecondSitePlan }

// These are entries in the larger exchange snapshot. Keep the listing and
// display names in the snapshot rather than making a second directory.
const studios = {
  NOC: '取意航天卫星。两片光伏翼从中央观测舱展开，一座收束的镜筒朝向天空。',
  TSM: '晶圆生产线围绕贯通的圆形采光井展开。横向层叠的硅蓝晶圆与银白设备层相间。',
  ASML: '从光刻设备的投影光路取意。分段镜筒收束在镀膜镜片下方，两侧设检修台和精密导轨。',
  GOOG: '两座采光棚像高低起伏的山脊，四段彩色玻璃在花园上方架起步行廊。',
  BABA: '把集市的两列店铺放在露天中庭两侧。错层的橙色通道通往顶部的云计算园区。',
}
type StudioPlan = keyof typeof studios

// Use the complete listing, never a company name, an ADR alias, or a
// punctuation-folded ticker. matchesInstrument also checks market and venue.
const themes = new Map(
  topCompanies.map(([symbol, exchange, theme, variant, title, intro, , , kind = 'stock']) => {
    const currency =
      exchange === 'HKEX' ? 'HKD' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CNY' : 'USD'
    const id = [exchange, kind, symbol.replaceAll('$', '_'), currency].join(':')
    const plan = isSitePlan(symbol)
      ? symbol
      : Object.hasOwn(studios, symbol)
        ? (symbol as StudioPlan)
        : undefined
    return [
      id,
      {
        title: plan && isSitePlan(plan) ? newSites[plan][0] : title,
        inspiration: plan
          ? isSitePlan(plan)
            ? newSites[plan][2]
            : studios[plan]
          : intro + stockFeatures(theme, variant),
        symbol,
        kind,
        market: currency === 'USD' ? 'US' : currency === 'HKD' ? 'HK' : 'CN',
        bespoke: true,
        form: undefined,
        plan,
        theme: plan ? undefined : { name: theme, variant },
      },
    ] as const
  }),
)

function stockListing(t: Listing) {
  if (t.kind !== 'stock' || t.market === 'CRYPTO' || !t.id.includes(':stock:')) return false
  const exchange = t.id.slice(0, t.id.indexOf(':'))
  const currency = t.market === 'HK' ? 'HKD' : t.market === 'CN' ? 'CNY' : 'USD'
  const { id, market, symbol, kind } = t
  return (
    !hkRestrictedCounter(t) && matchesInstrument({ id, market, symbol, kind, exchange, currency })
  )
}

function alternatePlan(t: Listing) {
  if (t.siteStudy && isSecondSitePlan(t.symbol) && themes.get(t.id)?.symbol === t.symbol) {
    const [title, , inspiration] = secondSite[t.symbol]
    return {
      title,
      inspiration,
      form: undefined,
      bespoke: true,
      plan: { alternate: t.symbol },
      theme: undefined,
    }
  }
}

export function companyPlan(t: Listing) {
  // The world view keeps a read-only listing's ID while giving its Tower
  // the stock rendering class. Never turn :security: into :stock: here.
  if (t.id.includes(':security:')) {
    if ((t.kind !== 'security' && t.kind !== 'stock') || hkRestrictedCounter(t)) return
    const row = themes.get(t.id)
    if (row?.kind === 'security' && row.symbol === t.symbol && row.market === t.market)
      return alternatePlan(t) ?? row
    return
  }
  if (!stockListing(t)) return
  const alternative = alternatePlan(t)
  if (alternative) return alternative
  const key = t.symbol as Key
  if (Object.hasOwn(companyPlans, key) && matchesListing(key, t.kind, t.id, t.market)) {
    const [title, inspiration, form] = companyPlans[key]
    return {
      title,
      inspiration,
      form,
      bespoke: true,
      plan: form ? undefined : (key as CompanyPlan),
      theme: undefined,
    }
  }
  const theme = themes.get(t.id)
  if (theme) return theme
  const form = buildingDesign(t)
  return {
    title: form,
    inspiration: '按行业选取轮廓，按挂牌编号固定楼身比例、楼层分段和幕墙细节。',
    bespoke: false,
    form,
    plan: undefined,
    theme: undefined,
  }
}

export function companyDesign(t: Listing): CompanyDesign | undefined {
  const design = companyPlan(t)
  if (design) {
    const { title, inspiration, bespoke } = design
    if (typeof design.plan === 'object')
      return { title, inspiration, bespoke, site: secondSite[design.plan.alternate][1] }
    const site = bespoke && themes.has(t.id) ? studyLocation(t.symbol) : undefined
    if (site) return { title, inspiration, bespoke, site }
    if (design.theme)
      return { title, inspiration, bespoke, section: stockSection(design.theme.name).label }
    return { title, inspiration, bespoke }
  }
}

export function modelTitle(t: Tower) {
  const company = companyDesign(t)
  if (company?.bespoke) return company.title
  const form = buildingDesign(t)
  if (form !== '指数基金') return form
  const theme = fundFamily(t)
  return theme ? theme + '双塔' : '基金双塔'
}

// Presentation only. Inputs are shared with valuation, replay and focus. A
// ticker without its matching listing and currency must never inherit a site.
export function streetArchitecture<T extends Tower>(towers: T[], preferSites: boolean) {
  if (preferSites !== true) return towers
  let result: T[] | undefined
  for (const [slot, t] of towers.entries()) {
    if (t.siteStudy || !isSecondSitePlan(t.symbol) || !themes.has(t.id)) continue
    const candidate = { ...t, siteStudy: true }
    if (typeof companyPlan(candidate)?.plan !== 'object') continue
    result ??= towers.slice()
    result[slot] = candidate
  }
  return result ?? towers
}
