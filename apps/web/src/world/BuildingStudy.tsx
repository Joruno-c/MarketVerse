import { lazy, Suspense, useState } from 'react'
import { modelTitle, type Tower } from '@marketverse/city-engine'
import { Box, ChevronDown } from 'lucide-react'
import './BuildingStudy.css'

const BuildingComparison = lazy(() =>
  import('./BuildingComparison').then(({ BuildingComparison }) => ({
    default: BuildingComparison,
  })),
)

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
      {open && (
        <Suspense fallback={<p role="status">正在打开建筑图鉴…</p>}>
          <BuildingComparison tower={tower} key={tower.id} describe />
        </Suspense>
      )}
    </details>
  )
}
