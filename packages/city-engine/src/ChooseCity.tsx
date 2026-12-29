import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useRenderState, overrideMode, pauseGraphics, type RenderChoice } from './renderMode'
import type { CityProps } from './City'
import { useStudyModels } from './useStudyModels'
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
  componentDidCatch() {
    pauseGraphics('startup')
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
  // Keep the renderer and camera mounted while the visitor changes the
  // models. One missing optional file must never disable market quotes.
  const needed = useMemo(() => input.towers.some((t) => t.siteStudy === true), [input.towers])
  const models = useStudyModels(needed)
  const towers = useMemo(
    () =>
      models === 'ready'
        ? input.towers
        : input.towers.map((t) => (t.siteStudy ? { ...t, siteStudy: undefined } : t)),
    [input.towers, models],
  )
  const props = {
    ...input,
    towers,
    onSelect: select,
    onClearFocus: clear,
    focusSelected:
      !!focused &&
      !input.photo &&
      !input.benchmark &&
      input.towers.length > 1 &&
      input.towers.some((t) => t.id === selected),
  }
  const choice = overrideMode(props.renderer ?? 'auto')
  const LiteCity = bootRenderer ?? LazyCity
  const lite = (
    <Suspense fallback={<div className="glass no-matches">正在打开轻量城市…</div>}>
      <LiteCity {...props} />
    </Suspense>
  )
  const { actual } = useRenderState(choice)
  const city =
    actual === 'cpu' ? (
      lite
    ) : (
      <SceneBoundary key={choice} fallback={lite}>
        <Suspense fallback={<div className="glass no-matches">正在载入城市…</div>}>
          <WebCity {...props} onLost={() => pauseGraphics('context')} />
        </Suspense>
      </SceneBoundary>
    )
  return (
    <>
      {city}
      {models === 'failed' && (
        <div className="study-unavailable" role="status">
          实景模型未能载入，暂用原有造型。行情仍可查看。
        </div>
      )}
    </>
  )
}
