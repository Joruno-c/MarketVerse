import {
  mount,
  baseSize,
  marketLayout,
  target,
  prepareStockMarks,
} from '@marketverse/city-engine/lite'
import {
  type CameraAction,
  type CityProps,
  type Tower,
  type Weather,
} from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine/demo'
import type { Market } from '@marketverse/shared'
import { anonymize, design, maskedLevels, themes } from './community/skyline'

// A fresh, in-memory example on each open. No account, storage, network or gateway.
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const scene = el<HTMLDivElement>('scene')
const asset = el<HTMLSelectElement>('asset'),
  weather = el<HTMLSelectElement>('weather')
const shift = el<HTMLInputElement>('shift'),
  hideCount = el<HTMLInputElement>('small'),
  hideShape = el<HTMLInputElement>('flat')
const theme = el<HTMLSelectElement>('theme')
themes.forEach((name, i) => theme.add(new Option(name, String(i))))
const numbers = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 5,
})
const names: Record<Market, string> = { US: '美股', HK: '港股', CN: 'A 股', CRYPTO: '加密资产' }
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let market: Market = 'US',
  day = false,
  shared = false,
  paused = reduced.matches,
  selected = '',
  focused = false,
  hiddenBuilding = ''
let towers: Tower[] = []
const changes = new Map<string, number>()
let painter: ReturnType<typeof mount>
function current() {
  return quotes.find((q) => q.id === selected)!
}
function rebuild() {
  const list = quotes.filter((q) => q.market === market)
  // Two examples from every district, plus a central landmark.
  const chosen = [list[0], ...list.filter((_, i) => i % 4 === 1 || i % 4 === 2)]
  const cells = Array.from({ length: 25 }, (_, i) => ({
    x: (i % 5) - 2,
    z: Math.floor(i / 5) - 2,
  })).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))
  towers = marketLayout(chosen).map((t, i) => {
    const q = chosen[i]
    const gain = changes.get(q.id) ?? 0
    const growth = target(q.price * (1 + gain / 100), q.price, baseSize(q.market, q.marketCap), 1)!
    return { ...t, ...cells[i], height: growth.height, luxury: growth.luxury, change: gain }
  })
}
function switchMarket(next: Market) {
  market = next
  shared = false
  rebuild()
  selected = towers[0].id
  focused = false
  asset.replaceChildren(...towers.map((t) => new Option(t.symbol + ' · ' + t.name, t.id)))
  render()
}
function choose(id: string) {
  focused = true
  if (shared) hiddenBuilding = id
  else if (towers.some((t) => t.id === id)) selected = id
  render()
}
let preview: Tower[] = []
function reshape() {
  const sample = anonymize(towers)!
  preview = design({
    ...sample,
    theme: Number(theme.value),
    levels: maskedLevels(sample.levels, hideCount.checked, hideShape.checked),
  })
  hiddenBuilding = ''
  focused = false
  render()
}
function render(action?: CameraAction) {
  if (action === 'reset') focused = false
  if (action === 'focus') focused = true
  if (shared && action === 'focus' && !hiddenBuilding) hiddenBuilding = preview.at(-1)!.id
  const q = current()
  const delta = changes.get(selected) ?? 0
  asset.value = selected
  shift.value = String(delta)
  el('change').textContent = (delta > 0 ? '+' : '') + delta + '%'
  el('price').textContent = numbers.format(q.price * (1 + delta / 100))
  el('unit').textContent = q.currency
  el('sector').textContent = q.sector
  el('change').className = delta > 0 ? 'gain' : delta < 0 ? 'loss' : ''
  el('private').hidden = shared
  el('visitor').hidden = !shared
  el('heading').textContent = shared ? '访客视角' : names[market] + '街区'
  el('building').textContent =
    preview.find((t) => t.id === hiddenBuilding)?.name ?? '点选楼体查看造型'
  el('count').textContent = (shared ? preview : towers).length + ' 栋'
  el('privacy').textContent = shared ? '返回模拟街区' : '预览分享外观'
  el('privacy').setAttribute('aria-pressed', String(shared))
  el('time').textContent = day ? '切到夜景' : '切到白天'
  el('motion').textContent = paused ? '开启动效' : '暂停动效'
  document
    .querySelectorAll<HTMLButtonElement>('[data-market]')
    .forEach((b) => b.setAttribute('aria-pressed', String(!shared && b.dataset.market === market)))
  const props: CityProps = {
    towers: shared ? preview : towers,
    selected: shared ? hiddenBuilding : selected,
    focusSelected: focused,
    onClearFocus: () => {
      if (focused) {
        focused = false
        render()
      }
    },
    onSelect: choose,
    scene: shared ? 'community' : market,
    day,
    high: true,
    reverse: false,
    reduced: paused,
    labels: false,
    panel: false,
    weather: weather.value as Weather,
    adaptive: true,
    hideMarks: shared,
    cameraAction: action ? { action } : undefined,
  }
  if (!painter) painter = mount(scene, el<HTMLCanvasElement>('canvas'), props, [])
  else painter.update(props, [])
  if (!painter) el('fallback').hidden = false
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-market]'))
  button.onclick = () => switchMarket(button.dataset.market as Market)
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-camera]'))
  button.onclick = () => render(button.dataset.camera as CameraAction)
asset.onchange = () => choose(asset.value)
shift.oninput = () => {
  changes.set(selected, shift.valueAsNumber)
  rebuild()
  render()
}
el('zero').onclick = () => {
  changes.delete(selected)
  rebuild()
  render()
}
el('privacy').onclick = () => {
  focused = false
  shared = !shared
  if (shared) reshape()
  else render()
}
hideCount.onchange = hideShape.onchange = theme.onchange = reshape
el('time').onclick = () => {
  day = !day
  render()
}
weather.onchange = () => render()
el('motion').onclick = () => {
  paused = !paused
  render()
}
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    paused = true
    render()
  }
})
void prepareStockMarks().then(() => switchMarket(market))
