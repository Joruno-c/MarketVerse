import { lazy, Suspense, useId, useState } from 'react'
import { companyDesign, modelTitle, type Tower } from '@marketverse/city-engine'
import { Box, ChevronDown } from 'lucide-react'
import { usePrefs } from '../state'
import './BuildingStudy.css'

// Keep the comparison canvas and its CPU drawing routines off the initial WebGL path.
const Preview = lazy(() => import('./BuildingPreview'))

export function EditionSwitch({
  site,
  setStudy,
}: {
  site: boolean
  setStudy: (site: boolean) => void
}) {
  return (
    <div className="lm-editions" role="group" aria-label="建筑造型">
      <button type="button" aria-pressed={site} onClick={() => setStudy(true)}>
        实景取材
      </button>
      <button type="button" aria-pressed={!site} onClick={() => setStudy(false)}>
        业务意象
      </button>
    </div>
  )
}

// A preview is temporary. Only the labelled checkbox changes the local
// street preference, and neither operation edits a Tower or the ledger.
export function BuildingComparison({
  tower,
  describe = false,
}: {
  tower: Tower
  describe?: boolean
}) {
  const [preview, setStudy] = useState<boolean>()
  const caption = useId()
  const set = usePrefs((s) => s.set)
  const street = tower.siteStudy === true
  const original = street ? { ...tower, siteStudy: undefined } : tower
  const base = companyDesign(original)
  const alternate =
    tower.kind === 'stock' && !base?.site ? companyDesign({ ...tower, siteStudy: true }) : undefined
  const choice = !!alternate?.site
  const site = choice && (preview ?? street)
  const example = site ? { ...tower, siteStudy: true } : original
  const design = site ? alternate : base
  const title = modelTitle(example)
  return (
    <>
      {choice && <EditionSwitch site={site} setStudy={setStudy} />}
      {choice && (
        <p className="study-name" aria-live="polite">
          <b>{title}</b>
          <span>{site === street ? '街区造型' : '仅预览'}</span>
        </p>
      )}
      {!choice && describe && design && (
        <p className="at-inspiration">
          {design.site && (
            <strong>
              实景取材 · {design.site}
              <br />
            </strong>
          )}
          {design.inspiration}
        </p>
      )}
      <Suspense fallback={<p role="status">正在绘制模型…</p>}>
        <Preview tower={example} title={title} />
      </Suspense>
      {choice && (
        <div className="study-street">
          <label>
            <input
              type="checkbox"
              checked={street}
              aria-describedby={caption}
              onChange={(e) => {
                setStudy(undefined)
                set({ streetSites: e.target.checked })
              }}
            />
            街区优先实景取材
          </label>
          <small id={caption}>应用到市场、版图和我的帝国。有两种造型的楼才会切换。</small>
        </div>
      )}
      {choice && design && (describe || site || street) && (
        <p className="at-inspiration">
          {design.site && (
            <strong>
              {design.site}
              <br />
            </strong>
          )}
          {design.inspiration}
        </p>
      )}
    </>
  )
}

export function BuildingStudy({ tower }: { tower: Tower }) {
  const [open, setOpen] = useState(false)
  const title = modelTitle(tower)
  return (
    <details
      className="at-model"
      data-testid="building-study"
      onToggle={(e) => {
        const details = e.currentTarget
        setOpen(details.open)
        if (
          !details.open &&
          details.closest('.detail') &&
          matchMedia('(max-width: 800px)').matches
        ) {
          requestAnimationFrame(() => {
            if (details.isConnected && !details.open)
              details.querySelector('summary')?.scrollIntoView({ block: 'nearest' })
          })
        }
      }}
    >
      <summary>
        <Box size={15} aria-hidden />
        建筑图鉴 <b>{title}</b>
        <ChevronDown size={14} aria-hidden />
      </summary>
      {open && <BuildingComparison tower={tower} key={tower.id} describe />}
    </details>
  )
}
