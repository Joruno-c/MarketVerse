import { mount } from '@marketverse/city-engine/lite'
import type { CameraAction, CityProps } from '@marketverse/city-engine'
import {
  parseCityPost,
  parsePublicCity,
  removalKey,
  type CityPost,
  type PublicCity,
} from '@marketverse/shared'
import { design, examples, themes, titles, postcard } from './community/skyline'

const el = <T extends HTMLElement = HTMLElement>(name: string) => document.getElementById(name) as T
const button = (name: string) => el<HTMLButtonElement>(name)
const input = (name: string) => el<HTMLInputElement>(name)
const panel = el<HTMLDialogElement>('panel')
const svg = 'http://www.w3.org/2000/svg'
const paths = {
  refresh: 'M20 11a8 8 0 1 0-2 6 M20 4v7h-7',
  out: 'M5 12h14',
  in: 'M5 12h14 M12 5v14',
  rotate: 'M4 10a8 8 0 1 1 2 8 M4 3v7h7',
  reset: 'M3 10V4h6 M15 4h6v6 M21 14v6h-6 M9 20H3v-6 M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  sun: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4l13 8-13 8z',
  close: 'M5 5L19 19M19 5L5 19',
  full: 'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5',
}
function icon(name: string, shape: keyof typeof paths, label?: string) {
  const g = document.createElementNS(svg, 'svg')
  g.setAttribute('viewBox', '0 0 24 24')
  g.setAttribute('width', '20')
  g.setAttribute('height', '20')
  g.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS(svg, 'path')
  p.setAttribute('d', paths[shape])
  p.setAttribute('stroke', 'currentColor')
  p.setAttribute('stroke-width', '1.8')
  p.setAttribute('stroke-linecap', 'round')
  p.setAttribute('stroke-linejoin', 'round')
  p.setAttribute('fill', 'none')
  g.append(p)
  button(name).replaceChildren(g)
  if (label) {
    button(name).title = label
    button(name).setAttribute('aria-label', label)
  }
}
for (const key of ['refresh', 'out', 'in', 'rotate', 'reset', 'close', 'full'] as const)
  icon(key, key)
