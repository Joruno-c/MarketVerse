import { lazy, Suspense, useState } from 'react'
import { companyDesign, modelTitle, type Tower } from '@marketverse/city-engine'
import { Box, ChevronDown } from 'lucide-react'
import './BuildingStudy.css'

// Keep the comparison canvas and its CPU drawing routines off the initial WebGL path.
const Preview = lazy(() => import('./BuildingPreview'))

export function BuildingStudy({ tower }: { tower: Tower }) {
  const [open, setOpen] = useState(false)
  const title = modelTitle(tower)
  const design = companyDesign(tower)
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
      {open && (
        <>
          {design && (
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
            <Preview key={tower.id} tower={tower} title={title} />
          </Suspense>
        </>
      )}
    </details>
  )
}
