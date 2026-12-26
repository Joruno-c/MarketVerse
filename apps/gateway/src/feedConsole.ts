import { individualChecks, verifyFeeds, type IndividualCheck } from './acceptance'
import { accountIds, accounts, localSettings, validCredential } from './feedSettings'

export type ConsoleIO = {
  out: (message: string) => void
  ask: (label: string, hidden?: boolean) => Promise<string>
}

const tests: Record<IndividualCheck, string> = {
  finnhub: 'Finnhub 美股 · 主动重连和完整分钟',
  tushare: 'Tushare 港股 · 日终和历史日线',
  'eodhd-us': 'EODHD 美股 · 延迟快照和日线',
  'eodhd-cn': 'EODHD A 股 · 延迟快照和日线',
  'hk-live': '港股试点 · 仅检查授权、订阅与新成交',
  'eodhd-hk': 'EODHD 港股 · 备选延迟快照和日线',
}

export function parseFlags(args: string[]) {
  if (args.length === 0) return { mode: 'public' } as const
  if (args.length !== 1) return
  const flag = args[0]
  if (flag === '--status') return { mode: 'status' } as const
  if (flag === '--setup') return { mode: 'setup' } as const
  if (flag === '--personal') return { mode: 'personal' } as const
  const only = individualChecks.find((name) => flag === '--only=' + name)
  if (only) return { mode: 'single', only } as const
}

function status(state: ReturnType<typeof localSettings>, out: ConsoleIO['out']) {
  out('\nMarketVerse · 本机行情配置  |  仅检查本机，未联网')
  state.report().forEach((line) => out('  ' + line))
  if (state.keys.us.toLowerCase() === 'demo')
    out('  请清空 FINNHUB_API_KEY 后重启，可恢复 EODHD 美股。')
  out(
    '  内置美股  ' +
      (state.keys.us
        ? 'Finnhub'
        : state.keys.eod && state.keys.eod.toLowerCase() !== 'demo'
          ? 'EODHD'
          : 'EODHD 公开样本'),
  )
  out(
    '  内置港股  ' +
      (state.hkLiveEnabled
        ? state.hkEod || (state.hkOpenD && state.hkLiveKey)
          ? '开关冲突，港股推送未核实'
          : state.hkOpenD
            ? '富途 OpenD · 5 个港元柜台，仅最新成交，权限未核实'
            : '试点协议未核实，未开通'
        : state.hkEod
          ? 'EODHD 延迟快照'
          : 'Tushare 日终') +
      (state.fromEnv('hkVendor') ? ' · 系统环境变量优先' : ''),
  )
  out('模拟城市可离线运行。加密资产、外汇和美股公开样本无需个人密钥。')
}

export async function runCheck(
  dir: string,
  out: ConsoleIO['out'],
  mode: 'public' | 'personal' | IndividualCheck,
) {
  const only = mode === 'personal' || mode === 'public' ? undefined : mode
  const state = mode === 'public' ? undefined : localSettings(dir)
  const hkVendor = state?.hkEod ? ('eodhd' as const) : ('tushare' as const)
  const keys = state && {
    ...state.keys,
    hkVendor,
    hkLiveEnabled: state.hkLiveEnabled,
    hkOpenD: state.hkOpenD,
    hkLiveKey: state.hkLiveKey,
  }
  if (mode === 'personal' && keys?.hkLiveEnabled) {
    out('港股推送需单独运行 --only=hk-live。请按来源逐项验收，未联网。')
    return 1
  }
  if (only) out('仅验收 ' + tests[only] + '。单项结果不代表全部通过。')
  else if (keys)
    out(
      '检查 3 项公开来源和 4 项个人授权，港股按本机选择验证 ' +
        (state?.hkEod
          ? 'EODHD 延迟行情，不含 Tushare。预计使用 21 次个人 EODHD 额度。'
          : 'Tushare 日终行情，不含 EODHD 港股。预计使用 14 次个人 EODHD 额度。'),
    )
  else out('仅检查公开行情，不读取个人授权。')
  if (only === 'hk-live')
    out(
      keys?.hkOpenD
        ? '连续交易时段仅连接本机 OpenD。请先登录并预留 5 个免费订阅名额，权限未核实前不接收成交。'
        : '试点协议与权限未核实。未选择 OpenD，不发起港股推送请求。',
    )
  else if (keys) out('本次会使用已选来源的账户额度。')
  if (!only || only === 'finnhub') out('等待重连和完整分钟，约需两分钟。时间差包含休市及上游延迟。')
  const rows = await verifyFeeds(
    keys,
    undefined,
    (row) => {
      out([row.at, row.ok ? '通过' : '未通过', row.name, row.evidence].join(' · '))
    },
    only,
  )
  const passed = rows.filter((row) => row.ok).length
  const expected = only ? 1 : keys ? 7 : 3
  out('本次通过 ' + passed + ' / ' + expected + ' 项。')
  return passed === expected && rows.length === expected ? 0 : 1
}

