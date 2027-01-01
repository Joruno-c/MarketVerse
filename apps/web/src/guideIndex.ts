import { matchTopic, topics, type Topic } from './dottieGuide'

const sections = [
  [
    '市场与数据',
    [
      'start',
      'table',
      'directory',
      'groupQuote',
      'feed',
      'hours',
      'hkStream',
      'heat',
      'flow',
      'compare',
    ],
  ],
  ['个股与提醒', ['chart', 'intraday', 'plotControls', 'watch', 'assistant']],
  ['城市与视角', ['landmarks', 'closeup', 'street', 'building', 'focus', 'camera', 'settings']],
  ['个人城市', ['portfolio', 'replay', 'backup', 'privacy', 'safety']],
  ['设备', ['install', 'firstAnswer']],
] as const

// These are search synonyms, not financial intent rules. Typing never
// opens a tool, starts inference or submits a request.
const hints: Record<Topic, string> = {
  start: '入门 新手 初次 第一次 帮助 上手 教程',
  table: '行情表 查股 查价 查询 公司 搜索 排序 代码 选股 手机选股',
  directory:
    '扩大搜索 扩展搜索 股票目录 公开目录 精选以外 精选之外 搜不到 查不到 找不到 更多股票 未收录',
  groupQuote:
    '多股查价 批量取价 粘贴股票代码 表格 多行 多个代码 逗号 一次查几只股票 一起查 同时查 AShareAPI',
  feed: '数据源 延迟 缺价 行情源 联网 停牌 断线 网络 报价 刷新 更新 汇率 外汇 美股 加密货币 A股',
  hours:
    '开市 收市 开盘 收盘 美股 港股 A股 时差 市场时钟 午休 休市 交易日历 早收 半日市 竞价 复市 交易时间',
  hkStream: '港股 行情 OpenD 富途 权限 逐笔 推送 延时 日终',
  heat: '热图 市场 热力 分布 色块 板块',
  flow: '资金流 资金流向 流入 流出 主力 净额 行业',
  compare: '多股对比 相对表现 比较 多只股票',
  chart: 'K线 走势 日线 技术指标 周线 专业K线 蜡烛 成交量 MA MACD RSI 图表',
  intraday: '分时图 日内 分钟 走势 空白',
  watch: '自选股 盯盘 监控 提醒 星标 收藏 关注',
  firstAnswer: '首答 首次回答 提前校验 模型校验 英特尔 Intel 预读 预热 等待',
  plotControls: '横屏 竖屏 逐点 逐根 选日期 转屏 读图',
  assistant: 'Dottie AI解读 操作索引 本地大模型 一键安装 本机核对',
  landmarks:
    '三地市值500 地标 大楼 企业 总部 原型 造型 双造型 单造型 建筑图鉴 建筑图册 按楼找公司 按外观找公司 看图找公司 建筑看点 大楼长什么样 设计灵感 实景取材 街区',
  closeup: '建筑特写 看特写 模型特写 放大 屋顶 俯看 基座 立面 楼体标识',
  street: '街区优先实景取材 业务意象 换造型 选择外观',
  building: '市值 股价 高度 建筑 成长 基准价 量价 波动率 换手率 VWAP',
  focus: '半透明 遮挡 看清 聚焦 复位 恢复全城',
  camera: 'WASD 方向键 平移 移动 镜头 触屏 拖拽 鼠标 旋转 拍照 天气 缩放',
  settings: '显示设置 轻量 WebGL 性能 低帧率 流畅 掉帧 画质',
  portfolio: '个人投资组合 持仓 账本 交易流水 录入 导入 CSV 现金 盈亏 我的帝国',
  replay: '回看 历史 时间轴 回放 建造 快照 对照',
  backup: '保存 导出 备份 JSON 迁移 恢复数据 换机',
  privacy: '分享 展馆 公开 社区 隐私 安全 密钥 信息 上传',
  safety: '投资建议 风险 买卖 下单 预测',
  install:
    '安装包 安卓 APK Android 苹果 iOS iPhone iPad Mac macOS Xcode PC Windows Linux 启动 升级 下载 更新软件',
}
const clean = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·?？._-]+/g, '')
export function guideMatches(query: string) {
  const term = clean(query)
  const preferred = term ? matchTopic(term) : undefined
  const grouped = sections.flatMap(([label, items]) => {
    const keys = items.filter(
      (k) =>
        !term ||
        clean(label).includes(term) ||
        clean(topics[k]).includes(term) ||
        hints[k]
          .split(' ')
          .some((alias) =>
            /^[a-z]+$/.test(term) ? clean(alias) === term : clean(alias).includes(term),
          ),
    )
    return keys.length ? [{ label, keys }] : []
  })
  if (!grouped.length && preferred) return [{ label: '相关操作', keys: [preferred] }]
  return grouped
}
