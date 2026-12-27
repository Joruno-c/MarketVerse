import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { effectiveMode, overrideMode, type RenderChoice } from './renderMode'
import type { CityProps } from './City'
import './labels.css'
const WebCity = lazy(() => import('./City'))
const loadCanvas = () => import('./LiteCity')
const LazyCity = lazy(loadCanvas)
let bootRenderer: typeof import('./LiteCity').default | undefined
// For shells that always start in CPU mode. Resolve in parallel with the
// stock atlas before createRoot so the initial screen needn't suspend.
export async function prepareLiteCity() {
  bootRenderer = (await loadCanvas()).default
}
class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { unavailable: boolean }
> {
  state = { unavailable: false }
  static getDerivedStateFromError() {
    return { unavailable: true }
  }
  render() {
    return this.state.unavailable ? this.props.fallback : this.props.children
  }
}

export function City(input: CityProps & { renderer?: RenderChoice }) {
  const [picked, setPicked] = useState<{ scene: string; id: string }>()
  const { scene, selected, onSelect, onClearFocus, focusSelected, cameraAction } = input
  const select = useCallback(
    (id: string) => {
      if (focusSelected === undefined) setPicked({ scene, id })
      onSelect(id)
    },
    [onSelect, focusSelected, scene],
  )
  const clear = useCallback(() => {
    setPicked(undefined)
    onClearFocus?.()
  }, [onClearFocus])
  const previousAction = useRef<CityProps['cameraAction']>(undefined)
  useEffect(() => {
    const issued = previousAction.current !== cameraAction
    previousAction.current = cameraAction
    if (!selected || (issued && cameraAction?.action === 'reset')) setPicked(undefined)
    else if (!issued) setPicked((p) => (p?.scene === scene && p.id === selected ? p : undefined))
    else if (
      focusSelected === undefined &&
      (cameraAction?.action === 'focus' || cameraAction?.action === 'inspect')
    )
      setPicked({ scene, id: selected })
  }, [scene, selected, cameraAction, focusSelected])
  const focused = focusSelected ?? (picked?.scene === scene && picked?.id === selected)
  const props = {
    ...input,
    onSelect: select,
    onClearFocus: clear,
    focusSelected:
      !!focused &&
      !input.photo &&
      !input.benchmark &&
      input.towers.length > 1 &&
      input.towers.some((t) => t.id === selected),
  }
  const [lost, fail] = useState(false)
  const choice = overrideMode(props.renderer ?? 'auto')
  const LiteCity = bootRenderer ?? LazyCity
  const lite = (
    <Suspense fallback={<div className="glass no-matches">正在打开轻量城市…</div>}>
      <LiteCity {...props} />
    </Suspense>
  )
  const backend = effectiveMode(choice)
  useEffect(() => {
    fail(false)
  }, [choice])
  if (lost || backend === 'cpu') return lite
  return (
    <SceneBoundary key={choice} fallback={lite}>
      <Suspense fallback={<div className="glass no-matches">正在载入城市…</div>}>
        <WebCity {...props} onLost={() => fail(true)} />
      </Suspense>
    </SceneBoundary>
  )
}
