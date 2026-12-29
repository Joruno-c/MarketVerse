import { lazy, Suspense, useState } from 'react'
import { companyDesign, modelTitle, type Tower } from '@marketverse/city-engine'
import { Box, ChevronDown } from 'lucide-react'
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

// The preview owns this preference only for the lifetime of the selected
// listing. Never write gallery choices into a live Tower or the ledger.
export function BuildingComparison({
  tower,
  describe = false,
}: {
  tower: Tower
  describe?: boolean
}) {
  const [showSite, setStudy] = useState(false)
  const base = companyDesign(tower)
  const alternate =
    tower.kind === 'stock' && !base?.site ? companyDesign({ ...tower, siteStudy: true }) : undefined
  const choice = !!alternate?.site
  const site = choice && showSite
  const example = site ? { ...tower, siteStudy: true } : tower
  const design = site ? alternate : base
  const title = modelTitle(example)
  return (
    <>
      {choice && <EditionSwitch site={site} setStudy={setStudy} />}
      {choice && (
        <p className="study-name" aria-live="polite">
          <b>{title}</b>
          <span>{site ? '仅预览' : '街区造型'}</span>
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
      {choice && design && (describe || site) && (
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