function thumb(p: CityPost) {
  const canvas = document.createElement('canvas')
  canvas.width = 300
  canvas.height = 215
  canvas.className = 'thumb'
  canvas.setAttribute('aria-hidden', 'true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const [sky, light, glass, shade] = [
    ['#163972', '#feb690', '#76b8e5', '#102345'],
    ['#282685', '#ffb4bc', '#9285e6', '#201d53'],
    ['#389dbe', '#ffe8ac', '#77c4ba', '#123f44'],
    ['#762d61', '#ffb371', '#de9878', '#39223c'],
  ][p.theme]
  const g = ctx.createLinearGradient(0, 0, 0, 187)
  g.addColorStop(0, sky)
  g.addColorStop(1, light)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 300, 215)
  ctx.fillStyle = p.day ? '#ffedbe' : '#e7f6ff'
  ctx.beginPath()
  ctx.arc(231, 56, 26, 0, 2 * Math.PI)
  ctx.fill()
  for (let n = 0; n < 28; n++) {
    ctx.fillStyle = shade + '68'
    ctx.fillRect(11 * n, 103 + Math.cos(n * 3 + p.title) * 33, 14, 100)
  }
  const num = Math.min(12, p.levels.length),
    w = 260 / num
  for (let i = 0; i < num; i++) {
    const j = i % 2 === 0 ? i / 2 : num - (i + 1) / 2
    const x = 20 + w * j,
      y = 157 - 23 * p.levels[Math.floor((i * p.levels.length) / num)] + 8 * Math.sin(i + p.title)
    ctx.fillStyle = glass
    ctx.fillRect(x, y, w - 2, 191 - y)
    ctx.fillStyle = shade
    ctx.fillRect(x + w * 0.23, y + 4, w * 0.77, 191 - y)
    if (i % 3 === 2) ctx.fillRect(x + w * 0.45, y - 14, 3, 18)
    ctx.fillStyle = p.day ? '#c8ecff' : '#ffe4ac'
    for (let a = 0; a < 4; a++)
      for (let b = 0; b * 8 < 172 - y; b++)
        if ((a * 7 + b * 3 + i) % 5 < 2)
          ctx.fillRect(x + w * (0.32 + a * 0.145), y + 10 + b * 8, 2.5, 4)
  }
  ctx.fillStyle = shade
  ctx.fillRect(0, 185, 300, 31)
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = i % 3 ? glass : light
    ctx.fillRect((i * 113) % 300, 190 + (i % 6) * 4, 6 + (i % 7) * 2, 1.4)
  }
  return canvas
}
const key = (id: string) => 'marketverse:gallery:' + id
function own(id: string) {
  try {
    const value = localStorage.getItem(key(id))
    if (value && removalKey.test(value)) return value
  } catch {
    /* manual recovery */
  }
}
async function api(suffix = '', post?: CityPost, code?: string) {
  const r = await fetch('/api/community/cities' + suffix, {
    method: code ? 'DELETE' : post ? 'POST' : 'GET',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
    headers: {
      'X-MarketVerse': '1',
      ...(post && { 'Content-Type': 'application/json' }),
      ...(code && { Authorization: 'Bearer ' + code }),
    },
    body: post ? JSON.stringify(post) : undefined,
  }).catch(() => {
    throw Error('无法连接展馆。提交中断时请先刷新列表，勿重复发布。')
  })
  if (!r.ok)
    throw Error(
      (
        {
          400: '请检查外观格式。',
          403: '没有权限，请核对撤回码。',
          404: '作品已撤回或不存在，请刷新展馆。',
          429: '发布过于频繁，请一分钟后再试。',
          507: '展馆已满，仍可浏览和撤回。',
        } as Record<number, string>
      )[r.status] ?? '暂时无法使用展馆，请稍后再试。',
    )
  return (await r.json()) as Record<string, unknown>
}
const message = (e: unknown) => (e instanceof Error ? e.message : '操作失败，请重试。')
function issue(text = '') {
  el('issue').textContent = text
}
let toast = 0
function status(text: string) {
  clearTimeout(toast)
  el('feedback').textContent = text
  el('feedback').hidden = false
  toast = window.setTimeout(() => (el('feedback').hidden = true), 4500)
}
async function copy(text: string, b: HTMLButtonElement) {
  try {
    await navigator.clipboard.writeText(text)
    const prior = b.textContent!
    b.textContent = '已复制'
    setTimeout(() => (b.textContent = prior), 1400)
  } catch {
    if (panel.open) issue('复制失败，请手动选择文本复制。')
    else status('请从浏览器地址栏复制作品链接。')
  }
}
const presets = [
  ...examples,
  {
    version: 1 as const,
    title: 7,
    theme: 1,
    day: false,
    levels: [1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5],
  },
]
let current = presets[0],
  city: PublicCity | undefined,
  choice = '',
  day = current.day,
  paused = matchMedia('(prefers-reduced-motion: reduce)').matches
let towers = design(current),
  painter: ReturnType<typeof mount>,
  mine = false,
  more = false,
  loading = false,
  refreshKey = 0,
  routeKey = 0
