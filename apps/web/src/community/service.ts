import {
  parsePublicCity,
  postId,
  removalKey,
  parseCityPost,
  type CityPost,
  type PublicCity,
} from '@marketverse/shared'

export type Target = {
  kind: 'local' | 'official' | 'custom'
  origin: string | null
  namespace: string
}
export type Settings = { targets: Target[]; invalidCustom: boolean }
type Method = 'GET' | 'POST' | 'DELETE'
const fail = () => new Error('社区返回内容异常，未载入作品。')
// Only this origin and its SHA-256 prefix may use the direct browser transport.
// Never use an address from configuration or from a shared link as a fetch URL.
const officialOrigin = 'https://marketverse-cities.perfectcube2.chatgpt.site'
const officialNamespace = 'eb4a65422fba2a21c1ef791e806fcdfb'
function verifyOfficial(origin: unknown, namespace: unknown) {
  if (origin !== officialOrigin || namespace !== officialNamespace) throw fail()
}
async function request(
  url: string,
  target?: Target,
  method: Method = 'GET',
  body?: CityPost,
  token?: string,
) {
  const direct = target?.kind === 'official'
  if (direct) verifyOfficial(target.origin, target.namespace)
  else if (target?.namespace === officialNamespace) throw fail()
  const endpoint = (direct ? officialOrigin : '') + '/api/community/' + url
  const r = await fetch(endpoint, {
    method,
    mode: direct ? 'cors' : 'same-origin',
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: {
      'X-MarketVerse': '1',
      ...(target && { 'X-MarketVerse-Community': target.namespace }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error('没有连接到社区，请稍后重试。')
  })
  if (!r.ok)
    throw new Error(
      (
        {
          400: '快照格式无效。',
          401: method === 'DELETE' ? '撤回凭据无效。' : '当前展馆需要访问权限。',
          403: method === 'DELETE' ? '无权撤回，请核对撤回码。' : '该展馆未允许本次访问。',
          404: '作品已撤回或不存在，请刷新展馆。',
          409: '社区地址已更改，请刷新后重新核对。',
          429: '操作过于频繁，请稍后重试。',
          502: '暂时无法连接或核验这座展馆。可切换到本机社区，稍后再试。',
          503: '社区未就绪，请检查本机配置或稍后重试。',
          507: '当前展馆已满。',
        } as Record<number, string>
      )[r.status] ?? '社区服务暂不可用，请核对设置。',
    )
  const value: unknown = await r.json().catch(() => {
    throw fail()
  })
  if (!value || typeof value !== 'object') throw fail()
  return value as Record<string, unknown>
}

function destination(kind: Target['kind'], value: unknown): Target {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail()
  const { origin, namespace } = value as Record<string, unknown>
  if (typeof namespace !== 'string' || !postId.test(namespace) || Object.keys(value).length !== 2)
    throw fail()
  if (kind === 'local') {
    if (origin !== null) throw fail()
    return { kind, origin, namespace }
  }
  if (kind === 'official') verifyOfficial(origin, namespace)
  if (
    typeof origin !== 'string' ||
    (!origin.startsWith('https://') &&
      !(kind === 'custom' && /^http:\/\/127\.0\.0\.1(?::\d+)?$/.test(origin))) ||
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin
  )
    throw fail()
  return { kind, origin, namespace }
}
export async function settings(): Promise<Settings> {
  const { local, official, custom, invalidCustom } = await request('targets')
  if (typeof invalidCustom !== 'boolean' || (invalidCustom && custom !== undefined)) throw fail()
  const targets = [destination('local', local), destination('official', official)]
  if (custom !== undefined) {
    const extra = destination('custom', custom)
    if (extra.origin !== targets[1].origin) targets.push(extra)
    else if (extra.namespace !== targets[1].namespace) throw fail()
  }
  if (new Set(targets.map((t) => t.namespace)).size !== targets.length) throw fail()
  return { targets, invalidCustom }
}
export async function list(target: Target, before?: string) {
  if (before && !postId.test(before)) throw fail()
  const { cities, more } = await request(
    'cities?limit=24' + (before ? '&before=' + before : ''),
    target,
  )
  if (typeof more !== 'boolean' || !Array.isArray(cities) || cities.length > 24) throw fail()
  const page = cities.map((entry) => {
    const city = parsePublicCity(entry)
    if (!city) throw fail()
    return city
  })
  if (
    new Set(page.map((i) => i.id)).size !== page.length ||
    page.some((i) => i.id === before) ||
    (more && page.length !== 24)
  )
    throw fail()
  return { cities: page, more }
}
export async function detail(target: Target, id: string) {
  if (!postId.test(id)) throw fail()
  const city = parsePublicCity((await request('cities/' + id, target)).city)
  if (!city || city.id !== id) throw fail()
  return city
}
export async function publish(target: Target, raw: CityPost) {
  const safe = parseCityPost(raw)
  if (!safe) throw fail()
  const value = await request('cities', target, 'POST', safe)
  const city = parsePublicCity(value.city)
  if (
    !city ||
    typeof value.token !== 'string' ||
    !removalKey.test(value.token) ||
    JSON.stringify(safe) !== JSON.stringify(city.post)
  )
    throw fail()
  const key = keyOf(target, city)
  let saved = false
  try {
    localStorage.setItem(key, value.token)
    saved = localStorage.getItem(key) === value.token
  } catch {
    /* Present the recovery code instead. */
  }
  return { city, token: value.token, saved, namespace: target.namespace }
}
function keyOf(t: Target, c: PublicCity) {
  return 'marketverse-remove:' + t.namespace + ':' + c.id
}
export function own(t: Target, c: PublicCity) {
  try {
    const token = localStorage.getItem(keyOf(t, c))
    if (token && removalKey.test(token)) return token
  } catch {
    /* Allow manual recovery */
  }
}
// Manual recovery still works on a new browser. If a pasted code already has
// a known owner here, do not disclose it to a different server or work.
function savedElsewhere(t: Target, city: PublicCity, token: string) {
  const expected = keyOf(t, city)
  try {
    if (localStorage.getItem(expected) === token) return false
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (
        key &&
        /^marketverse-remove:[0-9a-f]{32}:[0-9a-f]{32}$/.test(key) &&
        localStorage.getItem(key) === token
      )
        return true
    }
  } catch {
    /* Private browsing may deny storage. */
  }
  return false
}
export async function withdraw(t: Target, city: PublicCity, token: string) {
  if (!removalKey.test(token) || !postId.test(city.id))
    throw new Error('请核对这幅作品的 64 位撤回码。')
  if (savedElsewhere(t, city, token)) throw new Error('此撤回码属于其他作品或展馆，未发送。')
  if ((await request('cities/' + city.id, t, 'DELETE', undefined, token)).removed !== true)
    throw fail()
  try {
    localStorage.removeItem(keyOf(t, city))
  } catch {
    /* Server withdrawal has already succeeded. */
  }
}
