import { useEffect, useMemo, useRef } from 'react'
import { ArrowLeft, ArrowUpRight, Building2, ChevronRight, Layers3, Radio } from 'lucide-react'
import { miniature } from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine'
import type { Market, WorldItem } from '@marketverse/shared'
import { Flag } from '../Controls'
import { ObservationManager } from '../growth/ObservationManager'
import { cities, markets } from '../state'
import { countChanges } from './mapModel'
import './districts.css'

const fmt = (n: number) => n.toLocaleString('en-US')
function Study({ items, wide = false }: { items: WorldItem[]; wide?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const sample = items.slice(0, 6)
  const key = sample.map((q) => q.id + q.industry + q.sector).join('|')
  const sampleRef = useRef(sample)
  sampleRef.current = sample
  useEffect(() => {
    const first = sampleRef.current[0]
    if (!first) return
    const observer = new IntersectionObserver(
      ([part]) => {
        if (!part.isIntersecting || !canvas.current) return
        const study = sampleRef.current.map((q) => ({
          ...q,
          industry:
            q.industry ??
            (q.market === 'US' && q.kind === 'security' && q.sector === '其他证券'
              ? q.category
              : undefined),
          kind: q.kind === 'security' ? ('stock' as const) : q.kind,
        }))
        miniature(canvas.current, first.market, study, wide)
        observer.disconnect()
      },
      { rootMargin: '120px' },
    )
    observer.observe(canvas.current!)
    return () => observer.disconnect()
  }, [key, wide])
  return (
    <canvas
      ref={canvas}
      className="ds-study"
      width={wide ? 570 : 310}
      height={wide ? 520 : 240}
      aria-hidden="true"
    />
  )
}
const summary: Record<Market, [string, string]> = {
  US: ['美国市场', '股票 · ETF · 上市证券'],
  HK: ['香港市场', '港股 · 基金 · 其他证券'],
  CN: ['沪深北市场', 'A 股 · 基金 · 债券'],
  CRYPTO: ['加密市场', '现货 · 协议 · 生态'],
}
const examples: Record<string, WorldItem[]> = Object.fromEntries(
  markets.map((m) => [
    m,
    quotes
      .filter((q) => q.market === m)
      .slice(0, 6)
      .map((q) => ({ ...q, kind: q.kind === 'cash' ? 'stock' : q.kind, category: '' })),
  ]),
)

export function Lobby() {
  return (
    <main className="app ds-lobby">
      <div className="ds-brand">
        <button
          onClick={() => {
            location.hash = ''
          }}
        >
          <ArrowLeft size={17} />
          <img src="/mark.svg" alt="" width={28} />
          MarketVerse
        </button>
        <span>全市场版图</span>
      </div>
      <div className="ds-content">
        <div className="ds-heading">
          <div>
            <h1>选择市场</h1>
            <p>进入市场，按行业探索你的金融城市。</p>
          </div>
          <div className="ds-process">
            <b>01</b> 市场 <ChevronRight size={13} /> 02 行业 <ChevronRight size={13} /> 03 街区
          </div>
        </div>
        <div className="ds-markets">
          {markets.map((m) => (
            <button
              className={'ds-market ds-' + m}
              key={m}
              data-testid={'atlas-' + m}
              onClick={() => {
                location.hash = 'atlas-' + m
              }}
            >
              <div className="ds-label">
                <Flag market={m} />
                {cities[m][0]}
                <ArrowUpRight size={19} />
              </div>
              <Study items={examples[m]} wide />
              <strong>{summary[m][0]}</strong>
              <span>{summary[m][1]}</span>
            </button>
          ))}
        </div>
        <div className="ds-notes">
          <Radio size={16} />
          选定后才联网查询该市场。建筑为示意图，实际覆盖以数据源为准。
        </div>
        <div className="ds-local-actions">
          <a className="ds-local" href="#atlas-file-CN">
            打开本机行情 CSV
          </a>
          <ObservationManager />
        </div>
      </div>
    </main>
  )
}
export function sectors(items: WorldItem[]) {
  const all = new Map<string, WorldItem[]>()
  for (const q of items) {
    const k = q.sector
    const list = all.get(k)
    if (list) list.push(q)
    else all.set(k, [q])
  }
  const pending = (s: string) => Number(/待分类|待核|未知|^其他|未分类/.test(s))
  return [...all].sort(
    ([a, l], [b, r]) =>
      pending(a) - pending(b) || r.length - l.length || a.localeCompare(b, 'zh-CN'),
  )
}
export function Neighbourhoods({
  items,
  market,
  size,
  enter,
  showAll,
}: {
  items: WorldItem[]
  market: Market
  size: number
  enter: (s: string) => void
  showAll: () => void
}) {
  const clusters = useMemo(() => sectors(items), [items])
  return (
    <div className={'ds-neighbourhoods ds-' + market} data-testid="neighbourhoods">
      <div className="ds-caption">
        <div>
          <h2>
            <Layers3 size={18} />
            选择{market === 'CRYPTO' ? '赛道' : '行业'} <span>共 {clusters.length} 组</span>
          </h2>
          <p>每区最多 {size} 栋，示意图仅展示建筑风格。选择后可进一步细分。</p>
        </div>
        <button onClick={showAll}>
          浏览完整目录 <ChevronRight size={15} />
        </button>
      </div>
      <div className="ds-cards">
        {clusters.map(([sector, rows]) => {
          const { up, down, flat } = countChanges(rows)
          const priced = rows.filter((i) => i.quote).length,
            base = up + down + flat
          return (
            <button
              className="ds-sector"
              data-testid="district"
              data-name={sector}
              key={sector}
              onClick={() => enter(sector)}
            >
              <Study items={rows} />
              <h3>{sector}</h3>
              <div className="ds-meta">
                {fmt(rows.length)} 项 · {fmt(Math.ceil(rows.length / size))} 区
              </div>
              <div className="ds-quote">{fmt(priced)} 项有报价</div>
              <div className="ds-goto">
                <Building2 size={14} />
                进入街区
                <ChevronRight size={14} />
              </div>
              {base > 0 && (
                <div
                  aria-label={'上涨 ' + up + '，平盘 ' + flat + '，下跌 ' + down}
                  className="ds-ratio"
                >
                  <i style={{ width: (up / base) * 100 + '%' }} />
                  <b style={{ width: (down / base) * 100 + '%' }} />
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