const entries: PublicCity[] = []
const nameOf = (p: CityPost) => titles[p.title] + ' · ' + themes[p.theme]
const link = (id: string) => location.origin + '/#city/' + id
function render(action?: CameraAction) {
  const props: CityProps = {
    towers,
    day,
    scene: postcard(current),
    high: true,
    reverse: false,
    adaptive: true,
    panel: false,
    labels: false,
    hideMarks: true,
    reduced: paused,
    selected: choice,
    cameraAction: action ? { action } : undefined,
    onSelect: (id) => {
      choice = id
      render()
    },
  }
  if (!painter) painter = mount(el('stage'), el('canvas'), props, [])
  else painter.update(props, [])
  if (!painter) status('请使用支持 Canvas 的浏览器。')
  icon('day', day ? 'moon' : 'sun', day ? '切到夜景' : '切到白天')
  icon('motion', paused ? 'play' : 'pause', paused ? '开启动效' : '暂停动效')
  const pick = towers.find((t) => t.id === choice)
  el('pick').hidden = !pick
  el('pick').textContent = pick ? pick.industry + ' · 示意造型' : ''
}
function choose(post: CityPost, entry?: PublicCity) {
  current = post
  city = entry
  day = post.day
  choice = ''
  towers = design(post)
  el('actions').hidden = !entry
  el('badge').textContent = entry ? '公开作品 · ' + entry.date : '示例城市'
  el('badge').classList.toggle('public', !!entry)
  el('city').textContent = titles[post.title]
  el('sub').textContent = themes[post.theme] + ' · ' + post.levels.length + ' 栋示意建筑'
  document.title = nameOf(post) + ' | MarketVerse 城市展馆'
  render('reset')
  paintList()
}
function tile(p: CityPost, item?: PublicCity) {
  const b = document.createElement('button'),
    caption = document.createElement('span'),
    title = document.createElement('strong'),
    small = document.createElement('small')
  b.className = 'tile'
  b.setAttribute('aria-pressed', String(item ? city?.id === item.id : !city && current === p))
  title.textContent = titles[p.title]
  small.textContent = item ? item.date + (own(item.id) ? ' · 本机' : '') : p.levels.length + ' 栋'
  caption.append(title, themes[p.theme], small)
  b.append(thumb(p), caption)
  b.onclick = () => {
    const hash = item ? '#city/' + item.id : '#sample/' + presets.indexOf(p)
    if (location.hash === hash) void route()
    else location.hash = hash
    if (innerWidth <= 780) scrollTo({ top: 0 })
  }
  return b
}
function paintList() {
  const visible = mine ? entries.filter((c) => own(c.id)) : entries
  button('latest').setAttribute('aria-pressed', String(!mine))
  button('mine').setAttribute('aria-pressed', String(mine))
  el('posts').replaceChildren(...visible.map((c) => tile(c.post, c)))
  el('examples').replaceChildren(...presets.map((p) => tile(p)))
  el('more').hidden = !more
  el('state').textContent = loading
    ? '正在读取公开作品…'
    : mine
      ? '按当前浏览器保存的撤回码筛选，已找到 ' + visible.length + ' 座。'
      : visible.length
        ? ''
        : '暂时没有公开作品，可以先看看示例。'
  el('state').hidden = !el('state').textContent
}
async function refresh(next = false) {
  if (loading && next) return
  const turn = ++refreshKey
  loading = true
  button('refresh').disabled = button('more').disabled = true
  const after = next ? entries.at(-1)?.id : undefined
  try {
    const data = await api('?limit=24' + (after ? '&before=' + after : ''))
    if (turn !== refreshKey) return
    if (!Array.isArray(data.cities) || data.cities.length > 24 || typeof data.more !== 'boolean')
      throw Error('作品列表格式异常。')
    const rows = data.cities.map((row) => {
      const c = parsePublicCity(row)
      if (!c) throw Error('作品格式异常。')
      return c
    })
    if (!next) entries.length = 0
    for (const row of rows) if (!entries.some((p) => p.id === row.id)) entries.push(row)
    more = data.more
    loading = false
    paintList()
  } catch (e) {
    if (turn !== refreshKey) return
    el('state').hidden = false
    el('state').textContent = message(e)
  } finally {
    if (turn === refreshKey) button('refresh').disabled = button('more').disabled = loading = false
  }
}
async function route() {
  const turn = ++routeKey
  const id = location.hash.match(/^#city\/([0-9a-f]{32})$/)?.[1]
  if (!id) {
    const sample = Number(location.hash.match(/^#sample\/([0-3])$/)?.[1] ?? 0)
    choose(presets[sample])
    if (location.hash.startsWith('#city/')) status('作品链接格式错误，已切回示例。')
    return
  }
  try {
    const entry = parsePublicCity((await api('/' + id)).city)
    if (turn !== routeKey) return
    if (!entry || entry.id !== id) throw Error('作品格式异常。')
    choose(entry.post, entry)
  } catch (e) {
    if (turn !== routeKey) return
    choose(presets[0])
    status(message(e))
  }
}
let pending = false
function modal(template: string, title: string) {
  issue()
  el('modalTitle').textContent = title
  el('content').replaceChildren(el<HTMLTemplateElement>(template).content.cloneNode(true))
  if (!panel.open) panel.showModal()
}
panel.oncancel = (e) => {
  if (pending) e.preventDefault()
}
panel.onclose = () => el('content').replaceChildren()
button('close').onclick = () => {
  if (!pending) panel.close()
}
function lock(value: boolean) {
  pending = button('close').disabled = value
}
function victory(entry: PublicCity, secret: string) {
  let saved = false
  try {
    localStorage.setItem(key(entry.id), secret)
    saved = own(entry.id) === secret
  } catch {
    /* show manual recovery */
  }
  modal('saved', '城市已公开')
  input('url').value = link(entry.id)
  input('secret').value = secret
  button('showcode').onclick = () => {
    const secure = input('secret').type === 'password'
    input('secret').type = secure ? 'text' : 'password'
    button('showcode').textContent = secure ? '隐藏撤回码' : '显示撤回码'
  }
  button('copyurl').onclick = () => void copy(link(entry.id), button('copyurl'))
  button('copycode').onclick = () => void copy(secret, button('copycode'))
  el('persistence').textContent = saved
    ? '当前浏览器已保存撤回码。'
    : '本浏览器未能保存，请先手动备份撤回码。'
  location.hash = '#city/' + entry.id
  void refresh()
}
button('open').onclick = () => {
  modal('upload', '展出匿名城市')
  const file = input('file'),
    agree = input('agree'),
    send = button('send')
  let selected: CityPost | undefined
  file.onchange = async () => {
    selected = undefined
    agree.checked = false
    send.disabled = el('check').hidden = true
    issue()
    const f = file.files?.[0]
    if (!f) return
    try {
      if (f.size > 4096 || !f.name.toLowerCase().endsWith('.city.json')) throw Error()
      const raw = await f.text()
      if (!file.isConnected || file.files?.[0] !== f) return
      selected = raw.split(':').length === 6 ? parseCityPost(JSON.parse(raw)) : undefined
      if (!selected) throw Error()
      el('summary').textContent =
        nameOf(selected) +
        ' · ' +
        selected.levels.length +
        ' 栋 · ' +
        (selected.day ? '白天' : '夜间')
      el('check').querySelector('.preview')!.replaceChildren(thumb(selected))
      el('check').querySelector('pre')!.textContent = JSON.stringify(selected, null, 2)
      el('check').hidden = false
    } catch {
      if (file.isConnected) issue('未识别匿名外观。请用 .city.json 文件，切勿上传私人账本。')
    }
  }
  agree.onchange = () => (send.disabled = !agree.checked)
  send.onclick = async () => {
    if (!selected || !agree.checked || pending) return
    const post = selected
    lock(true)
    file.disabled = agree.disabled = send.disabled = true
    try {
      const result = await api('', post)
      const entry = parsePublicCity(result.city)
      if (
        !entry ||
        JSON.stringify(entry.post) !== JSON.stringify(post) ||
        typeof result.token !== 'string' ||
        !removalKey.test(result.token)
      )
        throw Error('未收到完整回执，请先刷新列表，勿重复发布。')
      victory(entry, result.token)
    } catch (e) {
      issue(message(e))
      file.disabled = agree.disabled = agree.checked = false
    } finally {
      lock(false)
    }
  }
}
button('remove').onclick = () => {
  if (!city) return
  const { id } = city
  modal('withdraw', '撤回「' + titles[city.post.title] + '」')
  input('code').value = own(id) ?? ''
  button('delete').onclick = async () => {
    const code = input('code').value.trim()
    if (!removalKey.test(code)) return issue('请核对 64 位撤回码。')
    lock(true)
    button('delete').disabled = true
    try {
      if ((await api('/' + id, undefined, code)).removed !== true)
        throw Error('请刷新列表核对撤回结果。')
      try {
        localStorage.removeItem(key(id))
      } catch {
        /* already removed on server */
      }
      panel.close()
      const index = entries.findIndex((c) => c.id === id)
      if (index >= 0) entries.splice(index, 1)
      paintList()
      location.hash = '#sample/0'
      status('作品已撤回')
      void refresh()
    } catch (e) {
      issue(message(e))
      button('delete').disabled = false
    } finally {
      lock(false)
    }
  }
}
for (const name of ['privacy', 'info']) button(name).onclick = () => modal('guide', '分享与隐私')
for (const key of ['in', 'out', 'rotate', 'reset'] as const) button(key).onclick = () => render(key)
button('link').onclick = () => {
  if (city) void copy(link(city.id), button('link'))
}
button('motion').onclick = () => {
  paused = !paused
  render()
}
button('day').onclick = () => {
  day = !day
  render()
}
function full() {
  const active = document.body.classList.toggle('full')
  icon('full', active ? 'close' : 'full', active ? '退出全景' : '全景浏览')
  scrollTo({ top: 0 })
}
button('full').onclick = full
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.open && document.body.classList.contains('full')) full()
})
button('refresh').onclick = () => {
  void refresh()
  if (city) void route()
}
button('more').onclick = () => void refresh(true)
button('mine').onclick = () => {
  mine = true
  paintList()
}
button('latest').onclick = () => {
  mine = false
  paintList()
}
window.addEventListener('hashchange', () => void route())
void route()
void refresh()
