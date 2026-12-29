import { lazy, Suspense } from 'react'
import { Box, ChevronRight, History, Landmark } from 'lucide-react'
import { architectureProfile, companyDesign, type Tower } from '@marketverse/city-engine'
import { landmarkFor, rankDate } from './world/landmarkRank'
import { explainGrowth } from './growth/explain'
import type { Quote } from '@marketverse/shared'
import { GrowthExplanation } from './growth/GrowthExplanation'
import { useMarkets } from './growth/store'
import { EarningsNote } from './earnings/EarningsNote'
import { volumeBand } from './volumeBand'

const Preview = lazy(() => import('./world/BuildingPreview'))

export function AssetArchitecture({
  tower,
  q,
  chart,
  cap,
  observe,
  landmarks,
  frozen,
}: {
  q: Quote
  chart: () => void
  tower: Tower
  cap: boolean
  observe: (history: boolean) => void
  landmarks: (id: string) => void
  frozen: boolean
}) {
  const model = architectureProfile(tower)
  const entry = landmarkFor(q)
  const study = entry ? companyDesign({ ...tower, siteStudy: true }) : undefined
  const view = useMarkets().get(tower.id)
  const data = explainGrowth(q, view, cap, frozen)
  const { activity } = data
  const relative = activity.kind === 'relative' ? activity.rvol : undefined
  const score = activity.kind === 'relative' ? Math.round(100 * activity.busy) : undefined
  const detail =
    relative === undefined
      ? '缺少可比较的完整分钟成交量，暂不评分。'
      : '本分钟相对成交量 ' +
        relative.toFixed(2) +
        '×，参考 ' +
        view?.info.samples +
        ' 个同分钟样本。与窗灯共用对数刻度，5 倍及以上为 100 分。'
  return (
    <article className="asset-architecture" aria-label="建筑档案">
      <div className="model-caption">
        <div>
          <h4>{model.title}</h4>
          <p>
            {model.district} · {model.type}
          </p>
        </div>
        <b>
          Lv.{model.level} · {model.stage}
        </b>
      </div>
      {entry && q.market !== 'CRYPTO' && (
        <button
          className="asset-rank"
          data-testid="asset-rank"
          aria-label={'在市值 500 定位 ' + q.symbol + ' 的建筑'}
          onClick={() => landmarks(entry.id)}
        >
          <Landmark size={18} />
          <span>
            <strong>{study?.site ?? '在市值 500 查看街区'}</strong>
            <small>
              {entry.companies ? '公司' : '挂牌'} #{entry.rank} · {rankDate[q.market]} 快照
            </small>
          </span>
          <ChevronRight size={17} />
        </button>
      )}
      <div className="at-model">
        <Suspense fallback={<p role="status">正在绘制模型…</p>}>
          <Preview key={tower.id} tower={tower} title={model.title} />
        </Suspense>
      </div>
      <div className="model-actions">
        <button onClick={() => observe(false)}>
          <Box size={16} />
          独立观察
        </button>
        <button disabled={frozen} onClick={() => observe(true)}>
          <History size={16} />
          查看历史
        </button>
      </div>
      <GrowthExplanation
        key={JSON.stringify([tower.id, q.mode, q.source, view?.anchor.active])}
        data={data}
        q={q}
        chart={chart}
      />
      <div className="model-row">
        <h4>建筑活跃度</h4>
        {score !== undefined ? (
          <>
            <meter max="100" value={score} aria-label="活跃度" />
            <b>{score} / 100</b>
          </>
        ) : (
          <span>数据不足</span>
        )}
      </div>
      <p>
        {volumeBand(relative)} · {detail}
      </p>
      {tower.kind === 'stock' && tower.market !== 'CRYPTO' && (
        <EarningsNote key={tower.id} id={tower.id} market={tower.market} />
      )}
      <h4>设计灵感</h4>
      {model.site && <p>实景取材 · {model.site}</p>}
      <p>{model.inspiration}</p>
      <h4>建筑材料</h4>
      <p>{model.materials}</p>
      <p>建筑档案 · 六阶段，{model.basis}</p>
    </article>
  )
}