export async function manageFeeds(
  dir: string,
  io: ConsoleIO,
  interactive: boolean,
  check = runCheck,
) {
  const { out, ask } = io
  for (;;) {
    const state = localSettings(dir)
    status(state, out)
    if (!interactive) return
    out('\n1  设置 Finnhub    2  设置 EODHD    3  设置 Tushare    4  切换港股来源')
    out('O  富途 OpenD 港股试点 · 启用或切回日终 / 延迟行情')
    individualChecks.forEach((name, i) =>
      out((name === 'hk-live' ? 'L' : String(i + 5)) + '  检查 ' + tests[name]),
    )
    out('P  检查公开行情    0  退出')
    const choice = (await ask('输入选项并回车')).toLowerCase()
    if (!choice || choice === '0') return
    if (choice === 'o') {
      if (state.fromEnv('hkLive') || state.fromEnv('hkVendor') || state.fromEnv('hkOpenD')) {
        out('港股来源受系统环境变量控制，未修改 .env。')
        continue
      }
      if (state.hkLiveEnabled) {
        const next = (
          await ask('关闭推送并切回 EODHD 延迟（E）或 Tushare 日终（T），留空取消')
        ).toLowerCase()
        if (next !== 'e' && next !== 't') continue
        state.selectHK(next === 'e' ? 'eodhd' : 'tushare')
        out('已关闭试点。请确认所选来源有个人授权并重启。')
      } else if (state.hkLiveKey) {
        out('检测到旧试点密钥，未改动。请先手动清空 HK_LIVE_API_KEY。')
      } else {
        out('仅限本人私用。OpenD 须已登录并具备港股实时权限及 5 个空闲免费名额。')
        out('只读取最新成交，无完整分钟量和日线。启用后停止使用港股延迟来源，不自动切回。')
        if ((await ask('输入 Y 启用本机 OpenD，留空取消')).toLowerCase() !== 'y') continue
        state.selectHK('opend')
        out('已保存。重启后选港股真实行情，或在连续交易时段用 L 核验。')
      }
      continue
    }
    const id = /^[123]$/.test(choice) ? accountIds[Number(choice) - 1] : undefined
    if (id) {
      if (state.fromEnv(id)) {
        out('系统变量优先，请在系统环境变量中更新。未修改 .env。')
        continue
      }
      out(accounts[id].name + ' · 只填数据商的 API 密钥，勿填登录密码。')
      out('保存在本目录的 .env 明文文件中，只供本机使用。请勿分享已配置的目录。')
      const value = (await ask('粘贴密钥后回车，输入不会显示。留空取消', true)).trim()
      if (!value) continue
      if (!validCredential(value)) {
        out('未保存。请检查是否只粘贴了密钥，或参阅 docs/DATA_PROVIDERS.md 手动配置。')
        continue
      }
      if (
        (await ask('输入 Y 确认' + (state.keys[id] ? '替换' : '写入') + '此密钥')).toUpperCase() !==
        'Y'
      )
        continue
      state.save(id, value)
      out('已保存。请关闭正在运行的 MarketVerse 再重新启动。')
      continue
    }
    if (choice === '4') {
      if (state.hkLiveEnabled) {
        out('请先关闭 MARKETVERSE_HK_LIVE 并重启，再切换延迟来源。')
        continue
      }
      if (state.fromEnv('hkVendor')) {
        out('系统环境变量优先，请更新 MARKETVERSE_HK_EODHD。')
        continue
      }
      const provider = state.hkEod ? 'Tushare 日终' : 'EODHD 延迟快照'
      const key = state.hkEod ? state.keys.hk : state.keys.eod
      if (!validCredential(key)) {
        out('请先设置 ' + provider + ' 所需的个人密钥。')
        continue
      }
      out('只影响内置 6 只港股。重启后查询会消耗所选来源的额度，缺少权限不会自动换源。')
      if ((await ask('输入 Y 切换为 ' + provider)).toUpperCase() !== 'Y') continue
      state.save('hkVendor', String(!state.hkEod))
      out('港股来源已更新，请重启程序。')
      continue
    }
    const mode =
      choice === 'l'
        ? 'hk-live'
        : choice === 'p'
          ? 'public'
          : /^[5-9]$/.test(choice)
            ? individualChecks[Number(choice) - 5]
            : undefined
    if (!mode) {
      out('请输入菜单中的单个选项。')
      continue
    }
    if (mode === 'finnhub')
      out('请先关掉其他 Finnhub 连接，在美股交易时段复验。将两次查询 6 只股票并建立推送连接。')
    if (mode === 'tushare') out('将查询 6 只港股和腾讯日线，需要港股历史日线权限。')
    if (mode.startsWith('eodhd-')) out('将查询 6 只股票和 1 份日线，预计使用 7 次 EODHD 额度。')
    if (
      (
        await ask('输入 Y 联网检查' + (mode === 'public' ? '公开行情' : tests[mode]))
      ).toUpperCase() !== 'Y'
    )
      continue
    await check(dir, out, mode)
  }
}
