import { lazy, Suspense } from 'react'
import { Box, History } from 'lucide-react'
import { architectureProfile, type Tower } from '@marketverse/city-engine'
import { activityView } from '@marketverse/market-engine'
import { growthDate, useMarkets } from './growth/store'
import { pct, sign } from './state'
import { EarningsNote } from './earnings/EarningsNote'
import { volumeBand } from './volumeBand'

const Preview = lazy(() => import('./world/BuildingPreview'))

export function AssetArchitecture({
  tower,
  cap,
  observe,
  frozen,
}: {
  tower: Tower
  cap: boolean
  observe: (history: boolean) => void
  frozen: boolean
}) {
  const model = architectureProfile(tower)
  const view = useMarkets().get(tower.id)
  const activity = activityView(view?.info)
  const usable = view?.hasTrustedAnchor && !frozen && !view.frozen
  const relative = usable && activity.kind === 'relative' ? activity.rvol : undefined
  const score = usable && activity.kind === 'relative' ? Math.round(100 * activity.busy) : undefined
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
      <p>{model.inspiration}</p>
      <h4>建筑材料</h4>
      <p>{model.materials}</p>
      <h4>成长记录</h4>
      {cap ? (
        <p>当前按市值查看体量，切换到价格成长可查看基准楼高。</p>
      ) : usable ? (
        <dl className="stats">
          <div>
            <dt>成长起点</dt>
            <dd>{growthDate(view)}</dd>
          </div>
          <div>
            <dt>起始楼高</dt>
            <dd>{view.point.baseHeight.toFixed(2)}</dd>
          </div>
          <div>
            <dt>目标楼高</dt>
            <dd>{tower.height.toFixed(2)}</dd>
          </div>
          <div>
            <dt>区间收益</dt>
            <dd className={sign(view.growthReturn)}>{pct(view.growthReturn * 100)}</dd>
          </div>
          <div>
            <dt>装修进度</dt>
            <dd>{Math.round(view.luxury * 100)}%</dd>
          </div>
        </dl>
      ) : (
        <p>等待可信报价更新成长记录。</p>
      )}
      <p>{model.basis}</p>
    </article>
  )
}
