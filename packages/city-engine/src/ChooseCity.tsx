import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { effectiveMode, overrideMode, type RenderChoice } from './renderMode'
import type { CityProps } from './City'
const WebCity = lazy(() => import('./City'))
const LiteCity = lazy(() => import('./LiteCity'))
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

export function City(props: CityProps & { renderer?: RenderChoice }) {
  const [lost, fail] = useState(false)
  const choice = overrideMode(props.renderer ?? 'auto')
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
