import { effectiveMode, overrideMode, type RenderChoice } from '@marketverse/city-engine'
import { usePrefs } from '../state'
export function Renderer() {
  const { renderer, set } = usePrefs()
  const actual = effectiveMode(overrideMode(renderer))
  return (
    <label className="setting renderer-preference">
      <span>
        城市渲染 <small> · {actual === 'cpu' ? '轻量' : 'WebGL'}</small>
      </span>
      <select
        value={renderer}
        aria-label="城市渲染"
        data-testid="renderer"
        onChange={(e) => {
          const url = new URL(location.href)
          url.searchParams.delete('renderer')
          window.history.replaceState(null, '', url)
          set({ renderer: e.target.value as RenderChoice })
        }}
      >
        <option value="auto">自动选择</option>
        <option value="cpu">轻量 · 无需显卡</option>
        <option value="webgl">WebGL · 精细</option>
      </select>
    </label>
  )
}
